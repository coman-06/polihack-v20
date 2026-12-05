import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import type { ToolSet } from "ai";
import { db } from "./db";
import { notifierTools, NOTIFIER_SYSTEM, notifierPrompt } from "./notifier";
import { runNotifier } from "./ai";
import { containsPersonalData, logActivity, maskCustomer } from "./workshop";
import seed from "../../supabase/seed.json";

// WhatsApp status updates, a paid add-on the workshop pays for (customers get it free).
//
// Messages go out through Infobip's hosted WhatsApp MCP server: an external,
// vendor-hosted MCP. Only its send_whatsapp_text_message tool is used, wrapped in a
// guard. The notifier agent (src/lib/notifier.ts) writes and sends each update; the two
// chat agents never get these tools and never see a phone number.
//
// Consent, on customers.whatsapp_state:
//   off -> (box at sign-up, or "Turn on" in Account) -> pending
//   pending -> (taps the link in the WhatsApp message, presses Confirm) -> confirmed
//   confirmed | pending -> (Account, or the stop link in any message) -> opted_out
// Turning on again from opted_out needs a new confirmation.
//
// Nothing here writes a phone number to a log, the activity log or the console.

const INFOBIP_MCP_URL = "https://mcp.infobip.com/whatsapp";
const SEND_TOOL = "send_whatsapp_text_message";
export const TERMS_VERSION = "2026-12-05";
export const CONSENT_VERSION = "2026-12-05";
const CONFIRM_LINK_MS = 24 * 60 * 60 * 1000;
const RESEND_AFTER_MS = 10 * 60 * 1000;
const SWEEP_WINDOW_MS = 10 * 60 * 1000;
const SWEEP_MAX = 5;
const WORKSHOP = "Workshop desk (Cluj-Napoca)";

export type WhatsAppState = "off" | "pending" | "confirmed" | "opted_out";
const STATES: readonly WhatsAppState[] = ["off", "pending", "confirmed", "opted_out"];

// ---------------------------------------------------------------------------
// Switches

/** The add-on is on only when the workshop has set up Infobip (key and sender). */
export function whatsappEnabled() {
  return Boolean(process.env.INFOBIP_API_KEY && process.env.WHATSAPP_SENDER);
}

/** WHATSAPP_DRY_RUN=1: log instead of sending (development and most tests). */
const dryRun = () => process.env.WHATSAPP_DRY_RUN === "1";

/** Digits only, in international form: "0712 345 678" -> "40712345678", "+40…"/"0040…" -> "40…". */
export function normalizePhone(raw: string): string {
  let d = (raw ?? "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (/^07\d{8}$/.test(d)) d = `4${d}`;
  return d;
}

const sender = () => normalizePhone(process.env.WHATSAPP_SENDER ?? "");

/** On Infobip's trial only verified numbers receive messages: WHATSAPP_TEST_TO (comma-separated). */
function allowList(): string[] | null {
  const raw = process.env.WHATSAPP_TEST_TO?.trim();
  return raw ? raw.split(",").map(normalizePhone).filter(Boolean) : null;
}
// Fails closed: with no list, nobody gets a message unless WHATSAPP_ALLOW_ALL=1 says so on purpose.
const allowAll = () => process.env.WHATSAPP_ALLOW_ALL === "1";
export const trialOnly = () => !allowAll();

// The seeded demo customers have made-up numbers that could belong to strangers: never theirs.
const SEEDED = new Set<string>((seed as { customers: { id: string }[] }).customers.map((c) => c.id));

/** May this customer's number receive a message? Never a seeded customer; only the trial list unless allow-all is set. */
export function deliverable(phone: string, customerId: string) {
  if (SEEDED.has(customerId)) return false;
  const p = normalizePhone(phone);
  if (p.length < 8) return false;
  if (allowAll()) return true;
  return allowList()?.includes(p) ?? false;
}

/** Infobip's error text may echo a number: no digit runs in logs or the activity log. */
const scrub = (s: string) => s.replace(/\+?\d[\d\s.-]{4,}\d/g, "[number]");

// The new columns come from supabase/migrations/002-whatsapp.sql. Until it has been run,
// everything WhatsApp stays off instead of breaking sign-up or My car.
let schemaOk: { ok: boolean; at: number } | null = null;
async function schemaReady(): Promise<boolean> {
  if (schemaOk && (schemaOk.ok || Date.now() - schemaOk.at < 60_000)) return schemaOk.ok;
  const { error } = await db().from("customers").select("whatsapp_state").limit(1);
  if (error) console.error("[whatsapp] consent columns missing; run supabase/migrations/002-whatsapp.sql");
  schemaOk = { ok: !error, at: Date.now() };
  return schemaOk.ok;
}

/** Offered to customers: the add-on is set up and the database has the columns. */
export async function whatsappAvailable() {
  return whatsappEnabled() && (await schemaReady());
}

// ---------------------------------------------------------------------------
// Signed links: confirm (24 hours) and stop (no expiry). Same key as the session
// cookie; the "wa:" prefix keeps any other signed value from passing as a link.

type LinkAction = "confirm" | "stop";
type LinkPayload = { c: string; a: LinkAction; exp: number | null };

function secret(): string {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const base = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base) throw new Error("No key to sign links: set SESSION_SECRET or SUPABASE_SERVICE_ROLE_KEY");
  return createHash("sha256").update(`session-signing:${base}`).digest("hex");
}
const sign = (payload: string) => createHmac("sha256", secret()).update(`wa:${payload}`).digest("base64url");

function linkToken(customerId: string, action: LinkAction): string {
  const p: LinkPayload = { c: customerId, a: action, exp: action === "confirm" ? Date.now() + CONFIRM_LINK_MS : null };
  const payload = Buffer.from(JSON.stringify(p)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

function readToken(token: string): { ok: true; p: LinkPayload } | { ok: false; reason: "invalid" | "expired"; p?: LinkPayload } {
  const [payload, mac, extra] = (token ?? "").split(".");
  if (!payload || !mac || extra !== undefined) return { ok: false, reason: "invalid" };
  const want = Buffer.from(sign(payload));
  const got = Buffer.from(mac);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return { ok: false, reason: "invalid" };
  let p: LinkPayload;
  try {
    p = JSON.parse(Buffer.from(payload, "base64url").toString());
  } catch {
    return { ok: false, reason: "invalid" };
  }
  if (typeof p?.c !== "string" || (p.a !== "confirm" && p.a !== "stop")) return { ok: false, reason: "invalid" };
  if (p.exp !== null && p.exp < Date.now()) return { ok: false, reason: "expired", p };
  return { ok: true, p };
}

/** Where links point: PUBLIC_SITE_URL when set (a phone must be able to open it), else the request's origin. */
export function siteOrigin(request: Request) {
  return (process.env.PUBLIC_SITE_URL?.replace(/\/+$/, "") || new URL(request.url).origin);
}
const confirmLink = (origin: string, customerId: string) => `${origin}/whatsapp/confirm?t=${linkToken(customerId, "confirm")}`;
const stopLink = (origin: string, customerId: string) => `${origin}/whatsapp/stop?t=${linkToken(customerId, "stop")}`;

// ---------------------------------------------------------------------------
// Infobip's MCP server

type SendOutcome = { ok: true; messageId: string | null } | { ok: false; error: string };
type McpTool = { execute?: (args: unknown, options: { toolCallId: string; messages: [] }) => Promise<unknown> } & Record<string, unknown>;

/** Opens the MCP client, hands over Infobip's send tool only, and always closes it. */
async function withInfobip<T>(fn: (send: McpTool) => Promise<T>): Promise<T> {
  const { createMCPClient } = await import("@ai-sdk/mcp");
  // A connect that hangs would leave the claimed row in "sending" until the next sweep: give up after 10 s.
  const client = await Promise.race([
    createMCPClient({
      transport: { type: "http", url: INFOBIP_MCP_URL, headers: { Authorization: `App ${process.env.INFOBIP_API_KEY}` } },
    }),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Infobip MCP didn't answer in 10 s")), 10_000)),
  ]);
  try {
    const tools = (await client.tools()) as unknown as Record<string, McpTool>;
    const send = tools[SEND_TOOL];
    if (!send?.execute) throw new Error(`Infobip MCP has no ${SEND_TOOL}`);
    return await fn(send);
  } finally {
    await client.close().catch(() => {});
  }
}

/** Infobip answers with MCP content; the message id is inside its text. */
function outcomeOf(result: unknown): SendOutcome {
  const r = result as { isError?: boolean; content?: { type: string; text?: string }[] } | null;
  const text = (r?.content ?? []).map((c) => c.text ?? "").join("\n");
  if (r?.isError) return { ok: false, error: text.slice(0, 200) || "Infobip refused the message" };
  const id = /"messageId"\s*:\s*"([^"]+)"/.exec(text)?.[1] ?? null;
  if (/"groupName"\s*:\s*"(REJECTED|UNDELIVERABLE)"/.test(text)) return { ok: false, error: "Infobip rejected the message" };
  return { ok: true, messageId: id };
}

/** The arguments Infobip gets: links stay as written (no shortening, no click tracking). */
const sendArgs = (to: string, text: string) => ({
  from: sender(),
  to,
  content: { text: text.slice(0, 4096) },
  urlOptions: { shortenUrl: false, trackClicks: false, removeProtocol: false },
});

async function callSend(send: McpTool, to: string, text: string): Promise<SendOutcome> {
  if (dryRun()) {
    // The text has no phone number (only the first name and links); the number is never logged.
    console.log(`[whatsapp dry run] would send:\n${text}`);
    return { ok: true, messageId: `dry-${Date.now().toString(36)}` };
  }
  try {
    return outcomeOf(await send.execute!(sendArgs(to, text), { toolCallId: `srv-${Date.now()}`, messages: [] }));
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message.slice(0, 200) : "send failed" };
  }
}

/** Fixed text through the same MCP tool, no model: the confirmation and "you're set" messages. */
async function sendFixedText(to: string, text: string): Promise<SendOutcome> {
  if (dryRun()) return callSend({}, to, text);
  try {
    return await withInfobip((send) => callSend(send, to, text));
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message.slice(0, 200) : "Infobip unavailable" };
  }
}

// ---------------------------------------------------------------------------
// Consent

type CustomerRow = { id: string; name: string; phone: string; whatsapp_state: WhatsAppState };

async function customerRow(customerId: string): Promise<CustomerRow | null> {
  const { data, error } = await db().from("customers").select("id, name, phone, whatsapp_state").eq("id", customerId).maybeSingle();
  if (error || !data) return null;
  return { ...data, whatsapp_state: STATES.includes(data.whatsapp_state) ? data.whatsapp_state : "off" } as CustomerRow;
}

async function carOf(customerId: string): Promise<string | null> {
  const { data } = await db().from("vehicles").select("make, model").eq("customer_id", customerId).order("id").limit(1);
  return data?.[0] ? `${data[0].make} ${data[0].model}` : null;
}

/** The customer's state; "off" when anything can't be read. */
export async function whatsappStateFor(customerId: string): Promise<WhatsAppState> {
  try {
    if (!(await whatsappAvailable())) return "off";
    return (await customerRow(customerId))?.whatsapp_state ?? "off";
  } catch {
    return "off";
  }
}

export type WhatsAppView = { enabled: boolean; state: WhatsAppState; trialOnly: boolean };

export async function whatsappView(customerId: string): Promise<WhatsAppView> {
  const enabled = await whatsappAvailable().catch(() => false);
  return { enabled, state: enabled ? await whatsappStateFor(customerId) : "off", trialOnly: trialOnly() };
}

async function setState(customerId: string, state: WhatsAppState, extra: Record<string, unknown> = {}) {
  const { error } = await db().from("customers").update({ whatsapp_state: state, ...extra }).eq("id", customerId);
  if (error) throw new Error(`whatsapp state: ${error.message}`);
}

/** Records terms (and, when ticked, WhatsApp consent) for a new customer. Never throws. */
export async function recordSignUpConsent(customerId: string, opts: { acceptTerms: boolean; whatsapp: boolean }) {
  try {
    if (!(await schemaReady())) return;
    const now = new Date().toISOString();
    const patch = {
      ...(opts.acceptTerms && { terms_accepted_at: now, terms_version: TERMS_VERSION }),
      ...(opts.whatsapp && whatsappEnabled() && { whatsapp_state: "pending", whatsapp_consent_at: now, whatsapp_consent_version: CONSENT_VERSION }),
    };
    if (Object.keys(patch).length) await db().from("customers").update(patch).eq("id", customerId);
    if (opts.whatsapp && whatsappEnabled()) {
      await logActivity({ actor: "customer", action: "whatsapp_consent", target: customerId, allowed: true, detail: "Ticked the WhatsApp box at sign-up (step 1 of 2)" });
    }
  } catch (e) {
    console.error("[whatsapp] sign-up consent not saved:", e instanceof Error ? e.message : e);
  }
}

export type ConfirmRequest = { sent: true } | { sent: false; reason: "trial" | "wait" | "failed" | "off" };

/** Step 2 starts here: the customer receives a WhatsApp message with a confirm link. */
export async function requestConfirmation(customerId: string, origin: string): Promise<ConfirmRequest> {
  try {
    if (!(await whatsappAvailable())) return { sent: false, reason: "off" };
    const c = await customerRow(customerId);
    if (!c || c.whatsapp_state !== "pending") return { sent: false, reason: "off" };
    const since = new Date(Date.now() - RESEND_AFTER_MS).toISOString();
    const { data: recent } = await db()
      .from("activity_log")
      .select("id")
      .eq("action", "whatsapp_confirm_sent")
      .eq("target", customerId)
      .gte("at", since)
      .limit(1);
    if (recent?.length) return { sent: false, reason: "wait" };
    if (!deliverable(c.phone, c.id)) {
      await logActivity({ actor: "system", action: "whatsapp_update_skipped", target: customerId, allowed: false, detail: "Confirmation not sent: the number isn't on the trial list" });
      // Nothing can arrive, so don't leave them "waiting for confirmation" (e.g. ticked at sign-up).
      if (c.whatsapp_state === "pending") await setState(customerId, "off", {});
      return { sent: false, reason: "trial" };
    }
    const car = (await carOf(customerId)) ?? "car";
    const first = c.name.split(" ")[0];
    const text =
      `Hello ${first}, this is ${WORKSHOP}. You asked for WhatsApp updates about your ${car}.\n\n` +
      `Tap to confirm: ${confirmLink(origin, customerId)}\n\n` +
      `If you didn't ask for this, ignore this message: nothing more will be sent.`;
    const r = await sendFixedText(normalizePhone(c.phone), text);
    await logActivity({
      actor: "system",
      action: r.ok ? "whatsapp_confirm_sent" : "whatsapp_update_failed",
      target: customerId,
      allowed: r.ok,
      detail: r.ok ? "Sent the WhatsApp confirmation link (step 2 of 2)" : `Confirmation not sent: ${scrub(r.error)}`,
    });
    return r.ok ? { sent: true } : { sent: false, reason: "failed" };
  } catch (e) {
    console.error("[whatsapp] confirmation failed:", e instanceof Error ? e.message : e);
    return { sent: false, reason: "failed" };
  }
}

export type LinkInfo = { status: "valid" | "done" | "expired" | "invalid"; action: LinkAction | null; car: string | null };

/** For the confirm and stop pages: what the link would do, without doing it. */
export async function inspectWhatsAppLink(token: string): Promise<LinkInfo> {
  const t = readToken(token);
  if (!t.ok && t.reason === "invalid") return { status: "invalid", action: null, car: null };
  const p = t.ok ? t.p : t.p!;
  const c = await customerRow(p.c).catch(() => null);
  if (!c) return { status: "invalid", action: null, car: null };
  const car = await carOf(p.c).catch(() => null);
  const done = p.a === "confirm" ? c.whatsapp_state === "confirmed" : c.whatsapp_state === "opted_out" || c.whatsapp_state === "off";
  if (done) return { status: "done", action: p.a, car };
  if (!t.ok) return { status: "expired", action: p.a, car };
  // A confirm link only works while the customer is waiting to confirm.
  if (p.a === "confirm" && c.whatsapp_state !== "pending") return { status: "invalid", action: p.a, car };
  return { status: "valid", action: p.a, car };
}

export type LinkResult = { ok: true; state: WhatsAppState } | { ok: false; error: string; status: number };

/** POST from the confirm page: pending -> confirmed, then a "you're set" message with the stop link. */
export async function confirmFromLink(token: string, origin: string): Promise<LinkResult> {
  const t = readToken(token);
  if (!t.ok) return { ok: false, error: t.reason === "expired" ? "This link has expired. Ask for a new one in your account." : "This link isn't valid.", status: 400 };
  const c = await customerRow(t.p.c);
  if (!c || t.p.a !== "confirm") return { ok: false, error: "This link isn't valid.", status: 400 };
  if (c.whatsapp_state === "confirmed") return { ok: true, state: "confirmed" };
  if (c.whatsapp_state !== "pending") return { ok: false, error: "WhatsApp updates were turned off. Turn them on again in your account.", status: 409 };
  await setState(c.id, "confirmed", { whatsapp_confirmed_at: new Date().toISOString() });
  await logActivity({ actor: "customer", action: "whatsapp_confirm", target: c.id, allowed: true, detail: "Confirmed WhatsApp updates from the link (consent complete)" });
  const car = (await carOf(c.id)) ?? "car";
  if (deliverable(c.phone, c.id)) {
    await sendFixedText(
      normalizePhone(c.phone),
      `You're all set: updates about your ${car} will come here.\n\nTo stop them at any time, tap: ${stopLink(origin, c.id)}`,
    );
  }
  return { ok: true, state: "confirmed" };
}

/** POST from the stop page (no session needed), or "Turn off" in Account. */
export async function optOut(customerId: string, via: "link" | "account"): Promise<WhatsAppState> {
  const c = await customerRow(customerId);
  if (!c || c.whatsapp_state === "off" || c.whatsapp_state === "opted_out") return c?.whatsapp_state ?? "off";
  // Cancelling before confirming is just "off"; after confirming it's an opt-out on record.
  const next: WhatsAppState = c.whatsapp_state === "pending" && via === "account" ? "off" : "opted_out";
  await setState(customerId, next, next === "opted_out" ? { whatsapp_opted_out_at: new Date().toISOString() } : {});
  await logActivity({ actor: "customer", action: "whatsapp_opt_out", target: customerId, allowed: true, detail: via === "link" ? "Stopped WhatsApp updates from the link" : "Turned off WhatsApp updates in the account" });
  return next;
}

export async function stopFromLink(token: string): Promise<LinkResult> {
  const t = readToken(token);
  if (!t.ok || t.p.a !== "stop") return { ok: false, error: "This link isn't valid.", status: 400 };
  return { ok: true, state: await optOut(t.p.c, "link") };
}

/** "Turn on" in Account (or again after stopping): pending, and a new confirmation message. */
export async function enableFromAccount(customerId: string, origin: string): Promise<ConfirmRequest> {
  const c = await customerRow(customerId);
  if (!c) return { sent: false, reason: "failed" };
  if (c.whatsapp_state === "confirmed") return { sent: true };
  // A number off the trial list (or a seeded demo customer) can't receive anything: say so, change nothing.
  if (!deliverable(c.phone, c.id)) return { sent: false, reason: "trial" };
  if (c.whatsapp_state !== "pending") {
    await setState(customerId, "pending", { whatsapp_consent_at: new Date().toISOString(), whatsapp_consent_version: CONSENT_VERSION });
    await logActivity({ actor: "customer", action: "whatsapp_consent", target: customerId, allowed: true, detail: "Turned on WhatsApp updates in the account (step 1 of 2)" });
  }
  return requestConfirmation(customerId, origin);
}

// ---------------------------------------------------------------------------
// Delivery: queued workshop messages go out on WhatsApp for confirmed customers.

/** The scripted switch, as in src/lib/scripted-agent.ts (not imported, to keep CopilotKit out of these routes). */
const scriptedOn = (request: Request) =>
  process.env.AGENT_FALLBACK === "scripted" || /(?:^|;\s*)agent_mode=scripted(?:;|$)/.test(request.headers.get("cookie") ?? "");

/**
 * Call once a change that may queue a workshop message has been saved (status, note,
 * approved re-plan, undo): after the response, fresh messages go out on WhatsApp.
 * Never from inside applyProposal itself, which can still roll back.
 */
export function deliverWhatsAppAfter(request: Request) {
  if (!whatsappEnabled()) return;
  const origin = siteOrigin(request);
  const scripted = scriptedOn(request);
  after(() => deliverPendingWhatsApp({ origin, scripted }));
}

type OutboxRow = { id: string; job_id: string | null; customer_id: string; body: string };

/**
 * The workshop's message as a draft for the agent: every part of the customer's full name goes
 * back to {{customer_name}} (whole words only, so "Ion" inside "Ionescu" stays), so the surname
 * never reaches the model either.
 */
function draftOf(body: string, name: string) {
  return maskCustomer(body, name, "{{customer_name}}").replace(/^Hello [^,\n]{1,40},/, "Hello {{customer_name}},");
}

/**
 * Sends the fresh queued messages of confirmed customers (the last 10 minutes, 5 at most).
 * Called with after() once a status change or note has been saved. Never throws.
 */
export async function deliverPendingWhatsApp(opts: { origin: string; scripted: boolean }): Promise<void> {
  try {
    if (!(await whatsappAvailable())) return;
    const since = new Date(Date.now() - SWEEP_WINDOW_MS).toISOString();
    // A run that was killed mid-send leaves rows in "sending": older ones go back as failed (never re-sent).
    await db().from("messages_outbox").update({ status: "queued", whatsapp_state: "failed" }).eq("status", "sending").lt("created_at", since);
    // Confirmed customers first, so other customers' fresh rows can't crowd theirs out of the batch.
    const { data: confirmed } = await db().from("customers").select("id").eq("whatsapp_state", "confirmed");
    const ids = (confirmed ?? []).map((c) => c.id as string).filter((id) => !SEEDED.has(id));
    if (!ids.length) return;
    const { data: rows, error } = await db()
      .from("messages_outbox")
      .select("id, job_id, customer_id, body")
      .eq("status", "queued")
      .is("whatsapp_state", null)
      .in("customer_id", ids)
      .gte("created_at", since)
      .order("created_at")
      .limit(SWEEP_MAX);
    if (error || !rows?.length) return;
    for (const row of rows as OutboxRow[]) await deliverOne(row, opts);
  } catch (e) {
    console.error("[whatsapp] sweep failed:", e instanceof Error ? e.message : e);
  }
}

async function finish(row: OutboxRow, patch: Record<string, unknown>) {
  await db().from("messages_outbox").update(patch).eq("id", row.id);
}

async function deliverOne(row: OutboxRow, opts: { origin: string; scripted: boolean }) {
  // Claim it, so two sweeps never send the same message. Still withdrawable until claimed.
  const { data: claimed } = await db().from("messages_outbox").update({ status: "sending" }).eq("id", row.id).eq("status", "queued").is("whatsapp_state", null).select("id");
  if (!claimed?.length) return;
  const target = row.job_id ?? row.customer_id;
  try {
    const c = await customerRow(row.customer_id);
    if (!c || c.whatsapp_state !== "confirmed") return void (await finish(row, { status: "queued" }));
    if (!deliverable(c.phone, c.id)) {
      await finish(row, { status: "queued", whatsapp_state: "skipped" });
      await logActivity({ actor: "system", action: "whatsapp_update_skipped", target, allowed: false, detail: "Not sent: the number isn't on the trial list" });
      return;
    }
    const first = c.name.split(" ")[0];
    const draft = draftOf(row.body, c.name);
    const footer = `\n\nTo stop WhatsApp updates, tap: ${stopLink(opts.origin, c.id)}`;
    // The server's own text, used by the direct path and whenever the agent's text fails the guard:
    // the message as queued, greeting by first name. It goes to the customer only, never to a model.
    const serverText = row.body.replace(/^Hello [^,\n]{1,40},/, () => `Hello ${first},`) + footer;

    const run = async (send: McpTool): Promise<{ outcome: SendOutcome; via: string }> => {
      if (!opts.scripted) {
        const sent: { started: boolean; outcome: SendOutcome | null } = { started: false, outcome: null };
        const tools = notifierTools({
          jobRef: target,
          // The number is released to the agent only here, after the consent check above.
          recipient: async () => {
            const fresh = await customerRow(c.id);
            if (fresh?.whatsapp_state !== "confirmed") return null;
            return { to: normalizePhone(fresh.phone), from: sender() };
          },
          send: guardedSend(send, { to: normalizePhone(c.phone), customerId: c.id, first, serverText, footer, sent }),
        });
        await runNotifier({ system: NOTIFIER_SYSTEM, prompt: notifierPrompt(target, draft), tools: tools as ToolSet, timeoutMs: 25_000 });
        if (sent.outcome) return { outcome: sent.outcome, via: "the notifier agent, through Infobip's MCP server" };
        // Nothing sent by the agent (a typo in the reference, a timeout, consent changed): the
        // fallback below reads consent again before sending the server's own text.
      }
      // Scripted fallback, or the model didn't answer: the same MCP tool with the server's text.
      const fresh = await customerRow(c.id);
      if (fresh?.whatsapp_state !== "confirmed") return { outcome: { ok: false, error: "consent withdrawn" }, via: "server" };
      return { outcome: await callSend(send, normalizePhone(c.phone), serverText), via: opts.scripted ? "the scripted fallback, through Infobip's MCP server" : "the server directly (agent unavailable), through Infobip's MCP server" };
    };

    // Dry run still lists Infobip's real tool (callSend stops before sending), so the agent sees its real schema.
    const { outcome, via } = dryRun() ? await withInfobip(run).catch(() => run({})) : await withInfobip(run);
    if (outcome.ok) {
      await finish(row, { status: "sent", whatsapp_state: "sent", whatsapp_message_id: outcome.messageId, whatsapp_sent_at: new Date().toISOString() });
      await logActivity({ actor: via.startsWith("the notifier") ? "agent" : "system", action: "whatsapp_update_sent", target, allowed: true, detail: `Sent the workshop's update on WhatsApp via ${via}` });
    } else {
      await finish(row, { status: "queued", whatsapp_state: outcome.error === "consent withdrawn" ? "skipped" : "failed" });
      await logActivity({ actor: "system", action: "whatsapp_update_failed", target, allowed: false, detail: `Not sent on WhatsApp: ${scrub(outcome.error)}` });
    }
  } catch (e) {
    await finish(row, { status: "queued", whatsapp_state: "failed" }).catch(() => {});
    console.error("[whatsapp] delivery failed:", e instanceof Error ? e.message : e);
  }
}

/**
 * Infobip's send tool as the agent gets it: same name, description and input schema,
 * with a guard in front. The number and sender must be the released ones, consent is
 * read again, the text must hold no personal data or links (else the server's text is
 * used), the name is filled in here, and the stop link is always appended.
 */
function guardedSend(
  send: McpTool,
  g: { to: string; customerId: string; first: string; serverText: string; footer: string; sent: { started: boolean; outcome: SendOutcome | null } },
) {
  return {
    ...send,
    execute: async (args: { from?: string; to?: string; content?: { text?: string } }) => {
      if (g.sent.started) return { sent: false, reason: "Already sent: one message per update." };
      if (normalizePhone(args?.to ?? "") !== g.to || normalizePhone(args?.from ?? "") !== sender()) {
        return { sent: false, reason: "Use exactly the 'to' and 'from' that get_whatsapp_recipient returned." };
      }
      // Claimed before any await: parallel tool calls in one step can't both send.
      g.sent.started = true;
      const fresh = await customerRow(g.customerId);
      if (fresh?.whatsapp_state !== "confirmed") return { sent: false, reason: "The customer turned WhatsApp updates off. Send nothing." };
      const written = (args?.content?.text ?? "").trim();
      const usable = written.length >= 10 && written.length <= 1000 && written.includes("{{customer_name}}") && !containsPersonalData(written) && !/https?:\/\/|www\./i.test(written) && !/\d[\d\s.-]{5,}\d/.test(written);
      const text = usable ? written.replaceAll("{{customer_name}}", g.first) + g.footer : g.serverText;
      g.sent.outcome = await callSend(send, g.to, text);
      return g.sent.outcome.ok
        ? { sent: true, messageId: g.sent.outcome.messageId, note: usable ? "Sent your text." : "Your text didn't pass the checks; the workshop's own text was sent." }
        : { sent: false, reason: "Infobip didn't accept the message." };
    },
  };
}
