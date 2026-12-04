// The single table of who may do what. The server enforces it (see `check`),
// and the Capabilities page, the README and the deck render it.

export type Role = "advisor" | "mechanic";
export type Actor = Role | "agent";

/** What the agent may do with a capability. */
export type AgentLevel = "allowed" | "needs_approval" | "never";

/** What a human role may do. "own" = only on their own jobs. */
export type RoleAccess = "yes" | "own" | "no";

export type CapabilityId =
  | "customer.view_personal"
  | "customer.edit"
  | "board.view"
  | "job.create"
  | "job.reschedule"
  | "job.report_delay"
  | "part.order"
  | "message.send"
  | "estimate.change_accepted"
  | "job.cancel"
  | "proposal.approve";

export interface Capability {
  id: CapabilityId;
  label: string;
  advisor: RoleAccess;
  mechanic: RoleAccess;
  agent: AgentLevel;
  /** Shown in the table under the agent column. */
  agentNote?: string;
}

/** The most a part order can cost before the agent needs the advisor's approval. */
export const AGENT_PART_ORDER_LIMIT_RON = 300;

export const CAPABILITIES: readonly Capability[] = [
  {
    id: "customer.view_personal",
    label: "View customer personal data (name, phone, email, plate)",
    advisor: "yes",
    mechanic: "no",
    agent: "never",
    agentNote: "Sees references such as C-1042 only (GDPR)",
  },
  {
    id: "customer.edit",
    label: "Create or edit a customer record",
    advisor: "yes",
    mechanic: "no",
    agent: "never",
  },
  {
    id: "board.view",
    label: "View the board and jobs",
    advisor: "yes",
    mechanic: "own",
    agent: "allowed",
    agentNote: "Customers as references only",
  },
  {
    id: "job.create",
    label: "Create a work order",
    advisor: "yes",
    mechanic: "no",
    agent: "needs_approval",
  },
  {
    id: "job.reschedule",
    label: "Reschedule or reassign a job",
    advisor: "yes",
    mechanic: "no",
    agent: "needs_approval",
  },
  {
    id: "job.report_delay",
    label: "Report a delay on a job",
    advisor: "yes",
    mechanic: "own",
    agent: "never",
  },
  {
    id: "part.order",
    label: "Order a part",
    advisor: "yes",
    mechanic: "no",
    agent: "needs_approval",
    agentNote: `Alone up to ${AGENT_PART_ORDER_LIMIT_RON} RON per order, approval above`,
  },
  {
    id: "message.send",
    label: "Send a customer message",
    advisor: "yes",
    mechanic: "no",
    agent: "needs_approval",
    agentNote: "Drafts only, with {{customer_name}} placeholders",
  },
  {
    id: "estimate.change_accepted",
    label: "Change an estimate the customer already accepted",
    advisor: "yes",
    mechanic: "no",
    agent: "never",
  },
  {
    id: "job.cancel",
    label: "Cancel a job",
    advisor: "yes",
    mechanic: "no",
    agent: "never",
  },
  {
    id: "proposal.approve",
    label: "Approve a proposal",
    advisor: "yes",
    mechanic: "no",
    agent: "never",
  },
];

export type Decision =
  | { ok: true; needsApproval: boolean }
  | { ok: false; reason: string };

/**
 * May `actor` exercise `capabilityId`? For the agent, `ok: true` with
 * `needsApproval: true` means it may only propose; the write happens only
 * after the advisor approves.
 */
export function check(
  actor: Actor,
  capabilityId: CapabilityId,
  opts: { ownJob?: boolean } = {},
): Decision {
  const cap = CAPABILITIES.find((c) => c.id === capabilityId);
  if (!cap) return { ok: false, reason: `Unknown capability ${capabilityId}` };

  if (actor === "agent") {
    if (cap.agent === "never") {
      return { ok: false, reason: `The agent may never: ${cap.label.toLowerCase()}.` };
    }
    return { ok: true, needsApproval: cap.agent === "needs_approval" };
  }

  const access = cap[actor];
  if (access === "yes") return { ok: true, needsApproval: false };
  if (access === "own" && opts.ownJob) return { ok: true, needsApproval: false };
  return { ok: false, reason: `A ${actor} may not: ${cap.label.toLowerCase()}.` };
}
