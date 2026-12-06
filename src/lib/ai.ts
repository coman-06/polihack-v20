import "server-only";
import { createAnthropic } from "@ai-sdk/anthropic";
import type { ToolSet } from "ai";

// The shared AI module: the only place that knows about the model provider.
//
// The base URL is set explicitly. The Claude desktop app sets ANTHROPIC_BASE_URL
// in shells it starts, and the AI SDK would otherwise send our key there.
const anthropic = createAnthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
  baseURL: "https://api.anthropic.com/v1",
});

// Haiku 5.5 by default: the demo and the triage eval run on it. Set AI_MODEL in
// .env.local locally, or in Vercel's environment variables in production, to use another model.
export const AI_MODEL = process.env.AI_MODEL ?? "claude-haiku-5-5";

export function agentModel() {
  return anthropic(AI_MODEL);
}

// ---------------------------------------------------------------------------
// The notifier agent: a server-side agent, never in a chat, that sends one WhatsApp
// update through Infobip's MCP tool. Its tools and their guards live in
// src/lib/whatsapp.ts and src/lib/notifier.ts; this only runs the model with them.
// Returns what the tools returned, or null when the model call failed.

export async function runNotifier(input: {
  system: string;
  prompt: string;
  tools: ToolSet;
  timeoutMs: number;
}): Promise<{ toolName: string; output: unknown }[] | null> {
  const { generateText, stepCountIs } = await import("ai");
  try {
    const result = await generateText({
      model: agentModel(),
      system: input.system,
      prompt: input.prompt,
      tools: input.tools,
      stopWhen: stepCountIs(4),
      maxOutputTokens: 1500,
      abortSignal: AbortSignal.timeout(input.timeoutMs),
      providerOptions: { anthropic: { thinking: { type: "disabled" } } },
    });
    return result.steps.flatMap((s) => s.toolResults.map((r) => ({ toolName: String(r.toolName), output: r.output as unknown })));
  } catch (e) {
    console.error("runNotifier failed:", e instanceof Error ? e.message : e);
    return null;
  }
}

// ---------------------------------------------------------------------------
// Live web search for second-hand parts (find_part).

/** Fast and cheap: the search runs while a mechanic waits. Each search also costs $0.01. */
const SEARCH_MODEL = "claude-haiku-5-5";

export type WebListing = { title: string; priceText: string | null; url: string };

// Romanian phone numbers: 0 or +40 / 0040, then 2, 3 or 7 and eight more digits (07xx xxx xxx,
// 0722 12 34 56, +40 264 123 456). Ten digits in all, so years ("2013 - 2017"), 9-digit VW part
// codes ("036 103 469") and Bosch codes ("0 280 158 117") are left alone.
const PHONE = /(?:(?:\+|\b00)40[\s.-]?|\b0)[237](?:[\s.-]?\d){8}(?!\d)/g;

/** Removes phone numbers and email addresses from text that leaves the server or reaches the agent. */
export function stripContactDetails(text: string): string {
  return text.replace(PHONE, "").replace(/[^\s@]+@[^\s@]+\.[a-z]{2,}/gi, "");
}

/** The model's JSON answer, even with a sentence or a code fence around it; null if there is none. */
function parseListingsAnswer(text: string): unknown[] | null {
  const end = text.lastIndexOf("}");
  const starts = [text.search(/\{\s*"listings"/), text.indexOf("{")].filter((i) => i >= 0 && i < end);
  for (const start of starts) {
    try {
      const listings = (JSON.parse(text.slice(start, end + 1)) as { listings?: unknown }).listings;
      if (Array.isArray(listings)) return listings;
    } catch {
      // try the next candidate
    }
  }
  return null;
}

function urlKey(raw: string): string | null {
  try {
    const u = new URL(raw);
    return `${u.hostname.replace(/^www\./, "").toLowerCase()}${u.pathname.replace(/\/+$/, "")}`;
  } catch {
    return null;
  }
}

/**
 * Listings for a part (second-hand by default, or new-part offers), from Anthropic's web search limited to `domains`.
 * The model only reads each result's title and price; the server keeps a listing only
 * if its link is one the search really returned, and on an allowed site. `what` must
 * hold only the part and the car's make, model and year. Throws on a timeout or when
 * the search itself fails, so the caller can fall back.
 */
export async function searchSecondHandListings(opts: {
  what: string;
  domains: string[];
  maxSearches: number;
  timeoutMs: number;
  /** "new": offers of new parts in online shops (a used oil filter makes no sense). Default "used". */
  condition?: "used" | "new";
}): Promise<WebListing[]> {
  const { generateText } = await import("ai");
  const lookFor =
    opts.condition === "new"
      ? `Find up to 6 offers of NEW parts for sale for this car part: ${opts.what}.
Search Romanian online parts shops and write your search queries in Romanian (for example "filtru ulei Ford Focus 2015").`
      : `Find up to 6 second-hand (used) listings for sale for this car part: ${opts.what}.
Search Romanian classifieds and write your search queries in Romanian (for example "amortizoare fata Volkswagen Golf 2019").`;
  const which =
    opts.condition === "new"
      ? "Include only offers for that part that the shop says fit that car and its generation (a 2019 car means parts for the generation sold in 2019)."
      : "Include only ads for that part on that car and its generation (a 2019 car means parts for the generation sold in 2019; front means front, not rear).";
  const result = await generateText({
    model: anthropic(SEARCH_MODEL),
    abortSignal: AbortSignal.timeout(opts.timeoutMs),
    maxOutputTokens: 2000,
    // No extended thinking: it would spend the output budget and the 20-second limit.
    providerOptions: { anthropic: { thinking: { type: "disabled" } } },
    tools: {
      web_search: anthropic.tools.webSearch_20250305({
        maxUses: opts.maxSearches,
        allowedDomains: opts.domains,
      }),
    },
    prompt: `${lookFor}
Then answer with JSON only, no other text:
{"listings":[{"url":"<the listing's URL exactly as your search returned it>","title":"<the listing's title>","price":"<the price as shown, e.g. 450 lei, or null>"}]}
Use only URLs from your search results. A URL may be a page that lists several ads: then give each ad you can read on it (title and price) with that page's URL. Prefer single ads when the search returned them. ${which} Never include a seller's name or phone number. If nothing relevant was found, answer {"listings":[]}.`,
  });

  // Every URL the search returned, keyed for comparison, with its title.
  const found = new Map<string, { url: string; title: string | null }>();
  let searchFailed = false;
  for (const step of result.steps) {
    for (const part of step.content) {
      if (part.type === "tool-error" && part.toolName === "web_search") searchFailed = true;
      if (part.type !== "tool-result" || part.toolName !== "web_search") continue;
      const output = part.output as unknown;
      if (!Array.isArray(output)) {
        searchFailed = true;
        continue;
      }
      for (const r of output as { url?: string; title?: string | null }[]) {
        const key = r?.url ? urlKey(r.url) : null;
        if (key && r.url) found.set(key, { url: r.url, title: r.title ?? null });
      }
    }
  }
  if (found.size === 0 && searchFailed) throw new Error("web search failed");

  const allowed = (host: string) => opts.domains.some((d) => host === d || host.endsWith(`.${d}`));
  // No readable answer (cut off, or prose instead of JSON): we can't tell "nothing found"
  // from "didn't work", so throw and let the caller fall back instead of showing an empty "ok".
  const answer = parseListingsAnswer(result.text);
  if (!answer) throw new Error(`unreadable search answer (finish: ${result.finishReason})`);
  const proposed = answer.filter(
    (p): p is { url?: unknown; title?: unknown; price?: unknown } => typeof p === "object" && p !== null,
  );

  const seen = new Set<string>();
  const listings: WebListing[] = [];
  for (const p of proposed) {
    const key = typeof p.url === "string" ? urlKey(p.url) : null;
    const hit = key ? found.get(key) : undefined;
    if (!key || !hit || !allowed(new URL(hit.url).hostname.replace(/^www\./, ""))) continue;
    const title = stripContactDetails(typeof p.title === "string" && p.title.trim() ? p.title : (hit.title ?? "Listing"))
      .replace(/�/g, "") // characters lost to the page's encoding
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120);
    // A shop's search page is not an offer ("Cauți ulei ford focus? Alege din oferta eMAG.ro").
    if (/^cau[tț]i\b|alege din oferta/i.test(title)) continue;
    // One page of results can hold several ads: keep each ad once.
    if (seen.has(`${key} ${title}`)) continue;
    seen.add(`${key} ${title}`);
    // A price is a number with lei or RON ("41,75 Lei"), never a product name with a digit in it.
    const price =
      typeof p.price === "string" && /\d[\d.,\s]*(lei|ron)\b/i.test(p.price) ? stripContactDetails(p.price).trim().slice(0, 40) : null;
    listings.push({ title, priceText: price || null, url: hit.url });
    if (listings.length === 6) break;
  }
  return listings;
}

// ---------------------------------------------------------------------------
// Suggestions for the mechanic (job_brief). Only the customer's description and
// the car's make, model and year are sent. The result goes to staff only, never
// to the front-desk agent or a customer: the customer still gets no diagnosis.

export interface BriefDraft {
  possibleCauses: { cause: string; why: string; likelihood: "common" | "possible" | "less likely" }[];
  checks: { step: string; minutes: number }[];
  partHints: string[];
  suggestedSkill: string;
  safety: string | null;
}

export async function briefFromSymptoms(input: {
  symptoms: string;
  /** The front desk's clarifying questions and the customer's answers, if it asked any. */
  answers?: { question: string; answer: string }[];
  vehicle: string;
  skills: string[];
}): Promise<BriefDraft | null> {
  const { generateText, Output } = await import("ai");
  const { z } = await import("zod");
  const schema = z.object({
    possibleCauses: z
      .array(
        z.object({
          cause: z.string().describe("A component and what's wrong with it, e.g. 'Front wheel out of balance'"),
          why: z.string().describe("One short sentence linking it to the description"),
          likelihood: z.enum(["common", "possible", "less likely"]),
        }),
      )
      .describe("Two to four causes, most likely first"),
    checks: z
      .array(z.object({ step: z.string().describe("A concrete check, in the order to do them"), minutes: z.number().int().describe("Realistic minutes, 5 to 60") }))
      .describe("Three to five checks, in order"),
    // No length limits in the schema: the model doesn't always respect them and one
    // extra item would throw the whole answer away. The lists are trimmed below.
    partHints: z.array(z.string()).describe("Up to five parts worth having ready, as short generic names, e.g. 'wheel balancing weights', 'front brake pads'"),
    suggestedSkill: z.string().describe(`One of: ${input.skills.join(", ")}`),
    safety: z.string().nullable().describe("One sentence if the car may be unsafe to drive until checked, else null"),
  });
  try {
    const { output } = await generateText({
      model: agentModel(),
      maxOutputTokens: 1200,
      providerOptions: { anthropic: { thinking: { type: "disabled" } } },
      output: Output.object({ schema }),
      system:
        "You help a mechanic in a car workshop in Romania prepare for a diagnostic appointment. Write for the mechanic, not the customer: short, concrete, workshop language. Order the causes from most to least likely for this make, model and year. Checks are what to do first, in order, with realistic minutes. Never invent facts about this specific car beyond the description.",
      prompt:
        `Car: ${input.vehicle}\nThe customer's description: "${input.symptoms}"` +
        (input.answers?.length
          ? `\nThe front desk asked, and the customer answered:\n${input.answers.map((a) => `- Q: "${a.question}" A: "${a.answer}"`).join("\n")}`
          : ""),
    });
    const skill = input.skills.includes(output.suggestedSkill) ? output.suggestedSkill : "diagnostics";
    if (!output.possibleCauses.length || !output.checks.length) return null;
    return {
      possibleCauses: output.possibleCauses.slice(0, 4),
      checks: output.checks.slice(0, 5).map((c) => ({ ...c, minutes: Math.min(120, Math.max(1, Math.round(c.minutes))) })),
      partHints: output.partHints.slice(0, 5),
      suggestedSkill: skill,
      safety: output.safety,
    };
  } catch (e) {
    console.error("briefFromSymptoms failed", e);
    return null;
  }
}

/** One prediction from a diagnostic tester's readings, for the mechanic. */
export interface TesterFinding {
  part: string;
  risk: "now" | "soon" | "watch";
  horizon: string;
  why: string;
  basedOn: string[];
}

/**
 * What is likely to fail soon, from a tester (OBD-II scanner) report. Every
 * finding must cite the codes or reading keys it rests on; the caller drops
 * findings whose citations aren't in the report. Null if the model fails.
 */
export async function predictFromTester(input: {
  vehicle: string | null;
  mileageKm: number | null;
  codes: { code: string; description: string; status: string }[];
  readings: { key: string; label: string; value: string; unit: string }[];
}): Promise<TesterFinding[] | null> {
  const { generateText, Output } = await import("ai");
  const { z } = await import("zod");
  // No length limits in the schema (one extra item would throw the whole answer away); trimmed by the caller.
  const schema = z.object({
    findings: z
      .array(
        z.object({
          part: z.string().describe("The component, in workshop words, e.g. 'Starter battery', 'Front brake pads'"),
          risk: z.enum(["now", "soon", "watch"]).describe("now: fix before the car leaves; soon: within weeks or a few thousand km; watch: check at the next service"),
          horizon: z.string().describe("A plain estimate, e.g. 'before winter', 'within 2,000 km', 'next service'"),
          why: z.string().describe("One sentence linking the readings to the prediction"),
          basedOn: z.array(z.string()).describe("The fault codes (e.g. P0401) or reading keys (exactly as given) this rests on"),
        }),
      )
      .describe("Up to six findings, most urgent first. Only what the readings support."),
  });
  const lines = [
    `Car: ${input.vehicle ?? "unknown"}${input.mileageKm ? `, ${input.mileageKm.toLocaleString("en-GB")} km` : ""}`,
    "Fault codes:",
    ...(input.codes.length ? input.codes.map((c) => `- ${c.code} (${c.status}): ${c.description}`) : ["- none"]),
    "Readings (key: label = value unit):",
    ...input.readings.map((r) => `- ${r.key}: ${r.label} = ${r.value} ${r.unit}`.trimEnd()),
  ];
  try {
    const { output } = await generateText({
      model: agentModel(),
      maxOutputTokens: 1500,
      providerOptions: { anthropic: { thinking: { type: "disabled" } } },
      output: Output.object({ schema }),
      system:
        "You help a mechanic read a diagnostic tester report and spot what is likely to fail soon. Write for the mechanic: short, concrete, workshop language. Base every finding only on the codes and readings given, and cite them in basedOn using the exact code or reading key. Don't repeat a confirmed fault as a prediction unless it points to a part that will fail. Never invent readings.",
      prompt: lines.join("\n"),
    });
    return output.findings;
  } catch (e) {
    console.error("predictFromTester failed", e);
    return null;
  }
}
