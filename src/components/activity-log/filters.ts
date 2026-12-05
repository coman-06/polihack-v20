import type { ActivityEntry } from "./describe";

export type FilterId = "all" | "agent" | "people" | "purchases" | "refused";

export interface Filter {
  id: FilterId;
  label: string;
  match: (e: ActivityEntry) => boolean;
  /** Shown when the filter matches nothing. */
  empty: string;
}

/** People are the workshop team and customers: anyone but the agent and the system. */
const isPerson = (e: ActivityEntry) => e.actor !== "agent" && e.actor !== "system";

/** A part a mechanic chose to buy from an ad on the parts card. A refused attempt bought nothing: it's under Refused. */
const isPurchase = (e: ActivityEntry) => e.allowed && e.action === "part_purchase";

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
    id: "purchases",
    label: "Purchases",
    match: isPurchase,
    empty: "No parts bought yet: when a mechanic buys a part from an ad on the parts card, it shows here.",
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

/** Every decision the lead mechanic made on a proposed plan: approved or rejected. */
const isDecision = (e: ActivityEntry) => e.allowed && (e.action === "approved_proposal" || e.action === "rejected_proposal");

export interface Counts {
  total: number;
  agent: number;
  people: number;
  refused: number;
  approvals: number;
  purchases: number;
}

/** The counts behind the summary row. Agent, People, Refused and Purchases use the filters' own tests, so they match the chips. */
export function counts(entries: readonly ActivityEntry[]): Counts {
  const by = (id: FilterId) => entries.filter(FILTERS.find((f) => f.id === id)!.match).length;
  return {
    total: entries.length,
    agent: by("agent"),
    people: by("people"),
    refused: by("refused"),
    approvals: entries.filter(isDecision).length,
    purchases: by("purchases"),
  };
}
