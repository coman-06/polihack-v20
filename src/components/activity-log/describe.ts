import { Bot, HardHat, ServerCog, UserRound, UserStar, type LucideIcon } from "lucide-react";
import { partAdHref } from "./part-ad";

export type Actor = "agent" | "lead" | "mechanic" | "customer" | "system";

/** One row of GET /api/activity. References only, never personal data. */
export interface ActivityEntry {
  id: number;
  at: string;
  actor: Actor | (string & {});
  action: string;
  target?: string | null;
  allowed: boolean;
  detail?: string | null;
}

export interface ActorMeta {
  label: string;
  icon: LucideIcon;
  /** Classes for the round icon chip. The agent is tinted; people stay neutral. */
  chip: string;
}

const ACTORS: Record<Actor, ActorMeta> = {
  agent: {
    label: "Agent",
    icon: Bot,
    chip: "bg-violet-100 text-violet-700 ring-1 ring-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/30",
  },
  lead: { label: "Lead mechanic", icon: UserStar, chip: "bg-muted text-foreground" },
  mechanic: { label: "Mechanic", icon: HardHat, chip: "bg-muted text-foreground" },
  customer: { label: "Customer", icon: UserRound, chip: "bg-muted text-foreground" },
  system: { label: "System", icon: ServerCog, chip: "bg-muted text-muted-foreground" },
};

export function actorMeta(actor: string): ActorMeta {
  return (
    ACTORS[actor as Actor] ?? {
      label: humanize(actor) || "Someone",
      icon: UserRound,
      chip: "bg-muted text-foreground",
    }
  );
}

/** A sentence after the actor's name: "moved" + J-107 + "". */
export interface Sentence {
  /** Who, when the row names the person ("Andrei P."); otherwise the actor's label is shown. */
  who?: string;
  verb: string;
  ref?: string;
  tail?: string;
  /**
   * The line under the sentence, in words. Left out: show the server's detail as it is.
   * null: nothing to add (the sentence already says it).
   */
  detail?: string | null;
  /** A link at the end of the detail line, already checked as safe to open (e.g. the ad of a part bought). */
  link?: { href: string; label: string };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Proposal ids are UUIDs: show the first block, keep the rest for the tooltip. */
export const shortRef = (ref: string) => (UUID.test(ref) ? ref.slice(0, 8) : ref);

const humanize = (s: string) => s.replace(/[_-]+/g, " ").trim().toLowerCase();

// [allowed, refused]
const SENTENCES: Record<string, [Sentence, Sentence]> = {
  seed: [{ verb: "loaded the demo workshop" }, { verb: "couldn't load the demo workshop" }],
  propose_replan: [{ verb: "proposed re‑plan" }, { verb: "tried to propose a re‑plan" }],
  approved_proposal: [{ verb: "approved re‑plan" }, { verb: "tried to approve re‑plan" }],
  rejected_proposal: [{ verb: "rejected re‑plan" }, { verb: "tried to reject re‑plan" }],
  decide_proposal: [{ verb: "decided on re‑plan" }, { verb: "tried to decide on re‑plan" }],
  apply_proposal: [{ verb: "applied re‑plan" }, { verb: "tried to apply re‑plan" }],
  undo_proposal: [{ verb: "undid re‑plan", tail: "and put the board back" }, { verb: "tried to undo re‑plan" }],
  reschedule_job: [{ verb: "moved" }, { verb: "tried to move" }],
  change_estimate: [{ verb: "changed the estimate on" }, { verb: "tried to change the estimate on" }],
  redirect_to_mechanic: [
    { verb: "referred", tail: "to a mechanic" },
    { verb: "tried to refer", tail: "to a mechanic" },
  ],
  book_job: [{ verb: "booked" }, { verb: "tried to book" }],
  move_booking: [{ verb: "moved booking" }, { verb: "tried to move booking" }],
  cancel_booking: [{ verb: "cancelled booking" }, { verb: "tried to cancel booking" }],
  // A customer's undo, within 15 minutes of booking, moving or cancelling.
  undo_book: [{ verb: "took back the booking" }, { verb: "tried to take back the booking" }],
  undo_move: [{ verb: "undid the move of" }, { verb: "tried to undo the move of" }],
  undo_cancel: [{ verb: "brought back booking" }, { verb: "tried to bring back booking" }],
  end_outage: [
    { verb: "put", tail: "back in service" },
    { verb: "tried to put", tail: "back in service" },
  ],
  job_note: [
    { verb: "sent the customer an update about" },
    { verb: "tried to send the customer an update about" },
  ],
  mechanic_brief: [
    { verb: "wrote suggestions for the mechanic on" },
    { verb: "tried to write suggestions for the mechanic on" },
  ],
  // Both are stored as JSON; GET /api/activity turns the detail into one line.
  parts_report: [{ verb: "checked the parts for" }, { verb: "tried to check the parts for" }],
  booking_request: [{ verb: "passed the customer's words to the mechanic for" }, { verb: "tried to pass the customer's words for" }],
  whatsapp_consent: [{ verb: "asked for WhatsApp updates for" }, { verb: "tried to ask for WhatsApp updates for" }],
  whatsapp_confirm_sent: [{ verb: "sent the WhatsApp confirmation link to" }, { verb: "tried to send the WhatsApp confirmation link to" }],
  whatsapp_confirm: [{ verb: "confirmed WhatsApp updates for" }, { verb: "tried to confirm WhatsApp updates for" }],
  whatsapp_opt_out: [{ verb: "stopped WhatsApp updates for" }, { verb: "tried to stop WhatsApp updates for" }],
  whatsapp_update_sent: [{ verb: "sent a WhatsApp update about" }, { verb: "tried to send a WhatsApp update about" }],
  whatsapp_update_failed: [{ verb: "couldn't send a WhatsApp update about" }, { verb: "couldn't send a WhatsApp update about" }],
  pay_online: [{ verb: "paid online (demo, no money moved) for" }, { verb: "tried to pay online for" }],
  whatsapp_update_skipped: [{ verb: "skipped a WhatsApp update about" }, { verb: "skipped a WhatsApp update about" }],
  tester_read: [{ verb: "read the diagnostic tester on" }, { verb: "tried to read the diagnostic tester on" }],
  migration_check: [{ verb: "checked the database setup" }, { verb: "tried to check the database setup" }],
  register: [{ verb: "signed up as" }, { verb: "tried to sign up as" }],
  report_outage: [{ verb: "reported an outage on" }, { verb: "tried to report an outage on" }],
  update_job_status: [{ verb: "updated the status of" }, { verb: "tried to update the status of" }],
  demo_reset: [{ verb: "reset the demo workshop" }, { verb: "tried to reset the demo workshop" }],
};

/** Status steps that go backwards ("in_progress -> scheduled"): a mechanic undoing a Start or a Done. */
const STEP_BACK: Record<string, string> = {
  "in_progress -> scheduled": "not started yet",
  "done -> in_progress": "not done yet",
};

const STATUS_WORDS: Record<string, string> = {
  scheduled: "scheduled",
  in_progress: "in progress",
  waiting_parts: "waiting for parts",
  done: "done",
  cancelled: "cancelled",
};
const statusWord = (s: string) => STATUS_WORDS[s] ?? humanize(s);

/** "scheduled -> in_progress", or "in_progress -> waiting_parts: front shock absorbers (pair)", as words. */
function statusChange(ref: string | undefined, detail: string): Sentence | null {
  const m = /^(\w+)\s*->\s*(\w+)\s*(?::\s*(.*))?$/.exec(detail);
  if (!m) return null;
  const [, from, to, why] = m;
  const step = `${from} -> ${to}`;
  if (STEP_BACK[step]) return { verb: "stepped back", ref, tail: `to “${STEP_BACK[step]}”`, detail: null };
  if (to === "in_progress" && from === "scheduled") return { verb: "started", ref, detail: null };
  if (to === "in_progress" && from === "waiting_parts") {
    return { verb: "went back to work on", ref, tail: "(the part is in)", detail: null };
  }
  if (to === "done") return { verb: "marked", ref, tail: "done, ready for pickup", detail: null };
  if (to === "waiting_parts") {
    return { verb: "paused", ref, tail: why ? `to wait for a part: ${why}` : "to wait for a part", detail: null };
  }
  if (to === "scheduled") return { verb: "stepped back", ref, tail: "to scheduled", detail: null };
  return { verb: "moved", ref, tail: `from “${statusWord(from)}” to “${statusWord(to)}”`, detail: why || null };
}

/** "2026-12-05" -> "Sat 5 Dec". Parsed at noon UTC so no time zone shifts the date. */
const shortDay = (day: string) =>
  new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${day}T12:00:00Z`),
  );

/** Server details in words: ISO days as "Sat 5 Dec", "->" as an arrow. */
const readable = (s: string) => s.replace(/\b(\d{4}-\d{2}-\d{2})\b/g, (d) => shortDay(d)).replace(/\s*->\s*/g, " → ");

/** A customer's booking change: drop the server's bookkeeping ("(undo by the customer, link …)"). */
const bookingDetail = (detail: string) =>
  readable(
    detail.replace(/\s*\((?:undo by the customer|cancelled by the customer|confirmed by the customer)[^)]*\)\s*$/i, ""),
  ).trim() || null;

const BOOKING_ACTIONS = ["book_job", "move_booking", "cancel_booking", "undo_book", "undo_move", "undo_cancel"];

const textField = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

/**
 * A part a mechanic chose to buy from an ad (POST /api/parts/purchases). The detail is JSON
 * {title, priceText, site, url, by}; anything unreadable gives a plain sentence, never a crash.
 */
function partPurchase(ref: string | undefined, detail: string, allowed: boolean): Sentence {
  const verb = `${allowed ? "bought a part" : "tried to record a part purchase"}${ref ? " for" : ""}`;
  if (!allowed) return { verb, ref };
  let d: Record<string, unknown> | null = null;
  try {
    const parsed: unknown = JSON.parse(detail);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) d = parsed as Record<string, unknown>;
  } catch {
    // Not JSON: the sentence alone.
  }
  const title = textField(d?.title, 200);
  const site = textField(d?.site, 40);
  const href = typeof d?.url === "string" ? partAdHref(d.url) : null;
  return {
    who: textField(d?.by, 60) ?? undefined,
    verb,
    ref,
    detail: title ? [`“${title}”`, textField(d?.priceText, 40) ?? "price on the ad", site].filter(Boolean).join(" · ") : null,
    link: href ? { href, label: "Open the ad" } : undefined,
  };
}

export function describe(entry: ActivityEntry): Sentence {
  // Own keys only: an action named like an Object method ("toString") is unknown, not a function.
  const known = Object.hasOwn(SENTENCES, entry.action) ? SENTENCES[entry.action] : undefined;
  const ref = entry.target ?? undefined;
  const detail = entry.detail?.trim() ?? "";
  const allowed = entry.allowed;
  // A job the undo of a re-plan put back where it was: the server marks its row " (undo)".
  if (entry.action === "reschedule_job" && allowed && detail.endsWith("(undo)")) {
    return { verb: "moved back", ref, tail: "to its time before the re‑plan" };
  }
  if (entry.action === "update_job_status" && allowed) {
    const s = statusChange(ref, detail);
    if (s) return s;
  }
  if (known && allowed && BOOKING_ACTIONS.includes(entry.action)) {
    return { ...known[0], ref, detail: bookingDetail(detail) };
  }
  if (known && entry.action === "end_outage" && allowed) {
    return { ...known[0], ref, detail: /\(approved\)\s*$/.test(detail) ? "Approved by the lead mechanic" : undefined };
  }
  // The lead's decision on an end-outage proposal (detail "End outage: L2 back in service").
  const endDecision = /^End outage: (L\d+)\b/.exec(detail);
  if (endDecision && allowed && (entry.action === "approved_proposal" || entry.action === "rejected_proposal")) {
    const approved = entry.action === "approved_proposal";
    return { verb: approved ? "approved putting" : "rejected putting", ref: endDecision[1], tail: "back in service", detail: null };
  }
  // Logged with the proposal as target; the lift is in the detail ("L2 back in service, awaiting approval").
  if (entry.action === "propose_end_outage") {
    const lift = /^(L\d+)\b/.exec(detail)?.[1];
    const verb = allowed ? "proposed putting" : "tried to propose putting";
    if (lift) {
      return {
        verb,
        ref: lift,
        tail: "back in service",
        detail: allowed ? `Waiting for the lead mechanic's approval${ref ? ` (proposal ${shortRef(ref)})` : ""}` : undefined,
      };
    }
    return { verb: `${verb} a lift back in service${ref ? ":" : ""}`, ref };
  }
  if (entry.action === "part_purchase") return partPurchase(ref, detail, allowed);
  if (entry.action === "find_part") {
    // Target is the job the part is for, when there is one; the detail says what was searched.
    return { verb: `${allowed ? "searched" : "tried to search"} for a part${ref ? " for" : ""}`, ref };
  }
  // A pasted tester report may belong to no job: no target, so no dangling "on".
  if (entry.action === "tester_read" && !ref) {
    return { verb: allowed ? "read a diagnostic tester report" : "tried to read a diagnostic tester report" };
  }
  // GET /api/activity already words the stored brief ("Wrote suggestions for the mechanic: 2 likely causes, …");
  // the sentence says the first half, so the line keeps only the rest.
  if (known && entry.action === "mechanic_brief" && allowed) {
    return { ...known[0], ref, detail: detail.replace(/^wrote suggestions for the mechanic\s*:?\s*/i, "") || null };
  }
  if (known) return { ...known[allowed ? 0 : 1], ref };
  // Unknown actions still read as text: "ran “send message” on J-107".
  const name = `“${humanize(entry.action) || "an action"}”`;
  return { verb: `${entry.allowed ? "ran" : "tried"} ${name}${ref ? " on" : ""}`, ref };
}

/** "just now", "2 min ago", "3 h ago", "yesterday", "4 Dec". */
export function relativeTime(iso: string, now: number): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  if (h < 48) return "yesterday";
  return new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export const exactTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

/** The server's reason for a refusal, without a leading "Refused:" (the row already says so). */
export const refusalReason = (detail?: string | null) => detail?.replace(/^\s*refused\s*:\s*/i, "").trim() || null;
