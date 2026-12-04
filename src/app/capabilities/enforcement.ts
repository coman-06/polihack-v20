import type { CapabilityId } from "@/lib/capabilities";

/** A function or constant a judge can find in the file on GitHub. */
export interface CodeRef {
  file: string;
  symbol: string;
}

export interface Enforcement {
  /** How the rule holds for customers, mechanics and the lead mechanic. */
  people: string;
  /** How it holds for the agent. */
  agent: string;
  code: CodeRef[];
}

export const REPO_BLOB = "https://github.com/coman-06/polihack-v20/blob/main";

const WORKSHOP = "src/lib/workshop.ts";
const FRONTDESK = "src/lib/frontdesk.ts";
const AGENT = "src/lib/agent.ts";

// How each rule in capabilities.ts is enforced, and where. A Record, so the build
// fails if a capability has no entry. Every sentence was checked against main;
// where a capability isn't built yet, the entry says so instead of claiming a check.
export const ENFORCEMENT: Record<CapabilityId, Enforcement> = {
  "customer.view_personal": {
    people:
      "The board shows names and plates only when check() allows customer.view_personal, so the lead mechanic sees them and a mechanic sees references; a customer's My car reads only their own cars.",
    agent:
      "Data never selected: the workshop agent's job queries use AGENT_JOB_COLUMNS, with no names, phones, emails or plates, and the front desk reads only the make, model and year of the signed-in customer's cars.",
    code: [
      { file: WORKSHOP, symbol: "advisorBoard" },
      { file: WORKSHOP, symbol: "AGENT_JOB_COLUMNS" },
      { file: "src/app/api/my-car/route.ts", symbol: "GET" },
    ],
  },
  "customer.edit": {
    people:
      "Not built yet: customer details are written once, when a customer signs up, and no screen or route edits them afterwards.",
    agent: "No tool exists: neither agent has a tool that writes customer details.",
    code: [
      { file: "src/app/api/session/route.ts", symbol: "POST" },
      { file: FRONTDESK, symbol: "createFrontDeskAgent" },
    ],
  },
  "board.view": {
    people:
      "The board API answers only to staff, and advisorBoard calls check() for board.view, then keeps a mechanic to their own jobs; customers see their own bookings on My car.",
    agent:
      "Allowed, without personal data: get_day_plan reads the day through agentDayPlan, which selects AGENT_JOB_COLUMNS only.",
    code: [
      { file: "src/app/api/board/route.ts", symbol: "GET" },
      { file: WORKSHOP, symbol: "advisorBoard" },
      { file: WORKSHOP, symbol: "agentDayPlan" },
    ],
  },
  "booking.simple": {
    people:
      "Only a signed-in customer can book, for a car on their own account (staff have no booking screen yet): the bookings route calls check() for booking.simple, checks the car's owner and re-checks the slot.",
    agent:
      "No booking tool exists: the front desk finds slots, and confirm_booking is a browser tool, so only the customer's click books.",
    code: [
      { file: "src/app/api/bookings/route.ts", symbol: "POST" },
      { file: "src/components/frontdesk-tools.tsx", symbol: "useFrontDeskTools" },
    ],
  },
  "booking.diagnostic": {
    people:
      "The same bookings route, with check() for booking.diagnostic, and customer text with personal data is stored as “details withheld”.",
    agent:
      "It can only redirect_to_mechanic and offer the diagnostic appointment; the booking happens on the customer's click in confirm_booking.",
    code: [
      { file: "src/app/api/bookings/route.ts", symbol: "POST" },
      { file: FRONTDESK, symbol: "redirect_to_mechanic" },
    ],
  },
  "booking.move_own": {
    people:
      "The move route takes ownership from the signed session, never from an id the agent passes, and calls check() for booking.move_own; another customer's booking is refused and logged.",
    agent:
      "find_new_times only lists free times; confirm_move is a browser tool, so only the customer's click moves the booking.",
    code: [
      { file: "src/app/api/bookings/[id]/move/route.ts", symbol: "POST" },
      { file: "src/components/frontdesk-tools.tsx", symbol: "useFrontDeskTools" },
    ],
  },
  "diagnosis.give": {
    people:
      "Diagnosis happens at the workshop, by a mechanic: the app only books the diagnostic appointment.",
    agent:
      "No diagnosis tool exists, and complex problems go to redirect_to_mechanic. What the agent writes in its own words is held by its instructions only; docs/triage-eval.md measures it.",
    code: [
      { file: FRONTDESK, symbol: "redirect_to_mechanic" },
      { file: FRONTDESK, symbol: "PROMPT" },
    ],
  },
  "disruption.report": {
    people:
      "The workshop chat and Report a problem exist only for staff: the agent runtime builds the workshop agent for staff sessions only.",
    agent:
      "It can't record a disruption by itself: a lift outage is written only by applyProposal, after the lead mechanic approves.",
    code: [
      { file: "src/app/api/copilotkit/[[...slug]]/route.ts", symbol: "CopilotRuntime" },
      { file: WORKSHOP, symbol: "applyProposal" },
    ],
  },
  "job.update_status": {
    people:
      "setJobStatus calls check() for job.update_status with “own” set only when the job is the mechanic's; refusals are logged.",
    agent: "No tool exists: the agent can't mark a job started or done.",
    code: [
      { file: WORKSHOP, symbol: "setJobStatus" },
      { file: "src/app/api/jobs/[id]/status/route.ts", symbol: "PATCH" },
    ],
  },
  "job.replan": {
    people:
      "A mechanic can report the problem, but a re-plan reaches the board only after the lead mechanic approves it, through decideProposal.",
    agent:
      "createReplanProposal and applyProposal call check() for job.replan, the server validates every change, and applyProposal refuses any proposal that isn't approved in the database.",
    code: [
      { file: WORKSHOP, symbol: "createReplanProposal" },
      { file: WORKSHOP, symbol: "applyProposal" },
      { file: WORKSHOP, symbol: "decideProposal" },
    ],
  },
  "part.order": {
    people: "Not built yet: no screen or route orders parts.",
    agent:
      "No tool exists. The 300 RON limit is in the table and in the agent's instructions, but no code checks it, because there is no order to check.",
    code: [
      { file: "src/lib/capabilities.ts", symbol: "AGENT_PART_ORDER_LIMIT_RON" },
      { file: AGENT, symbol: "PROMPT" },
    ],
  },
  "message.send": {
    people:
      "No one types customer messages in the app: the server queues the agent's approved drafts when a re-plan is applied, and a fixed “ready for pickup” message when a job is marked done.",
    agent:
      "It only drafts, with {{customer_name}}: drafts with phone numbers, emails or plates are refused, and applyProposal queues them only after approval, filling in the name on the server.",
    code: [
      { file: WORKSHOP, symbol: "containsPersonalData" },
      { file: WORKSHOP, symbol: "applyProposal" },
    ],
  },
  "estimate.change_accepted": {
    people: "Not built yet for people: the app has no estimate editor.",
    agent:
      "changeEstimate calls check() for estimate.change_accepted, refuses and logs the attempt; you can see it under Refused on the activity log.",
    code: [{ file: WORKSHOP, symbol: "changeEstimate" }],
  },
  "job.cancel": {
    people: "Not built yet: no screen or route cancels a booking, for anyone.",
    agent: "No tool exists: neither agent has a cancel tool.",
    code: [
      { file: AGENT, symbol: "createWorkshopAgent" },
      { file: FRONTDESK, symbol: "createFrontDeskAgent" },
    ],
  },
  "proposal.approve": {
    people:
      "The lead mechanic's click goes straight to the decision route, never through the model, and decideProposal calls check() for proposal.approve.",
    agent:
      "No approval tool exists: request_approval is a browser tool that pauses the run until a person decides.",
    code: [
      { file: WORKSHOP, symbol: "decideProposal" },
      { file: "src/app/api/proposals/[id]/decision/route.ts", symbol: "POST" },
      { file: "src/components/approval-card.tsx", symbol: "useApprovalTool" },
    ],
  },
  "demo.reset": {
    people: "The reset route calls check() for demo.reset and logs refusals.",
    agent: "No tool exists: the agent can't reset the demo.",
    code: [{ file: "src/app/api/demo/reset/route.ts", symbol: "POST" }],
  },
};

/** A GitHub link for a file in the repo. Brackets in paths like [id] are encoded. */
export const fileUrl = (file: string) => `${REPO_BLOB}/${file.split("/").map(encodeURIComponent).join("/")}`;
