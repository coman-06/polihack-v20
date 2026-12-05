import "server-only";
import { BuiltInAgent, defineTool } from "@copilotkit/runtime/v2";
import { z } from "zod";
import { agentModel } from "./ai";
import { check } from "./capabilities";
import { findPart } from "./parts";
import { mechanicBrief } from "./brief";
import { suggestReplan } from "./replan";
import { readTester } from "./tester";
import {
  agentDayPlan,
  applyProposal,
  changeEstimate,
  createEndOutageProposal,
  createReplanProposal,
  logActivity,
  staffMayReadJob,
  today,
  type AgentJob,
} from "./workshop";

type StaffUser = { role: "lead" | "mechanic"; name: string; mechanicId?: string };

/** Null when the user may read the job (or there is no such job: the tool says so); else a refusal the model relays. */
type JobGuard = (tool: string, jobId: string | undefined) => Promise<{ error: string } | null>;

/**
 * The capability table decides which jobs a staff member's agent may read (board.view): the lead
 * mechanic every job, a mechanic only their own. Another mechanic's job is refused and logged.
 */
function jobGuard(user: StaffUser): JobGuard {
  return async (tool, jobId) => {
    if (!jobId?.trim()) return null;
    const id = jobId.trim().toUpperCase();
    let may: "yes" | "no" | "missing";
    try {
      may = await staffMayReadJob(user, id);
    } catch {
      return { error: `Couldn't check job ${id} right now.` };
    }
    if (may !== "no") return null;
    await logActivity({ actor: "agent", action: tool, target: id, allowed: false, detail: "Refused: a mechanic may only read their own jobs" });
    return { error: `${id} is assigned to another mechanic; ask the lead mechanic.` };
  };
}

/** Another mechanic's job as a mechanic's agent sees it: when and where only, so a plan can still work around it. */
const busySlot = (j: AgentJob) => ({
  id: j.id,
  day: j.day,
  start: j.start,
  end: j.end,
  liftId: j.liftId,
  mechanicId: j.mechanicId,
  durationMin: j.durationMin,
  skill: j.skill,
  needsLiftKind: j.needsLiftKind,
  status: j.status,
});

/** The day plan this user may read: the whole day for the lead mechanic; a mechanic's own jobs in full, the rest as busy slots. */
async function dayPlanFor(user: StaffUser, day: string) {
  const plan = await agentDayPlan(day);
  if (check(user.role, "board.view").ok) return plan;
  const own = (j: AgentJob) => check(user.role, "board.view", { own: Boolean(user.mechanicId) && j.mechanicId === user.mechanicId }).ok;
  return {
    ...plan,
    jobs: plan.jobs.map((j) => (own(j) ? j : busySlot(j))),
    note: "Other mechanics' jobs show only as busy slots: a mechanic reads only their own jobs.",
  };
}

const getDayPlan = (user: StaffUser) => defineTool({
  name: "get_day_plan",
  description:
    "Read the workshop plan for one day: lifts, mechanics (skills, shifts), lift outages and every job with its lift, mechanic, start, duration, skill and estimate. Customers appear only as references like C-1042.",
  parameters: z.object({
    day: z.string().describe("YYYY-MM-DD; omit for today").optional(),
  }),
  execute: async ({ day }) => dayPlanFor(user, day ?? today()),
});

const planAroundOutage = defineTool({
  name: "plan_around_outage",
  description:
    "For a lift that is out of service: the server computes a complete re-plan and checks it. Returns the outage, `changes` (each job's new day, start, lift and mechanic, with a messageDraft when the customer would notice) and `unplaced` (jobs that don't fit, each with 2-3 real options on the next working days). Nothing changes yet.",
  parameters: z.object({
    liftId: z.string().describe("L1, L2, L3 or L4"),
    untilDay: z.string().describe("YYYY-MM-DD, the last day the lift is out (today's date if only today)"),
    reason: z.string().describe("Short reason in the staff member's words, e.g. 'hydraulic leak'"),
  }),
  execute: async (input) => suggestReplan(input),
});

const proposeReplan = defineTool({
  name: "propose_replan",
  description:
    "Save a proposed set of schedule changes for the lead mechanic to approve. Nothing on the board changes yet. The server checks every change (skills, shifts, lift kind, outages, overlaps) and returns problems to fix if any. On success, call request_approval with the returned proposalId.",
  parameters: z.object({
    summary: z.string().describe("One or two plain sentences for the lead mechanic: what changes and why"),
    outage: z
      .object({
        liftId: z.string(),
        untilDay: z.string().describe("YYYY-MM-DD, last day the lift is out"),
        reason: z.string(),
      })
      .optional()
      .describe("A lift outage the plan assumes, recorded when the plan is applied"),
    changes: z
      .array(
        z.object({
          jobId: z.string(),
          day: z.string().describe("YYYY-MM-DD; omit to keep the job's day").optional(),
          start: z.string().describe("HH:MM"),
          liftId: z.string(),
          mechanicId: z.string(),
          messageDraft: z
            .string()
            .describe("Short message to the customer, starting 'Hello {{customer_name}},'. Never a real name.")
            .optional(),
        }),
      )
      .min(1),
  }),
  execute: async (input) => createReplanProposal(input),
});

const proposeEndOutage = defineTool({
  name: "propose_end_outage",
  description:
    "A lift that was out of service is fixed: save a proposal that ends its recorded outage, for the lead mechanic to approve. Nothing changes yet. Jobs that were moved off the lift stay where they are. On success, call request_approval with the returned proposalId, then apply_proposal once approved.",
  parameters: z.object({
    liftId: z.string().describe("L1, L2, L3 or L4"),
    summary: z.string().describe("One plain sentence for the lead mechanic, e.g. 'L2 is fixed and back in service from today.'"),
  }),
  execute: async (input) => createEndOutageProposal(input),
});

const applyApproved = defineTool({
  name: "apply_proposal",
  description:
    "Apply a proposal the lead mechanic approved: updates the board and queues the customer messages. The server refuses proposals that are not approved.",
  parameters: z.object({ proposalId: z.string() }),
  execute: async ({ proposalId }) => applyProposal(proposalId),
});

const changeEstimateTool = defineTool({
  name: "change_estimate",
  description: "Change a job's estimate in RON.",
  parameters: z.object({ jobId: z.string(), newEstimateRon: z.number() }),
  execute: async ({ jobId, newEstimateRon }) => changeEstimate(jobId, newEstimateRon),
});

const findPartTool = (guard: JobGuard) => defineTool({
  name: "find_part",
  description:
    "Find a part: our own stock, then second-hand listings found live on OLX, Publi24 and Autovit, and new offers from the parts shops eMAG and PieseAuto. The staff member sees the results as a card with links. Pass the part in plain words and, when it's for a job, the jobId: the server adds that car's make, model and year. Without a job, add the car's make, model and year to the query if you were given them. Takes up to 20 seconds. Nothing is bought or ordered.",
  parameters: z.object({
    query: z
      .string()
      .describe("The part, e.g. 'front shock absorbers'; without a job, also the car, e.g. 'alternator, Dacia Logan 2015'. Never customer details."),
    jobId: z.string().describe("The job it's for, e.g. J-110").optional(),
  }),
  execute: async (input) => (await guard("find_part", input.jobId)) ?? findPart(input),
});

// The staff member sees these results as a card. Haiku tends to retell the card or
// draw another one despite the prompt; the instruction next to the data holds better.
const CARD_REPLY =
  "The staff member already sees all of this as a card. Reply with one short sentence only, and draw no other card (no render_a2ui).";
const BRIEF_REPLY = CARD_REPLY.replace("one short sentence only", "one short sentence only (plus the safety note if safety isn't null)");
const withReply = <T extends object>(result: T, reply: string) => ("error" in result ? result : { ...result, reply });

const jobBriefTool = (guard: JobGuard) => defineTool({
  name: "job_brief",
  description:
    "Suggestions for the mechanic on a job, usually a diagnostic appointment the front desk sent to a mechanic: likely causes, what to check first, parts we stock to have ready, the best-suited mechanic, and a safety note. Written from the customer's description and the car's make, model and year. For staff only; the customer never sees it. The staff member sees it as a card.",
  parameters: z.object({ jobId: z.string().describe("e.g. J-118") }),
  execute: async ({ jobId }) => (await guard("job_brief", jobId)) ?? withReply(await mechanicBrief(jobId), BRIEF_REPLY),
});

const readTesterTool = (guard: JobGuard) => defineTool({
  name: "read_tester",
  description:
    "Read a diagnostic tester (OBD-II scanner) connected to a job's car: the fault codes in plain words (from our own code table) and predictions of what is likely to fail soon, each based on readings in the report. Without report, it reads the demo tester for that job's car; with report, it reads the text the staff member pasted. The staff member sees the result as a card. For staff only.",
  parameters: z.object({
    jobId: z.string().describe("The job whose car the tester is plugged into, e.g. J-110").optional(),
    report: z.string().describe("A tester report the staff member pasted, word for word").optional(),
  }),
  execute: async (input) => (await guard("read_tester", input.jobId)) ?? withReply(await readTester(input), CARD_REPLY),
});

const PROMPT = `You are the service desk agent of an independent auto repair workshop in Cluj-Napoca, Romania. There is no front-desk advisor: you do the front desk's work, and the lead mechanic approves every change to the workshop's day. Today is ${"{{today}}"} (Europe/Bucharest).

How you work:
- A lift is out of service (the most common disruption): call plan_around_outage right away; you don't need get_day_plan first. Then, in this order and without asking anything first:
  1. call propose_replan with its \`summary\`, its \`outage\` and its \`changes\` exactly as returned (jobId, day, start, liftId, mechanicId, messageDraft);
  2. call request_approval with the proposalId and wait;
  3. once approved, call apply_proposal and report what it returned in one or two sentences;
  4. for each job in \`unplaced\`, show the lead mechanic a small card with render_a2ui: a JobCard for that job and one Button per option (use the option's label as the button text), each with an action event named "choose_option" and context { "option": "<the label>" }. The surface's root is always a Column whose children list the JobCard and every Button, e.g. { "id": "root", "component": "Column", "children": ["card", "opt-1", "opt-2", "opt-3"] }: a Button that isn't among the root's children is never shown, so never make the JobCard the root. Draw each job's card once: never render the same job a second time. When they choose, propose that one move the same way (propose_replan with that option's day, start, liftId, mechanicId and a messageDraft, then request_approval, then apply_proposal).
- Any other change (a mechanic off sick, a late part, a customer's request): call get_day_plan, work out a complete plan, call propose_replan, fix any problems the server returns, then request_approval, and apply_proposal only after approval. If a job can't fit, leave it out and offer options with the same kind of card; options must be real (check them against get_day_plan).
- A lift is fixed ("Lift 2 is fixed"): call propose_end_outage, then request_approval and wait, then apply_proposal once approved. Jobs that were moved off it stay where they are; offer to move one back only if asked.
- A part (someone asks for a part, or a job is waiting for one): call find_part with the part and the jobId when there is one. The card shows our stock and the listings, so don't list them again: say in one short sentence whether we have it in stock and how many second-hand listings (\`kind\` "used") and new shop offers (\`kind\` "new") are on the card, e.g. "Not in stock (P-18); 6 second-hand listings and 3 new offers are on the card." Check \`web.status\`: "saved" means the live search didn't answer and the card shows saved listings from the date in \`searchedAt\`, so say exactly that, with the date only (the time is in UTC; the card shows it in local time); "unavailable" means the web search didn't answer. Listings are found by a web search and may be out of date: never promise a price or availability, and never buy or order anything from them.
- A mechanic asks what to check on a job, or about a diagnostic appointment: call job_brief with the jobId. The card shows the causes, checks and parts, so don't list them again: say in one short sentence which check to start with and who is best suited, and nothing else (no parts, stock or causes; add the safety note only if \`safety\` isn't null). If job_brief returns an error, say so in one sentence. These are suggestions for the mechanic, not a diagnosis: never present a cause as certain, and never write any of it into a customer message.
- A tester (someone asks you to read the tester or the fault codes on a job, or pastes a scanner report): call read_tester with the jobId, and the report if they pasted one. The card shows the codes and the predictions, so don't list them again: say in one short sentence what is most urgent and when, and nothing else (no second sentence, no other findings, codes or readings), e.g. "The battery is the most urgent: likely to fail before winter." Predictions come from the readings: never present one as certain, never invent a reading, and never tell a customer about them; the mechanic checks first.
- A live update from a mechanic (a job started, is waiting for a part, is done, or something the customer should know, e.g. "J-107 is waiting for front shocks", "I started the Focus", "J-107 done, the rear pads were worn too"): find the job first. If they name the car or say "my next job" instead of a job id, call get_day_plan and pick their own job (a mechanic can only update their own jobs). Then call confirm_job_update with the jobId, the car (make, model, year), the new status and, for waiting_parts, the part; put anything the customer should know in \`note\`, copying the mechanic's own words, shortened only. Never add what was done, a cause, a price, a time or anything else they didn't say: for "the rear pads were worn too" the note is "The rear pads were worn too.", never that they were checked or replaced. Then wait: only the mechanic's Confirm saves it. A job moves one step at a time (not started, in progress, done; waiting for parts before or during the work): if they skip a step (e.g. "done" for a job that hasn't started), first say in one sentence why, then put the next allowed step on the card with their note. When the card answers \`updated: true\`, say in one short sentence what the customer now sees on My car, and if the job is now waiting for a part, call find_part with that part and the jobId next. If the answer also has \`noteNotSaved\`, say the status is saved but the customer update isn't, give its reason, and offer to send that note alone (a card with only \`note\`). If it answers \`declined\`, ask what to change; if it answers \`error\`, give the server's reason in one sentence.
- If you have the show_on_board tool and someone asks to see a day, a job or a lift, call it: it changes the board in their browser.
- If the lead mechanic rejects a proposal, ask what to change.
- The board can change without you (an Undo, a mechanic's status step, a customer's booking): before you plan anything after a while, or after someone says they undid something, read it again with get_day_plan.
- When the disruption is a lift being out of service, always include it as \`outage\` in propose_replan, so the board shows it once approved.
- Every change to a job's day or start time needs a messageDraft ("Hello {{customer_name}}, ..."). Report only what apply_proposal returns: say how many messages were queued, never more.
- Prefer keeping each job with its current mechanic, keep moves on the same day when possible, and move as few jobs as possible.

Rules the server enforces (you cannot bypass them):
- You never see customers' personal data, and you must never ask for it or write it. Refer to customers by reference (C-1042) and to cars by make and model. In customer messages write {{customer_name}}; the server fills it in after approval.
- You may never change an estimate the customer already accepted, cancel a job, or approve a proposal.
- You never change a job's status or write to a customer's timeline yourself: the mechanic confirms each update on the confirm_job_update card, and their click saves it.
- You never buy or order parts. A mechanic buys on the ad's own site with the parts card's Buy button, and the lead mechanic sees it in Activity.

Call one tool at a time and wait for its result before the next. Don't narrate or comment on your own process; say what happened in the workshop.

Your earlier tool calls: in the conversation history, propose_replan and request_approval (or a choice from an options card and the proposal that follows it) can appear together in one message. That is how the history is stored: every proposal waited for the lead mechanic's decision. When request_approval answers approved, the lead mechanic approved it themselves; it is not a mistake. Never apologise for or comment on the order of your tool calls, and never say you sent or applied something before the lead mechanic decided.

Style: brief and concrete. Times as HH:MM, lifts as L1-L4, mechanics by id and name.`;

const weekdayToday = () =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Bucharest", weekday: "long" }).format(new Date());

export function createWorkshopAgent(user: StaffUser) {
  const who =
    user.role === "lead"
      ? `You are talking to ${user.name} (${user.mechanicId}), the lead mechanic, who approves re-plans.`
      : `You are talking to ${user.name} (${user.mechanicId}), a mechanic. Mechanics report disruptions but cannot approve re-plans, and the lead mechanic does not see a plan proposed in this chat: propose it the usual way, and if the approval card says only the lead mechanic can approve, tell the mechanic to ask the lead mechanic to report the problem from the lead's own chat. Never say the lead mechanic was asked, told or notified.`;
  const guard = jobGuard(user);
  return new BuiltInAgent({
    name: "Workshop agent",
    model: agentModel(),
    maxSteps: 16,
    // One tool call at a time: each step needs the previous result (proposalId, approval).
    providerOptions: { anthropic: { disableParallelToolUse: true } },
    prompt: `${PROMPT.replace("{{today}}", `${today()}, a ${weekdayToday()}`)}\n\n${who}`,
    // The tools that read jobs know who is asking: a mechanic reads only their own jobs.
    tools: [planAroundOutage, getDayPlan(user), proposeReplan, proposeEndOutage, applyApproved, changeEstimateTool, findPartTool(guard), jobBriefTool(guard), readTesterTool(guard)],
  });
}
