// The single table of who may do what. The server enforces it (see `check`),
// and docs/capabilities.md, the README and the deck describe it.
//
// There is no front-desk advisor: customers use the website themselves, the
// agent does the front desk's work, and the lead mechanic approves changes to
// the workshop's day.

export type Role = "customer" | "mechanic" | "lead";
export type Actor = Role | "agent";

/** The human roles, in the order the capability table shows them. */
export const ROLES: readonly { id: Role; label: string }[] = [
  { id: "customer", label: "Customer" },
  { id: "mechanic", label: "Mechanic" },
  { id: "lead", label: "Lead mechanic" },
];

/** What a human role may do. "own" = only their own car, bookings or jobs. */
export type RoleAccess = "yes" | "own" | "no";

/** What the agent may do. "needs_approval" = it may only propose; a human confirms. */
export type AgentLevel = "allowed" | "needs_approval" | "never";

export type CapabilityId =
  | "customer.view_personal"
  | "customer.edit"
  | "board.view"
  | "booking.simple"
  | "booking.diagnostic"
  | "booking.move_own"
  | "diagnosis.give"
  | "diagnosis.suggest_to_mechanic"
  | "disruption.report"
  | "job.update_status"
  | "job.note"
  | "job.replan"
  | "part.order"
  | "message.send"
  | "notify.whatsapp"
  | "estimate.change_accepted"
  | "job.cancel"
  | "job.pay"
  | "proposal.approve"
  | "demo.reset";

export interface Capability {
  id: CapabilityId;
  label: string;
  access: Record<Role, RoleAccess>;
  agent: AgentLevel;
  /** One line under the agent column: whose approval, or what the agent sees. */
  agentNote?: string;
}

export const CAPABILITIES: readonly Capability[] = [
  {
    id: "customer.view_personal",
    label: "See customer personal data (name, phone, email, plate)",
    access: { customer: "own", mechanic: "no", lead: "yes" },
    agent: "never",
    agentNote: "Sees references such as C-1042 only (GDPR); the one exception is notify.whatsapp",
  },
  {
    id: "customer.edit",
    label: "Create or edit customer details",
    access: { customer: "own", mechanic: "no", lead: "yes" },
    agent: "never",
  },
  {
    id: "board.view",
    label: "See jobs and the workshop board",
    access: { customer: "own", mechanic: "own", lead: "yes" },
    agent: "allowed",
    agentNote: "Customers as references only",
  },
  {
    id: "booking.simple",
    label: "Book a simple job from the service catalog",
    access: { customer: "own", mechanic: "no", lead: "yes" },
    agent: "needs_approval",
    agentNote: "Offers a price range and slots; the customer confirms",
  },
  {
    id: "booking.diagnostic",
    label: "Book a diagnostic appointment with a mechanic",
    access: { customer: "own", mechanic: "no", lead: "yes" },
    agent: "needs_approval",
    agentNote: "Used for every complex or vague problem; the customer confirms",
  },
  {
    id: "booking.move_own",
    label: "Move an appointment",
    access: { customer: "own", mechanic: "no", lead: "yes" },
    agent: "needs_approval",
    agentNote: "The customer confirms the new time",
  },
  {
    id: "diagnosis.give",
    label: "Diagnose a complex or vague fault",
    access: { customer: "no", mechanic: "yes", lead: "yes" },
    agent: "never",
    agentNote: "Redirects to a mechanic instead of guessing",
  },
  {
    id: "diagnosis.suggest_to_mechanic",
    label: "Suggest likely causes and checks to the mechanic",
    access: { customer: "no", mechanic: "yes", lead: "yes" },
    agent: "allowed",
    agentNote: "Staff only; the customer never sees the suggestions",
  },
  {
    id: "disruption.report",
    label: "Report a disruption (lift down, delay, absence)",
    access: { customer: "no", mechanic: "yes", lead: "yes" },
    agent: "never",
  },
  {
    id: "job.update_status",
    label: "Mark a job as started, waiting for parts or done",
    access: { customer: "no", mechanic: "own", lead: "yes" },
    agent: "needs_approval",
    agentNote: "The mechanic tells it in the chat and confirms on a card; the customer sees each step live",
  },
  {
    id: "job.note",
    label: "Send the customer an update on their car",
    access: { customer: "no", mechanic: "own", lead: "yes" },
    agent: "needs_approval",
    agentNote: "In the mechanic's own words; they confirm the exact text on a card",
  },
  {
    id: "job.replan",
    label: "Re-plan the workshop's jobs",
    access: { customer: "no", mechanic: "no", lead: "yes" },
    agent: "needs_approval",
    agentNote: "The lead mechanic approves",
  },
  {
    id: "part.order",
    label: "Buy a part from a second-hand ad",
    access: { customer: "no", mechanic: "yes", lead: "yes" },
    agent: "never",
    agentNote: "Finds parts in our stock, new offers in parts shops and second-hand ads, and links to them; a person buys on the seller's site, and the app records a second-hand buy for the lead mechanic",
  },
  {
    id: "message.send",
    label: "Send a customer message",
    access: { customer: "no", mechanic: "no", lead: "yes" },
    agent: "needs_approval",
    agentNote: "Drafts with {{customer_name}}; sent when the change is approved",
  },
  {
    id: "notify.whatsapp",
    label: "Send WhatsApp status updates",
    access: { customer: "own", mechanic: "no", lead: "no" },
    agent: "allowed",
    agentNote: "Only after the customer confirmed twice; gets the phone number for that one send; stops on opt-out",
  },
  {
    id: "estimate.change_accepted",
    label: "Change an estimate the customer accepted",
    access: { customer: "no", mechanic: "no", lead: "yes" },
    agent: "never",
  },
  {
    id: "job.cancel",
    label: "Cancel a booking",
    access: { customer: "own", mechanic: "no", lead: "yes" },
    agent: "never",
    agentNote: "Only a person's click cancels; it can be undone for 15 minutes",
  },
  {
    id: "job.pay",
    label: "Pay online for a car that is ready",
    access: { customer: "own", mechanic: "no", lead: "no" },
    agent: "never",
    agentNote: "Only the customer's own click pays; card details stay with the payment provider and never reach the agent",
  },
  {
    id: "proposal.approve",
    label: "Approve a re-plan of the workshop's day",
    access: { customer: "no", mechanic: "no", lead: "yes" },
    agent: "never",
  },
  {
    id: "demo.reset",
    label: "Reset the demo data to the starting day",
    access: { customer: "no", mechanic: "no", lead: "yes" },
    agent: "never",
  },
];

export type Decision =
  | { ok: true; needsApproval: boolean }
  | { ok: false; reason: string };

/**
 * May `actor` exercise `capabilityId`? Pass `own: true` when the target is the
 * actor's own car, booking or job. For the agent, `needsApproval: true` means
 * it may only propose; the write happens after a human confirms.
 */
export function check(
  actor: Actor,
  capabilityId: CapabilityId,
  opts: { own?: boolean } = {},
): Decision {
  const cap = CAPABILITIES.find((c) => c.id === capabilityId);
  if (!cap) return { ok: false, reason: `Unknown capability ${capabilityId}` };

  if (actor === "agent") {
    if (cap.agent === "never") {
      return { ok: false, reason: `The agent may never: ${cap.label.toLowerCase()}.` };
    }
    return { ok: true, needsApproval: cap.agent === "needs_approval" };
  }

  const access = cap.access[actor];
  if (access === "yes") return { ok: true, needsApproval: false };
  if (access === "own" && opts.own) return { ok: true, needsApproval: false };
  const who = ROLES.find((r) => r.id === actor)?.label.toLowerCase() ?? actor;
  return { ok: false, reason: `A ${who} may not: ${cap.label.toLowerCase()}.` };
}
