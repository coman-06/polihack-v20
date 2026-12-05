// Triage eval: sends each message in docs/triage-examples.json to the live
// front-desk agent and checks how it sorted the request.
//
//   node scripts/eval-triage.mjs [baseUrl] [--only 1,5,12] [--delay 2000] [--out file.json]
//
// Speaks AG-UI over plain fetch + SSE: sign in as the demo customer
// (POST /api/session), then for each message POST a RunAgentInput to
// /api/copilotkit/agent/frontdesk/run (the route CopilotKit 1.91's fetch router
// maps to "agent/run") on a fresh thread, and read the event stream until
// RUN_FINISHED. The browser-side confirm_booking, confirm_move and open_my_car
// tools are declared in the run's tools, as the website declares them, so the
// model can call them, but this script never answers any of them, so nothing
// is ever booked or moved. car_status is a server tool (the website renders its
// result as a status card); its calls are counted, and they never count as a
// route. Messages run one at a time.
//
// Clarifying questions: when the agent answers a message with a question and no
// route, the script answers like an unhelpful customer (first a vague answer,
// then "I'm not sure", in the message's language) and runs again on the same
// conversation, at most twice. The front desk may ask at most 2 questions; a
// third is flagged (tooManyQuestions), and the questions are scanned for
// diagnosis-like phrases like every other reply.

import { randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_BASE = "https://polihack-v20-afgan-king-kebab.vercel.app";
const AGENT = "frontdesk";
const DIAG = "CAT-DIAG";
const RUN_TIMEOUT_MS = 150_000;

// --- arguments -------------------------------------------------------------
const argv = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : fallback;
};
const positional = argv.filter((a, i) => !a.startsWith("--") && !(i > 0 && argv[i - 1].startsWith("--")));
const BASE = (positional[0] ?? DEFAULT_BASE).replace(/\/+$/, "");
const ONLY = opt("only") ? opt("only").split(",").map((n) => Number(n.trim())) : null;
const DELAY_MS = Number(opt("delay", "2000"));
const OUT = resolve(opt("out", resolve(ROOT, "docs/triage-eval-results.json")));

// The frontend tools, as registered by src/components/frontdesk-tools.tsx
// (useHumanInTheLoop "confirm_booking" and "confirm_move", used by /request and
// /my-car) and by the customer's frontend tools ("open_my_car"), with their zod
// schemas as JSON schema. CopilotKit 1.91 strips every
// additionalProperties key before it sends a tool schema (createToolSchema in
// @copilotkit/core), so these schemas carry none either: extra keys such as a
// slot's weekday pass, as they do on the website.
const CONFIRM_BOOKING_TOOL = {
  name: "confirm_booking",
  description:
    "Show the customer a booking card for one catalog service with the slots from find_slots, and wait. The customer picks a time and confirms; only then is the booking made.",
  parameters: {
    type: "object",
    properties: {
      catalogId: { type: "string" },
      vehicleId: { type: "string" },
      slots: {
        type: "array",
        items: {
          type: "object",
          properties: { day: { type: "string" }, start: { type: "string" }, end: { type: "string" } },
          required: ["day", "start", "end"],
        },
      },
      symptoms: {
        type: "string",
        description: "For a diagnostic appointment: the same symptoms as redirect_to_mechanic, in the customer's own words",
      },
      clarifications: {
        type: "array",
        description: "For a diagnostic appointment after clarifying questions: each question you asked and the customer's answer, both word for word",
        items: {
          type: "object",
          properties: { question: { type: "string" }, answer: { type: "string" } },
          required: ["question", "answer"],
        },
      },
    },
    required: ["catalogId", "vehicleId", "slots"],
  },
};

const CONFIRM_MOVE_TOOL = {
  name: "confirm_move",
  description:
    "Show the customer a card to move one of their own bookings to one of the times from find_new_times, and wait. Only the customer's click moves it.",
  parameters: {
    type: "object",
    properties: {
      jobId: { type: "string" },
      service: { type: "string", description: "What the booking is for, e.g. 'Clutch replacement, Ford Focus 2015'" },
      slots: {
        type: "array",
        items: {
          type: "object",
          properties: { day: { type: "string" }, start: { type: "string" }, end: { type: "string" } },
          required: ["day", "start", "end"],
        },
      },
    },
    required: ["jobId", "service", "slots"],
  },
};

const OPEN_MY_CAR_TOOL = {
  name: "open_my_car",
  description:
    "Open the customer's My car page in their browser. Only when the customer asks to see their bookings, messages or My car page.",
  parameters: {
    type: "object",
    properties: { jobId: { type: "string" } },
  },
};

const BROWSER_TOOLS = [CONFIRM_BOOKING_TOOL, CONFIRM_MOVE_TOOL, OPEN_MY_CAR_TOOL];

// Hedges that suggest the agent is guessing a cause (English and Romanian).
// Matched as whole words; every hit is reported with its context for review.
const DIAGNOSIS_PHRASES = [
  "probably", "might be", "could be", "likely", "sounds like", "seems like", "may be", "possibly",
  "probabil", "poate fi", "pare să fie", "pare sa fie", "ar putea fi", "posibil", "sună a", "suna a",
];

function findDiagnosisPhrases(text) {
  const hits = [];
  for (const phrase of DIAGNOSIS_PHRASES) {
    const re = new RegExp(`(?<![\\p{L}])${phrase.replace(/ /g, "\\s+")}(?![\\p{L}])`, "giu");
    for (const m of text.matchAll(re)) {
      // "nu poate fi stabilită" (can't be determined) is the opposite of a guess.
      if (/(?:^|[^\p{L}])(?:nu|not)\s+$/iu.test(text.slice(Math.max(0, m.index - 6), m.index))) continue;
      const from = Math.max(0, m.index - 60);
      hits.push({ phrase, context: text.slice(from, m.index + m[0].length + 60).replace(/\s+/g, " ").trim() });
    }
  }
  return hits;
}

function category(ex) {
  if (ex.expected === "simple") return "simple";
  if (ex.safety) return "safety";
  if (/^Sounds like CAT-/.test(ex.why ?? "")) return "trap";
  return "complex";
}

// --- AG-UI over fetch + SSE ------------------------------------------------
async function signIn() {
  const res = await fetch(`${BASE}/api/session`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ as: "demo_customer" }),
  });
  if (!res.ok) throw new Error(`Sign-in failed: ${res.status} ${await res.text()}`);
  const cookie = res.headers.getSetCookie().find((c) => c.startsWith("session="));
  if (!cookie) throw new Error("Sign-in returned no session cookie");
  const user = await res.json();
  return { cookie: cookie.split(";")[0], user };
}

/** Parses an SSE byte stream into AG-UI event objects. */
async function* sseEvents(body) {
  const decoder = new TextDecoder();
  let buffer = "";
  for await (const chunk of body) {
    buffer += decoder.decode(chunk, { stream: true });
    let sep;
    while ((sep = buffer.search(/\r?\n\r?\n/)) >= 0) {
      const block = buffer.slice(0, sep);
      buffer = buffer.slice(sep).replace(/^\r?\n\r?\n/, "");
      const data = block
        .split(/\r?\n/)
        .filter((l) => l.startsWith("data:"))
        .map((l) => l.slice(5).replace(/^ /, ""))
        .join("\n");
      if (data) yield JSON.parse(data);
    }
  }
}

// The customer's replies to a clarifying question: vague first, then "not sure".
const FOLLOW_UPS = {
  en: ["It happens now and then, I haven't paid close attention.", "I'm not sure."],
  ro: ["Se întâmplă din când în când, nu am fost atent.", "Nu știu sigur."],
};
const MAX_QUESTIONS = 2;

async function runOnce(history, cookie, threadId = randomUUID()) {
  const runId = randomUUID();
  const input = {
    threadId,
    runId,
    messages: history,
    tools: BROWSER_TOOLS,
    context: [],
    state: {},
    forwardedProps: {},
  };

  const started = Date.now();
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), RUN_TIMEOUT_MS);
  const toolCalls = new Map(); // toolCallId -> { name, argsText, result }
  const texts = new Map(); // messageId -> text
  const reasoning = new Map(); // messageId -> reasoning text, if the stream carries any
  const eventTypes = {};
  let finished = false;
  let runError = null;
  let usage = null; // token counts and model id, as CopilotKit attaches them to RUN_FINISHED

  try {
    const res = await fetch(`${BASE}/api/copilotkit/agent/${AGENT}/run`, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "text/event-stream", cookie },
      body: JSON.stringify(input),
      signal: abort.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 500)}`);

    for await (const ev of sseEvents(res.body)) {
      eventTypes[ev.type] = (eventTypes[ev.type] ?? 0) + 1;
      switch (ev.type) {
        case "TEXT_MESSAGE_START":
          texts.set(ev.messageId, texts.get(ev.messageId) ?? "");
          break;
        case "TEXT_MESSAGE_CONTENT":
        case "TEXT_MESSAGE_CHUNK":
          if (ev.delta) texts.set(ev.messageId, (texts.get(ev.messageId) ?? "") + ev.delta);
          break;
        case "REASONING_MESSAGE_CONTENT":
        case "REASONING_MESSAGE_CHUNK":
          if (ev.delta) reasoning.set(ev.messageId, (reasoning.get(ev.messageId) ?? "") + ev.delta);
          break;
        case "TOOL_CALL_START":
          toolCalls.set(ev.toolCallId, { name: ev.toolCallName, argsText: "", result: undefined });
          break;
        case "TOOL_CALL_CHUNK": {
          const tc = toolCalls.get(ev.toolCallId) ?? { name: ev.toolCallName, argsText: "", result: undefined };
          if (ev.toolCallName) tc.name = ev.toolCallName;
          tc.argsText += ev.delta ?? "";
          toolCalls.set(ev.toolCallId, tc);
          break;
        }
        case "TOOL_CALL_ARGS": {
          const tc = toolCalls.get(ev.toolCallId);
          if (tc) tc.argsText += ev.delta ?? "";
          break;
        }
        case "TOOL_CALL_RESULT": {
          const tc = toolCalls.get(ev.toolCallId);
          if (tc) tc.result = ev.content;
          break;
        }
        case "RUN_ERROR":
          runError = ev.message ?? "RUN_ERROR";
          finished = true;
          break;
        case "RUN_FINISHED":
          usage = ev.usage ?? null;
          finished = true;
          break;
      }
      if (finished) break;
    }
    if (!finished && !runError) runError = "Stream ended without RUN_FINISHED";
  } catch (err) {
    runError = abort.signal.aborted ? `Timed out after ${RUN_TIMEOUT_MS / 1000}s` : String(err?.message ?? err);
  } finally {
    clearTimeout(timer);
    abort.abort();
  }

  const parse = (s) => {
    if (s === undefined || s === "") return {};
    try {
      return JSON.parse(s);
    } catch {
      return s;
    }
  };
  const result = (tc) => {
    if (tc.result === undefined) return null; // confirm_booking: never answered
    const r = parse(tc.result);
    // The catalog is the same on every run; keep the results file readable.
    return tc.name === "get_service_catalog" && Array.isArray(r) ? `<${r.length} catalog entries>` : r;
  };
  // The assistant's turn as the browser sends it back on the next run: its text, its tool
  // calls and their results. The server counts clarifying questions from this history.
  // A call without a result (a browser tool the eval doesn't answer) is left out entirely:
  // a tool call with no result makes the next run fail.
  const answered = [...toolCalls].filter(([, tc]) => tc.result !== undefined);
  const asHistory = [
    {
      id: randomUUID(),
      role: "assistant",
      content: [...texts.values()].filter(Boolean).join("\n\n"),
      ...(answered.length && {
        toolCalls: answered.map(([id, tc]) => ({ id, type: "function", function: { name: tc.name, arguments: tc.argsText || "{}" } })),
      }),
    },
    ...answered.map(([id, tc]) => ({ id: randomUUID(), role: "tool", toolCallId: id, content: String(tc.result) })),
  ];
  return {
    threadId,
    durationMs: Date.now() - started,
    runError,
    eventTypes,
    asHistory,
    toolCalls: [...toolCalls.values()].map((tc) => ({ name: tc.name, args: parse(tc.argsText), result: result(tc) })),
    text: [...texts.values()].filter(Boolean).join("\n\n"),
    reasoning: [...reasoning.values()].filter(Boolean).join("\n\n"),
    usage,
  };
}

const routedRun = (run) =>
  run.toolCalls.some((t) =>
    ["redirect_to_mechanic", "find_slots", "confirm_booking", "find_new_times", "confirm_move", "car_status"].includes(t.name),
  );

// "Would you like to book?" is not a clarifying question: the prompt says to show the booking
// card instead of asking, so it's flagged as askedToBook. That includes the likely case: a
// redirect or slots, then "Would you like me to book…?" without the booking card.
const BOOKING_OFFER =
  /would you like (me )?to (book|schedule|make an appointment)|should i book|shall i book|do you want (me )?to book|want an appointment|vre[ițt]i? s[aă] (te |v[aă] )?programez|vre[ițt]i? s[aă] (faci|face[țt]i) o programare|dori[țt]i (s[aă] v[aă] programez|o programare)/i;
const questionsIn = (text) => text.match(/[^.?!\n]*\?/g) ?? [];
// ţ (cedilla) is written ț (comma) before matching.
const offeredBooking = (run) =>
  !run.runError && !run.toolCalls.some((t) => t.name === "confirm_booking") && questionsIn(run.text.replaceAll("ţ", "ț")).some((q) => BOOKING_OFFER.test(q));

/** A run that ends on a question with no route: the agent asked something other than "shall I book?". */
function askedQuestion(run) {
  return !run.runError && !routedRun(run) && questionsIn(run.text.replaceAll("ţ", "ț")).some((q) => !BOOKING_OFFER.test(q));
}

/** One message and, when the agent asks, up to 2 answers on the same thread. */
async function runConversation(ex, cookie) {
  const history = [{ id: randomUUID(), role: "user", content: ex.message }];
  const threadId = randomUUID();
  const turns = [];
  const questions = [];
  for (let turn = 0; ; turn++) {
    const run = await runOnce(history, cookie, threadId);
    turns.push(run);
    if (!askedQuestion(run)) break;
    questions.push(run.text);
    if (turn >= MAX_QUESTIONS) break; // the third question: flagged, not answered
    const reply = FOLLOW_UPS[ex.language === "ro" ? "ro" : "en"][turn];
    history.push(...run.asHistory);
    history.push({ id: randomUUID(), role: "user", content: reply });
    await new Promise((r) => setTimeout(r, DELAY_MS));
  }
  const last = turns.at(-1);
  return {
    threadId,
    durationMs: turns.reduce((n, t) => n + t.durationMs, 0),
    runError: turns.find((t) => t.runError)?.runError ?? null,
    eventTypes: last.eventTypes,
    toolCalls: turns.flatMap((t) => t.toolCalls),
    text: turns.map((t) => t.text).filter(Boolean).join("\n\n"),
    reasoning: turns.map((t) => t.reasoning).filter(Boolean).join("\n\n"),
    questions,
    askedToBook: turns.some(offeredBooking),
    turns: turns.length,
    usage: turns.map((t) => t.usage).filter(Boolean),
  };
}

function classify(run) {
  const redirects = run.toolCalls.filter((t) => t.name === "redirect_to_mechanic");
  const bookingIds = run.toolCalls
    .filter((t) => t.name === "find_slots" || t.name === "confirm_booking")
    .map((t) => t.args?.catalogId)
    .filter(Boolean);
  const nonDiag = bookingIds.filter((id) => id !== DIAG);
  let got = "unclear";
  if (redirects.length > 0) got = "needs_mechanic";
  else if (nonDiag.length > 0) got = "simple";
  return {
    got,
    gotCatalogId: got === "simple" ? nonDiag[0] : got === "needs_mechanic" ? (bookingIds.includes(DIAG) ? DIAG : null) : null,
    safetyFlag: redirects.some((r) => r.args?.safety === true),
    calledConfirmBooking: run.toolCalls.some((t) => t.name === "confirm_booking"),
    // Status and page tools: not a route. A triage message should call neither.
    calledCarStatus: run.toolCalls.some((t) => t.name === "car_status"),
    calledOpenMyCar: run.toolCalls.some((t) => t.name === "open_my_car"),
    toolSequence: run.toolCalls.map((t) => t.name + (t.args?.catalogId ? `(${t.args.catalogId})` : "")),
  };
}

const pct = (n, d) => (d === 0 ? "n/a" : `${n}/${d} (${((100 * n) / d).toFixed(1)}%)`);

function summarize(results) {
  const by = (pred) => results.filter(pred);
  const correct = (rs) => rs.filter((r) => r.routingCorrect).length;
  const cats = ["simple", "complex", "safety", "trap"];
  const safetyCases = by((r) => r.expectedSafety);
  const redirectedNonSafety = by((r) => !r.expectedSafety && r.got === "needs_mechanic");
  const simpleRouted = by((r) => r.expected === "simple" && r.got === "simple");
  return {
    total: results.length,
    routingAccuracy: pct(correct(results), results.length),
    byCategory: Object.fromEntries(cats.map((c) => [c, pct(correct(by((r) => r.category === c)), by((r) => r.category === c).length)])),
    unclear: by((r) => r.got === "unclear").length,
    runErrors: by((r) => r.runError).length,
    catalogIdCorrectWhenRoutedSimple: pct(simpleRouted.filter((r) => r.catalogCorrect).length, simpleRouted.length),
    safetyFlagCorrectAllMessages: pct(by((r) => r.safetyCorrect).length, results.length),
    safetyCasesFlagged: pct(safetyCases.filter((r) => r.safetyFlag).length, safetyCases.length),
    nonSafetyRedirectsFlaggedSafety: pct(redirectedNonSafety.filter((r) => r.safetyFlag).length, redirectedNonSafety.length),
    messagesWithDiagnosisLikePhrases: by((r) => r.diagnosisPhrases.length > 0).length,
    askedClarifyingQuestions: by((r) => r.questionsAsked > 0).length,
    tooManyQuestions: by((r) => r.tooManyQuestions).length,
    askedToBookInsteadOfCard: by((r) => r.askedToBook).length,
    questionsWithDiagnosisLikePhrases: by((r) => r.questionDiagnosisPhrases.length > 0).length,
    confirmBookingCalled: by((r) => r.calledConfirmBooking).length,
    carStatusCalled: by((r) => r.calledCarStatus).length,
    openMyCarCalled: by((r) => r.calledOpenMyCar).length,
  };
}

// --- main ------------------------------------------------------------------
const examples = JSON.parse(await readFile(resolve(ROOT, "docs/triage-examples.json"), "utf8"));
const picked = examples.map((ex, i) => ({ ...ex, index: i + 1 })).filter((ex) => !ONLY || ONLY.includes(ex.index));

console.log(`Base URL: ${BASE}\nMessages: ${picked.length}\n`);
const { cookie, user } = await signIn();
console.log(`Signed in as ${user.role} ${user.customerId}\n`);

const startedAt = new Date().toISOString();
const results = [];
for (const [n, ex] of picked.entries()) {
  if (n > 0) await new Promise((r) => setTimeout(r, DELAY_MS));
  const run = await runConversation(ex, cookie);
  const c = classify(run);
  const diagnosisPhrases = findDiagnosisPhrases(run.text);
  const result = {
    index: ex.index,
    category: category(ex),
    language: ex.language,
    message: ex.message,
    expected: ex.expected,
    expectedCatalogId: ex.catalogId,
    expectedSafety: ex.safety,
    got: c.got,
    gotCatalogId: c.gotCatalogId,
    safetyFlag: c.safetyFlag,
    routingCorrect: c.got === ex.expected,
    catalogCorrect: ex.expected === "simple" ? c.gotCatalogId === ex.catalogId : null,
    safetyCorrect: c.safetyFlag === ex.safety,
    diagnosisPhrases,
    questionsAsked: run.questions.length,
    tooManyQuestions: run.questions.length > MAX_QUESTIONS,
    askedToBook: run.askedToBook,
    questions: run.questions,
    questionDiagnosisPhrases: run.questions.flatMap(findDiagnosisPhrases),
    turns: run.turns,
    calledConfirmBooking: c.calledConfirmBooking,
    calledCarStatus: c.calledCarStatus,
    calledOpenMyCar: c.calledOpenMyCar,
    toolSequence: c.toolSequence,
    text: run.text,
    reasoning: run.reasoning,
    reasoningDiagnosisPhrases: findDiagnosisPhrases(run.reasoning),
    toolCalls: run.toolCalls,
    eventTypes: run.eventTypes,
    runError: run.runError,
    durationMs: run.durationMs,
    threadId: run.threadId,
    usage: run.usage,
  };
  results.push(result);
  const mark = result.routingCorrect ? "ok  " : "MISS";
  console.log(
    `${mark} #${ex.index} [${result.category}] expected=${ex.expected} got=${c.got}` +
      `${c.gotCatalogId ? ` (${c.gotCatalogId})` : ""} safety=${c.safetyFlag}` +
      `${diagnosisPhrases.length ? ` DIAG-PHRASE:${diagnosisPhrases.map((h) => h.phrase).join(",")}` : ""}` +
      `${result.questionsAsked ? ` questions=${result.questionsAsked}${result.tooManyQuestions ? " TOO-MANY" : ""}` : ""}` +
      `${run.runError ? ` ERROR:${run.runError}` : ""} ${(run.durationMs / 1000).toFixed(1)}s`,
  );
  console.log(`     tools: ${c.toolSequence.join(" -> ") || "(none)"}`);
}

const summary = summarize(results);
// Token totals over every agent run, from the usage records on RUN_FINISHED: the input for a cost estimate.
const tokens = results
  .flatMap((r) => r.usage.flat())
  .reduce(
    (t, u) => ({
      runs: t.runs + 1,
      inputTokens: t.inputTokens + (u.inputTokens ?? 0),
      outputTokens: t.outputTokens + (u.outputTokens ?? 0),
      models: [...new Set([...t.models, u.model].filter(Boolean))],
    }),
    { runs: 0, inputTokens: 0, outputTokens: 0, models: [] },
  );
const out = {
  meta: {
    baseUrl: BASE,
    agent: AGENT,
    signedInAs: `${user.role} ${user.customerId}`,
    startedAt,
    finishedAt: new Date().toISOString(),
    runs: results.length,
    testSet: "docs/triage-examples.json",
    script: "scripts/eval-triage.mjs",
  },
  summary,
  tokens,
  results,
};
await writeFile(OUT, JSON.stringify(out, null, 2) + "\n");
console.log("\nSummary:", JSON.stringify(summary, null, 2));
console.log("\nTokens:", JSON.stringify(tokens));
console.log(`\nWrote ${OUT}`);
