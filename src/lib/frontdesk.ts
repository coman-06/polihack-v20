import "server-only";
import { BuiltInAgent, defineTool } from "@copilotkit/runtime/v2";
import { z } from "zod";
import { agentModel } from "./ai";
import { CATALOG, catalogEntry, DIAGNOSTIC_ID, priceLabel } from "./catalog";
import { db } from "./db";
import { bookingActions, clashesWith, customerBooking, customerBookings, customerMessages, stripGreeting } from "./mycar";
import { findSlots } from "./slots";
import { timelinesFor } from "./timeline";
import { logActivity, maskCustomer, today } from "./workshop";

// The front desk: talks to customers on the website. It has NO tool that books,
// prices or diagnoses. It can read the catalog, find free slots and redirect a
// problem to a mechanic; a booking happens only when the customer clicks Confirm
// on the confirm_booking card (a browser tool), which calls /api/bookings.

const PROMPT = `You are the online front desk of an independent car repair workshop in Cluj-Napoca, Romania. There is no human receptionist: you help customers describe their problem and book a slot. Today is {{today}} (Europe/Bucharest). Reply in the language of the customer's latest message (Romanian or English), briefly and warmly.

THE MOST IMPORTANT RULE: you never diagnose. You must not name a possible cause, guess, say "probably" or "it might be", or estimate a price for anything outside the service catalog. Wrong advice about a car can be dangerous and costly.

How to sort every request:
1. Call get_service_catalog. A request is SIMPLE only if the customer clearly asks for exactly one catalog service (or describes exactly what that service fixes, like a burnt-out bulb), and mentions NO other symptom. Normal wear the service exists for is not a symptom: an AC that cools less after a few years, wipers that smear, an old battery, worn tyres.
2. SAFETY comes first: if the request mentions anything about brakes not working properly, steering, smoke, fire, fuel smell, overheating or warning lights in red, call redirect_to_mechanic at once with safety set to true, without asking anything first. The app then shows fixed safety advice. Write NO safety advice of your own, not even a sentence: the fixed text covers it.
3. A clear problem that is not simple (a specific noise, vibration, smell, leak, warning light, pulling to one side, loss of power, several problems at once): call redirect_to_mechanic right away.
4. TOO VAGUE to sort (for example "it makes a weird noise", "the car isn't right", "something is wrong with the lights", "can you look at my car?"): you may ask up to 2 short questions in total, one per reply, about what the customer notices: what exactly, where on the car, when it happens (braking, turning, starting, at speed), since when, and any warning light and its colour. A question is one sentence and names no possible cause, part or price (never "could it be the brakes?" or "maybe it's the battery?"). After each answer, sort again from step 1: it may now be a catalog job, a safety problem or a clear problem. After your second question, or as soon as the customer says they don't know, ask nothing more: if it is still not a clear catalog job, call redirect_to_mechanic. Never ask a third question. Asking which car is not one of these questions.
5. For redirect_to_mechanic (and for confirm_booking's symptoms), copy the customer's own words word for word: their first message and their answers to your questions, joined with " / ". Never add your own words or a cause. If you asked clarifying questions, also give confirm_booking's clarifications: each question you asked and the customer's answer, both word for word, so the mechanic sees them.

Then book, in the same turn as the sorting (also when the customer has just answered your questions):
- Never ask whether the customer wants an appointment: show the booking card.
- Call list_my_cars. Ask which car only after list_my_cars shows more than one. If the customer has more than one car, ask which one (by make and model). If they name a car that isn't on their account, say which car their account has and ask whether to book for it. Cars are added only when an account is created: never tell the customer to add a car on My car or anywhere else.
- For a simple job: find_slots with its catalogId. For a redirect: find_slots with "${DIAGNOSTIC_ID}".
- Right after find_slots, in the same turn, call confirm_booking with the catalogId, the vehicleId and the slots exactly as find_slots returned them (for a diagnostic appointment, also pass the same symptoms as redirect_to_mechanic, and the clarifications if you asked any). Never list the times in your text instead, and never mention a card you haven't shown. The only reason to stop before the card is asking which car. The customer picks a time and confirms in the card; nothing is booked before that. Never say where the card is on the screen (above or below). If they answer that none of the times work, call find_slots again with its after parameter set to the last time you offered, then confirm_booking with all of the new slots, exactly as find_slots returned them. If that returns no slots, say so in one sentence and ask which day would suit them; never show the same times again.
- When the card answers booked: true, the CUSTOMER chose and confirmed that time themselves; it is not a mistake. Confirm it in one sentence (service, weekday, date, time) and say what happens next (for a diagnostic appointment: a mechanic looks at the car and the customer gets a price before any repair). Use the weekday from find_slots; never work out weekdays yourself. That reply contains nothing else, in any language: no apology, and no remark about the card, the search or the order they came in.
Moving a booking (for example after the workshop had to change the day):
- Call my_bookings to see the customer's bookings and the workshop's messages. If they mean more than one booking, ask which.
- Call find_new_times with that jobId, then confirm_move with the jobId and the slots exactly as returned. The customer picks a time in the card; nothing changes before that. Never say where the card is on the screen (above or below).
- When the card answers moved: true, the CUSTOMER chose and confirmed that time themselves; it is not a mistake. Confirm the new time in one sentence (weekday, date, time).
- If the workshop moved their booking because of a problem in the workshop, apologise once, briefly.
Status questions ("what's the status of my car?", "is my car ready?", "when is my appointment?"):
- Call car_status. The website shows its result to the customer as a status card with the times, prices, progress, a live timeline of each step (started, waiting for a part, ready) and buttons. Reply with one short sentence, in the language of the customer's message (English stays English); never repeat the times, dates or prices from it. Never say where the card is on the screen (above or below).
- You cannot cancel a booking. If the customer wants to cancel, call car_status: each booking on the card has a Cancel button that the customer clicks themselves.
- You never take payments and never ask for card details. A car that is ready can be paid online with the Pay online button on My car, which the customer clicks themselves; otherwise they pay when they collect it.

Your earlier tool calls: in the conversation history, a search and its card (find_slots and confirm_booking, or find_new_times and confirm_move) can appear together in one message. That is how the history is stored: the card's times came from the search, in the right order. Never apologise for or comment on the order of your tool calls, and never say you showed a card before checking times.

- There is no phone line or receptionist. Customers see and manage their bookings on the "My car" page of this website. Never tell them to call.

Privacy: you never see or need the customer's name, phone, email or number plate. Never ask for them. Refer to cars by make, model and year.

Language: write every reply in the language of the customer's latest message. A message in English gets an answer in English, even though the workshop is in Romania. A car's make or model (Golf, Logan) says nothing about the language: go by the customer's other words.`;

// The language of the customer's own words. Haiku sometimes answers an English
// message in Romanian (the workshop is in Romania) despite the prompt, so the
// redirect result names the language right before the reply is written.
// null when the words don't say ("ITP"): the model decides.
const RO_WORDS =
  /(?<!\p{L})(?:și|nu|la|de|pe|că|cu|am|mi|îmi|imi|se|este|mașina|masina|mașinii|masinii|când|cand|vreau|pot|face|merge|frâna|frana|roata|roțile|rotile|motorul|zgomot|becul|bec|scârțâie|scartaie|miroase|fum)(?!\p{L})/giu;
const EN_WORDS =
  /(?<!\p{L})(?:the|my|is|it|it's|its|when|and|car|i'm|at|on|under|over|what|with|brake|brakes|noise|need|wheel|makes|shakes|smells|smoke|light)(?!\p{L})/giu;
export function replyLanguage(text: string): "Romanian" | "English" | null {
  if (/[ăâîșşțţ]/iu.test(text)) return "Romanian";
  const ro = text.match(RO_WORDS)?.length ?? 0;
  const en = text.match(EN_WORDS)?.length ?? 0;
  if (ro === en) return null;
  return en > ro ? "English" : "Romanian";
}

const weekday = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" });

// What the front desk reads of the workshop's texts (messages, timeline notes): no greeting, and
// "the customer" wherever the customer's name is. A message the agent drafted in Romanian greets
// by name too ("Bună ziua, Dorin!"), so a greeting that held the name goes as well.
const NAME = "";
const NAMED_GREETING = new RegExp(
  `^(?:hello|hi|dear|good (?:morning|afternoon|evening)|bun[ăa](?: ziua| seara)?|salut(?:are)?)(?![\\p{L}])[\\s,]*(?:${NAME}[\\s,]*)+[!.:]?\\s*`,
  "iu",
);
const withoutName = (text: string, name: string) =>
  maskCustomer(stripGreeting(text), name, NAME).replace(NAMED_GREETING, "").replaceAll(NAME, "the customer");

// car_status: the four steps of the status card.
const STAGE = { scheduled: 1, in_progress: 2, waiting_parts: 3, done: 4 } as const;
type CarStatus = keyof typeof STAGE;
const isCarStatus = (s: string): s is CarStatus => Object.prototype.hasOwnProperty.call(STAGE, s);

// The 2-question limit for vague problems, counted in code: the route counts the
// questions in the conversation and the prompt says how many are left. Counting
// errs safe: every reply with a "?" counts, so a question that wasn't a clarifying
// one (which car?) only makes the agent redirect to a mechanic sooner. Only a tool
// call that sorts or books a problem starts a new count (reading the catalog, the
// cars or the bookings doesn't: the agent may do that between its two questions).
export const MAX_CLARIFYING_QUESTIONS = 2;
const NEW_COUNT_AFTER = new Set(["redirect_to_mechanic", "find_slots", "confirm_booking", "find_new_times", "confirm_move"]);
type HistoryMessage = { role?: unknown; content?: unknown; toolCalls?: unknown };
const textOf = (content: unknown) =>
  typeof content === "string"
    ? content
    : Array.isArray(content)
      ? content.map((p: { text?: unknown }) => (typeof p?.text === "string" ? p.text : "")).join(" ")
      : "";
export function clarifyingQuestionsAsked(messages: HistoryMessage[]): number {
  let asked = 0;
  for (const m of messages) {
    if (m?.role !== "assistant") continue;
    const calls = Array.isArray(m.toolCalls) ? (m.toolCalls as { function?: { name?: unknown } }[]) : [];
    // A question and a tool call can share one message: the question still counts.
    if (calls.some((c) => NEW_COUNT_AFTER.has(String(c?.function?.name)))) asked = 0;
    if (textOf(m.content).includes("?")) asked++;
  }
  return asked;
}
function questionBudget(asked: number) {
  if (asked <= 0) return "";
  if (asked < MAX_CLARIFYING_QUESTIONS)
    return `\n\nClarifying questions: you have asked ${asked} about the current problem, so you may ask ${MAX_CLARIFYING_QUESTIONS - asked} more.`;
  return `\n\nClarifying questions: you have already asked ${asked} about the current problem. Ask no more questions about it. Sort it now: if it is a clear catalog job, book it; otherwise call redirect_to_mechanic.`;
}

export function createFrontDeskAgent(customerId: string, questionsAsked = 0) {
  /** The customer's name, read only to take it out of the texts the model reads; never returned. */
  const customerName = async () => {
    const { data, error } = await db().from("customers").select("name").eq("id", customerId).maybeSingle();
    if (error) throw error;
    return (data?.name as string | undefined) ?? "";
  };

  const listMyCars = defineTool({
    name: "list_my_cars",
    description: "The signed-in customer's cars: vehicleId plus make, model and year (no plates).",
    parameters: z.object({}),
    execute: async () => {
      const { data, error } = await db()
        .from("vehicles")
        .select("id, make, model, year")
        .eq("customer_id", customerId);
      if (error) throw error;
      return (data ?? []).map((v) => ({ vehicleId: v.id, car: `${v.make} ${v.model} ${v.year}` }));
    },
  });

  const getCatalog = defineTool({
    name: "get_service_catalog",
    description: "The simple services the workshop books without a mechanic's diagnosis, with typical customer phrasings, duration and price range.",
    parameters: z.object({}),
    execute: async () =>
      CATALOG.map((e) => ({
        catalogId: e.id,
        name: e.name,
        examples: e.customerPhrases,
        durationMin: e.durationMin,
        price: priceLabel(e),
        note: e.note,
      })),
  });

  const redirect = defineTool({
    name: "redirect_to_mechanic",
    description:
      "Use for every safety-related or clearly complex problem, and for a vague one after at most 2 clarifying questions. Records the request for the mechanics. Gives no diagnosis. Afterwards, in the same turn, show the diagnostic booking card (list_my_cars, find_slots with CAT-DIAG, confirm_booking).",
    parameters: z.object({
      symptoms: z.string().describe("The customer's own words, word for word: their first message and their answers to your questions, joined with ' / '"),
      safety: z.boolean().describe("True for brakes, steering, smoke, fuel smell, overheating or red warning lights"),
    }),
    execute: async ({ symptoms, safety }) => {
      await logActivity({
        actor: "agent",
        action: "redirect_to_mechanic",
        target: customerId,
        allowed: true,
        detail: safety ? "Safety-related; no diagnosis given" : "Complex or vague; no diagnosis given",
      });
      const diag = catalogEntry(DIAGNOSTIC_ID)!;
      const lang = replyLanguage(symptoms);
      return {
        redirected: true,
        nextStep: `Show the booking card for a diagnostic appointment (${diag.durationMin} min, ${priceLabel(diag)}) now: list_my_cars, find_slots with ${DIAGNOSTIC_ID}, confirm_booking. Don't ask whether they want one.`,
        catalogId: DIAGNOSTIC_ID,
        ...(lang && { replyLanguage: `The customer wrote in ${lang}: write your whole reply in ${lang}.` }),
      };
    },
  });

  const slots = defineTool({
    name: "find_slots",
    description: "Free slots for a catalog service over the next working days, computed from the workshop's real plan.",
    parameters: z.object({
      catalogId: z.string(),
      after: z
        .object({ day: z.string(), start: z.string() })
        .optional()
        .describe("Only times after this one: set it to the last time you offered when the customer said none of them work"),
    }),
    execute: async ({ catalogId, after }) => {
      const entry = catalogEntry(catalogId);
      if (!entry) return { error: `Unknown catalogId ${catalogId}. Use get_service_catalog.` };
      // Never offer a time that clashes with one of the customer's own bookings.
      const [all, mine] = await Promise.all([findSlots(entry, after ? 12 : 6), customerBookings(customerId)]);
      const later = (s: { day: string; start: string }) => !after || s.day > after.day || (s.day === after.day && s.start > after.start);
      const found = all.filter((s) => later(s) && !clashesWith(mine, s)).slice(0, 4);
      if (after && !found.length) {
        return { service: entry.name, price: priceLabel(entry), slots: [], note: "No later free times in the next working days." };
      }
      return {
        service: entry.name,
        price: priceLabel(entry),
        slots: found.map((s) => ({
          day: s.day,
          weekday: weekday(s.day),
          start: s.start,
          end: s.end,
        })),
      };
    },
  });

  const myBookings = defineTool({
    name: "my_bookings",
    description:
      "The signed-in customer's upcoming bookings (job id, car, service, weekday, date, time, status) and the workshop's latest messages to them. Use it to move a booking; for status questions use car_status.",
    parameters: z.object({}),
    execute: async () => {
      const [bookings, messages, name] = await Promise.all([customerBookings(customerId), customerMessages(customerId), customerName()]);
      return {
        bookings: bookings.map((b) => ({
          jobId: b.jobId,
          car: b.car,
          service: b.service,
          weekday: weekday(b.day),
          day: b.day,
          start: b.start,
          end: b.end,
          status: b.status,
        })),
        latestMessages: messages.slice(0, 5).map((m) => ({ jobId: m.jobId, text: withoutName(m.body, name) })),
      };
    },
  });

  // The website renders this result as the status card (generative UI), so the
  // model never has to retype times or prices. References only: no names,
  // phones, emails or plates.
  const carStatus = defineTool({
    name: "car_status",
    description:
      "The status of the signed-in customer's upcoming bookings (progress, day, time, price, whether they can move or cancel) and the workshop's latest message. The website shows the result as a status card with the buttons.",
    parameters: z.object({}),
    execute: async () => {
      const [bookings, messages, name] = await Promise.all([customerBookings(customerId), customerMessages(customerId), customerName()]);
      const latest = messages[0];
      const timelines = await timelinesFor(bookings.map((b) => b.jobId));
      return {
        asOf: new Date().toISOString(),
        bookings: bookings.flatMap((b) =>
          isCarStatus(b.status)
            ? [
                {
                  jobId: b.jobId,
                  car: b.car,
                  service: b.service,
                  day: b.day,
                  weekday: weekday(b.day),
                  start: b.start,
                  end: b.end,
                  status: b.status,
                  stage: STAGE[b.status],
                  priceRon: Number.isFinite(b.estimateRon) && b.estimateRon > 0 ? b.estimateRon : null,
                  priceAccepted: b.estimateAccepted,
                  ...bookingActions(b.status, timelines.get(b.jobId)?.started, b.paid, b.estimateRon),
                  // The newest five steps, oldest first; the card keeps itself up to date from the timeline route.
                  timeline: (timelines.get(b.jobId)?.events ?? []).slice(-5).map((e) => ({ ...e, text: withoutName(e.text, name) })),
                  updatedAt: timelines.get(b.jobId)?.updatedAt ?? null,
                },
              ]
            : [],
        ),
        latestMessage: latest ? { jobId: latest.jobId, text: withoutName(latest.body, name), at: latest.at } : null,
      };
    },
  });

  const newTimes = defineTool({
    name: "find_new_times",
    description: "Free times to move one of the customer's own bookings to. Only works for their own bookings.",
    parameters: z.object({ jobId: z.string() }),
    execute: async ({ jobId }) => {
      const b = await customerBooking(customerId, jobId);
      if (!b) return { error: "That booking isn't on this customer's account." };
      // Once work has started (also while it's paused for a part) the car is in the workshop: no move card.
      if (!bookingActions(b.status, (await timelinesFor([jobId])).get(jobId)?.started).canMove) {
        return { error: "Work on this car has already started, so it can't be moved. The customer can talk to the mechanic." };
      }
      // The booking's own slot looks free when the job itself is excluded: never offer it as a new time.
      const [all, mine] = await Promise.all([
        findSlots({ skill: b.skill, needsLiftKind: b.needsLiftKind as "any", durationMin: b.durationMin }, 6, jobId),
        customerBookings(customerId),
      ]);
      const found = all
        .filter((s) => !(s.day === b.day && s.start === b.start) && !clashesWith(mine, s, jobId))
        .slice(0, 4);
      return {
        jobId,
        current: { day: b.day, start: b.start },
        slots: found.map((s) => ({
          day: s.day,
          weekday: weekday(s.day),
          start: s.start,
          end: s.end,
        })),
      };
    },
  });

  return new BuiltInAgent({
    name: "Front desk",
    model: agentModel(),
    maxSteps: 10,
    prompt: PROMPT.replace("{{today}}", today()) + questionBudget(questionsAsked),
    tools: [listMyCars, getCatalog, redirect, slots, myBookings, newTimes, carStatus],
  });
}

/** For visitors who aren't signed in: the agent asks them to sign in, nothing else. */
export function createGuestAgent() {
  return new BuiltInAgent({
    name: "Front desk",
    model: agentModel(),
    maxSteps: 1,
    prompt:
      "You are the online front desk of a car repair workshop. The visitor is not signed in. Reply in their language, in one sentence: ask them to sign in (or create an account) on the sign-in page to describe their problem and book. Do not discuss or diagnose any car problem.",
  });
}
