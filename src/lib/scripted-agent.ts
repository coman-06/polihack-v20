import "server-only";
import { randomUUID } from "node:crypto";
import { BuiltInAgent, type BuiltInAgentCustomFactoryConfig } from "@copilotkit/runtime/v2";
import { suggestReplan, type ReplanSuggestion } from "./replan";
import { agentDayPlan, applyProposal, containsPersonalData, createReplanProposal, today } from "./workshop";

// The demo's fallback when the model misbehaves or the API is down: a scripted
// workshop agent with no AI model. It handles a job update ("J-107 is waiting for
// front shocks": the mechanic confirms it on a card) and one disruption, a lift out of
// service, by calling the same server tools as the real agent in a fixed order
// (plan, propose, wait for the lead mechanic's approval, apply, then offer the
// jobs that didn't fit their earliest real slot). It speaks AG-UI like the real
// agent, so the chat shows the same tool lines, approval cards and board moves,
// and the server enforces the same permissions. It says it is a fallback.

type Factory = BuiltInAgentCustomFactoryConfig["factory"];
type Ctx = Parameters<Factory>[0];
type AgEvent = Awaited<ReturnType<Factory>> extends AsyncIterable<infer E> ? E : never;
type InputMessage = Ctx["input"]["messages"][number];
type ToolCall = { id: string; function: { name: string; arguments: string } };

const ev = (e: Record<string, unknown>) => e as unknown as AgEvent;

export const FALLBACK_NOTE = "Scripted fallback, no AI model: the same server tools run in a fixed order.";

const HELP = `${FALLBACK_NOTE} In this mode I handle two things: a lift out of service ("Lift 2 is broken until Thursday") and a job update ("J-107 is waiting for front shock absorbers", "J-107 started", "J-107 is done"). Switch the AI agent back on for anything else.`;

function* say(text: string) {
  const messageId = randomUUID();
  yield ev({ type: "TEXT_MESSAGE_START", messageId, role: "assistant" });
  yield ev({ type: "TEXT_MESSAGE_CONTENT", messageId, delta: text });
  yield ev({ type: "TEXT_MESSAGE_END", messageId });
}

/** One tool call with its arguments, plus its result when the server ran it. */
function* call(name: string, args: unknown, result?: unknown) {
  const toolCallId = randomUUID();
  yield ev({ type: "TOOL_CALL_START", toolCallId, toolCallName: name, parentMessageId: randomUUID() });
  yield ev({ type: "TOOL_CALL_ARGS", toolCallId, delta: JSON.stringify(args) });
  yield ev({ type: "TOOL_CALL_END", toolCallId });
  if (result !== undefined)
    yield ev({ type: "TOOL_CALL_RESULT", messageId: randomUUID(), toolCallId, role: "tool", content: JSON.stringify(result) });
}

function text(m: InputMessage): string {
  const content = (m as { content?: unknown }).content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) return content.map((p: { text?: unknown }) => (typeof p?.text === "string" ? p.text : "")).join(" ");
  return "";
}

function toolCalls(messages: InputMessage[]): ToolCall[] {
  return messages.flatMap((m) => (m.role === "assistant" ? (((m as { toolCalls?: ToolCall[] }).toolCalls ?? []) as ToolCall[]) : []));
}

function resultOf<T>(messages: InputMessage[], toolCallId: string): T | null {
  const m = messages.find((x) => x.role === "tool" && (x as { toolCallId?: string }).toolCallId === toolCallId);
  try {
    return m ? (JSON.parse(text(m)) as T) : null;
  } catch {
    return null;
  }
}

// ---- Understanding "Lift 2 is broken until Thursday" (English or Romanian) ----

const DAY_NAMES: Array<[RegExp, number]> = [
  [/\b(sunday|sun|duminic[aă])\b/i, 0],
  [/\b(monday|mon|luni)\b/i, 1],
  [/\b(tuesday|tue|tues|mar[tț]i)\b/i, 2],
  [/\b(wednesday|wed|miercuri)\b/i, 3],
  [/\b(thursday|thu|thurs|joi)\b/i, 4],
  [/\b(friday|fri|vineri)\b/i, 5],
  [/\b(saturday|sat|s[aâ]mb[aă]t[aă])\b/i, 6],
];

function addDays(day: string, n: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function parseOutage(message: string, from = today()): { liftId: string; untilDay: string; reason: string } | null {
  const lift = message.match(/\b(?:lift|l|ridic[aă]torul|ridic[aă]tor|elevatorul|elevator|rampa)\s*(?:nr\.?|no\.?|#)?\s*([1-4])\b/i);
  if (!lift) return null;
  let untilDay = from;
  const iso = message.match(/\b(20\d\d-\d\d-\d\d)\b/);
  const dm = message.match(/\b(\d{1,2})[./](\d{1,2})\b/);
  if (iso) untilDay = iso[1];
  else if (/\b(tomorrow|m[aâ]ine)\b/i.test(message)) untilDay = addDays(from, 1);
  else if (dm) untilDay = `${from.slice(0, 4)}-${dm[2].padStart(2, "0")}-${dm[1].padStart(2, "0")}`;
  else {
    const named = DAY_NAMES.find(([re]) => re.test(message));
    if (named) {
      const now = new Date(`${from}T12:00:00Z`).getUTCDay();
      untilDay = addDays(from, (named[1] - now + 7) % 7);
    }
  }
  if (untilDay < from) untilDay = from;
  const said = message.replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s/)[0].slice(0, 80);
  // The reason is shown on the board and read by the agent: never a phone number or a plate.
  const reason = said && !containsPersonalData(said) ? said : "reported by staff";
  return { liftId: `L${lift[1]}`, untilDay, reason };
}

type JobUpdate = { jobId: string; status: "in_progress" | "waiting_parts" | "done"; part?: string };

/** "J-107 is waiting for front shock absorbers", "started J-107", "J-107 done": a job id and one status word. */
export function parseJobUpdate(message: string): JobUpdate | null {
  const id = message.match(/\bJ-?(\d{2,5})\b/i);
  if (!id) return null;
  const jobId = `J-${id[1]}`;
  const waiting = message.match(/\b(?:waiting|waits|wait)\s+(?:for|on)\s+(.+)$/i) ?? message.match(/\b(?:a[sș]teapt[aă]|a[sș]tept[aă]m)\s+(.+)$/i);
  if (waiting) {
    const part = waiting[1]
      .replace(/[.!?]+$/, "")
      .replace(/^(?:a|an|the|new|o|un)\s+/i, "")
      .replace(/^(?:parts?|piese|pies[aă])$/i, "")
      .trim()
      .slice(0, 80);
    return { jobId, status: "waiting_parts", part: part || undefined };
  }
  if (/\b(?:done|finished|ready|complete[d]?|gata|terminat[aă]?)\b/i.test(message)) return { jobId, status: "done" };
  if (/\b(?:started|starting|start|began|begun|working on|resumed|lucrez)\b|[iî]nceput/i.test(message)) return { jobId, status: "in_progress" };
  return null;
}

// ---- The script ----

async function* plan(message: string) {
  // A job update first: "I started J-107 on lift 3" names a lift but is not an outage.
  const update = parseJobUpdate(message);
  if (update) {
    const job = (await agentDayPlan(today())).jobs.find((j) => j.id === update.jobId);
    yield* say(`${FALLBACK_NOTE} Here is the update for you to confirm.`);
    yield* call("confirm_job_update", { ...update, ...(job ? { car: job.vehicle } : {}) });
    return;
  }
  const outage = parseOutage(message);
  if (!outage) {
    yield* say(HELP);
    return;
  }
  const suggestion = await suggestReplan(outage);
  yield* call("plan_around_outage", outage, suggestion);
  if ("error" in suggestion) {
    yield* say(`${FALLBACK_NOTE} The server couldn't plan this: ${(suggestion as { error: string }).error}`);
    return;
  }
  const s = suggestion as ReplanSuggestion;
  if (!s.changes.length) {
    yield* say(`${FALLBACK_NOTE} ${s.summary}`);
    return;
  }
  yield* propose(s.summary.replace("options follow after approval", "their earliest real slots follow after approval"), s.outage, s.changes);
}

async function* propose(
  summary: string,
  outage: ReplanSuggestion["outage"] | undefined,
  changes: Array<{ jobId: string; day: string; start: string; liftId: string; mechanicId: string; messageDraft?: string }>,
) {
  const args = {
    summary,
    ...(outage ? { outage } : {}),
    changes: changes.map(({ jobId, day, start, liftId, mechanicId, messageDraft }) => ({ jobId, day, start, liftId, mechanicId, messageDraft })),
  };
  const saved = await createReplanProposal(args);
  yield* call("propose_replan", args, saved);
  if (!saved.ok) {
    yield* say(`${FALLBACK_NOTE} The server rejected the plan: ${(saved.problems ?? []).slice(0, 3).join("; ")}`);
    return;
  }
  yield* say(`${FALLBACK_NOTE} Here is the plan for your approval.`);
  yield* call("request_approval", { proposalId: saved.proposalId });
}

async function* afterDecision(messages: InputMessage[], decision: { decision?: string; proposalId?: string }) {
  if (decision.decision === "needs_lead_mechanic") {
    yield* say("Only the lead mechanic can approve a new plan. Nothing changed: ask them to report the problem from their own chat.");
    return;
  }
  if (decision.decision !== "approved" || !decision.proposalId) {
    yield* say("Rejected: nothing on the board changed. Tell me what to change, or switch the AI agent back on.");
    return;
  }
  const applied = await applyProposal(decision.proposalId);
  yield* call("apply_proposal", { proposalId: decision.proposalId }, applied);
  if (!applied.ok) {
    yield* say(`The server refused to apply it: ${applied.reason}`);
    return;
  }
  // After the outage plan, offer the jobs that didn't fit their earliest real slot,
  // once. The lead mechanic can untick any of them on the approval card.
  const done = "Done: the board is updated, and each customer sees their new time on their My car page.";
  const calls = toolCalls(messages);
  const lastPlanAt = calls.map((c) => c.function.name).lastIndexOf("plan_around_outage");
  const proposalsSincePlan = lastPlanAt < 0 ? 0 : calls.slice(lastPlanAt).filter((c) => c.function.name === "propose_replan").length;
  const s = proposalsSincePlan === 1 ? resultOf<ReplanSuggestion>(messages, calls[lastPlanAt].id) : null;
  const offers = (s?.unplaced ?? []).filter((u) => u.options[0]);
  if (!offers.length) {
    yield* say(done);
    return;
  }
  const changes = offers.map((u) => {
    const o = u.options[0];
    const when = o.label.split(" on ")[0]; // "Mon 07.12 at 10:30"
    return {
      jobId: u.jobId,
      day: o.day,
      start: o.start,
      liftId: o.liftId,
      mechanicId: o.mechanicId,
      messageDraft: `Hello {{customer_name}}, one of our lifts is out of service, so your ${u.vehicle} (${u.work}) is now booked for ${when}. If that time doesn't suit you, ask for another one on your My car page.`,
    };
  });
  const slots = offers.map((u) => `${u.jobId} ${u.options[0].label}`).join("; ");
  const summary = `${offers.map((u) => `${u.jobId} (${u.vehicle})`).join(" and ")} ${offers.length === 1 ? "doesn't" : "don't"} fit before ${s!.outage.liftId} is back. Earliest real slots: ${slots}${slots.endsWith(".") ? "" : "."}`;
  yield* propose(summary, undefined, changes);
}

async function* script(ctx: Ctx) {
  const messages = ctx.input.messages;
  const last = messages[messages.length - 1];
  if (!last) return;
  if (last.role === "tool") {
    const id = (last as { toolCallId?: string }).toolCallId;
    const answered = toolCalls(messages).find((c) => c.id === id);
    if (answered?.function.name === "request_approval") {
      yield* afterDecision(messages, resultOf(messages, id!) ?? {});
    }
    if (answered?.function.name === "confirm_job_update") {
      const r = resultOf<{ updated?: boolean; declined?: boolean; error?: string; noteNotSaved?: unknown }>(messages, id!) ?? {};
      // The card already says what happened; this line only says what to do next.
      yield* say(
        r.updated && r.noteNotSaved
          ? "The status is saved. Send me the update for the customer again in a moment."
          : r.updated
          ? "Done. Tell me the next update when you have one."
          : r.declined
            ? "Tell me what to change."
            : "Check the job on the board, or tell me a different update.",
      );
    }
    return;
  }
  if (last.role === "user") yield* plan(text(last));
}

export function createScriptedWorkshopAgent() {
  return new BuiltInAgent({ type: "custom", name: "Workshop agent (scripted fallback)", factory: (ctx) => script(ctx) });
}

/** The fallback is on when the env says so (API down), or for one browser via a cookie the lead mechanic sets. */
export function scriptedFallbackOn(request: Request) {
  if (process.env.AGENT_FALLBACK === "scripted") return true;
  return /(?:^|;\s*)agent_mode=scripted(?:;|$)/.test(request.headers.get("cookie") ?? "");
}
