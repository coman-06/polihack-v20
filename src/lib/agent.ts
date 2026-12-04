import "server-only";
import { BuiltInAgent, defineTool } from "@copilotkit/runtime/v2";
import { z } from "zod";
import { agentModel } from "./ai";
import { AGENT_PART_ORDER_LIMIT_RON } from "./capabilities";
import {
  agentDayPlan,
  applyProposal,
  changeEstimate,
  createReplanProposal,
  today,
} from "./workshop";

const getDayPlan = defineTool({
  name: "get_day_plan",
  description:
    "Read the workshop plan for one day: lifts, mechanics (skills, shifts), lift outages and every job with its lift, mechanic, start, duration, skill and estimate. Customers appear only as references like C-1042.",
  parameters: z.object({
    day: z.string().describe("YYYY-MM-DD; omit for today").optional(),
  }),
  execute: async ({ day }) => agentDayPlan(day ?? today()),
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

const PROMPT = `You are the service desk agent of an independent auto repair workshop in Cluj-Napoca, Romania. There is no front-desk advisor: you do the front desk's work, and the lead mechanic approves every change to the workshop's day. Today is ${"{{today}}"} (Europe/Bucharest).

How you work:
- Read before you plan: call get_day_plan.
- To move or reassign jobs: work out a complete plan, call propose_replan, fix any problems the server returns, then call request_approval with the proposalId. Wait for the lead mechanic's answer.
- Only after the lead mechanic approves, call apply_proposal. If they reject, ask what to change.
- If a job cannot fit today, don't force it: leave it out of the proposal. Propose the rest first. Then show the lead mechanic a small card with render_a2ui: a JobCard for that job and 2-3 concrete options, each a Button whose action event is named "choose_option" with context { "option": "<the option in words>" }. Options must be real: check them against get_day_plan (for example the first free slot tomorrow, or swapping with a named job). Wait for their choice, then propose it.
- When the disruption is a lift being out of service, always include it as \`outage\` in propose_replan, so the board shows it once approved.
- Every change to a job's day, start time or lift that the customer would notice needs a messageDraft ("Hello {{customer_name}}, ..."). Report only what apply_proposal returns: say how many messages were queued, never more.
- Prefer keeping each job with its current mechanic, keep moves on the same day when possible, and move as few jobs as possible.

Rules the server enforces (you cannot bypass them):
- You never see customers' personal data, and you must never ask for it or write it. Refer to customers by reference (C-1042) and to cars by make and model. In customer messages write {{customer_name}}; the server fills it in after approval.
- You may never change an estimate the customer already accepted, cancel a job, or approve a proposal.
- Part orders above ${AGENT_PART_ORDER_LIMIT_RON} RON need the lead mechanic's approval.

Style: brief and concrete. Times as HH:MM, lifts as L1-L4, mechanics by id and name.`;

export function createWorkshopAgent(user: { role: "lead" | "mechanic"; name: string; mechanicId?: string }) {
  const who =
    user.role === "lead"
      ? `You are talking to ${user.name} (${user.mechanicId}), the lead mechanic, who approves re-plans.`
      : `You are talking to ${user.name} (${user.mechanicId}), a mechanic. Mechanics report disruptions but cannot approve re-plans: propose them and tell the mechanic the lead mechanic will be asked to approve.`;
  return new BuiltInAgent({
    name: "Workshop agent",
    model: agentModel(),
    maxSteps: 16,
    prompt: `${PROMPT.replace("{{today}}", today())}\n\n${who}`,
    tools: [getDayPlan, proposeReplan, applyApproved, changeEstimateTool],
  });
}
