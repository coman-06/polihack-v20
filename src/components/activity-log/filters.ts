import type { ActivityEntry } from "./describe";

export type FilterId = "all" | "agent" | "people" | "refused";

export interface Filter {
  id: FilterId;
  label: string;
  match: (e: ActivityEntry) => boolean;
  /** Shown when the filter matches nothing. */
  empty: string;
}

/** People are the workshop team and customers: anyone but the agent and the system. */
const isPerson = (e: ActivityEntry) => e.actor !== "agent" && e.actor !== "system";

export const FILTERS: readonly Filter[] = [
  {
    id: "all",
    label: "All",
    match: () => true,
    empty: "Nothing yet: actions by the agent and the team appear here.",
  },
  {
    id: "agent",
    label: "Agent",
    match: (e) => e.actor === "agent",
    empty: "The agent hasn't done anything yet.",
  },
  {
    id: "people",
    label: "People",
    match: isPerson,
    empty: "No one from the team or the customers has acted yet.",
  },
  {
    // Every refusal, whoever tried: the agent, a mechanic or a customer.
    id: "refused",
    label: "Refused",
    match: (e) => !e.allowed,
    empty: "Nothing refused: every action so far was allowed.",
  },
];

export const isApproval = (e: ActivityEntry) => e.allowed && e.action === "approved_proposal";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/**
 * "Today: 14 agent actions, 3 approvals, 2 refused". Counts today's entries; when none
 * of the loaded entries is from today (an older demo day), it counts the loaded ones.
 */
export function summary(entries: readonly ActivityEntry[], now: number): string {
  const day = new Date(now);
  const today = entries.filter((e) => sameDay(new Date(e.at), day));
  const scope = today.length > 0 ? today : entries;
  const agent = scope.filter((e) => e.actor === "agent" && e.allowed).length;
  const approvals = scope.filter(isApproval).length;
  const refused = scope.filter((e) => !e.allowed).length;
  return `${today.length > 0 ? "Today" : "Latest"}: ${plural(agent, "agent action", "agent actions")}, ${plural(
    approvals,
    "approval",
    "approvals",
  )}, ${refused} refused`;
}
