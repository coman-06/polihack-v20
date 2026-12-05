"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { ActivityEntry } from "./describe";
import { counts, type FilterId } from "./filters";

/** GET /api/activity returns at most this many entries, newest first. */
const API_LIMIT = 50;

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/**
 * One line above the filters, so the agent's work and the server's refusals read at a glance:
 * "Last 50 actions: the agent did 31 · people did 17 · 2 refused by the server · 3 approvals · 1 part bought".
 * Counted from the entries already loaded (no second request); each count sets its filter.
 */
export function SummaryRow({
  entries,
  filter,
  onFilter,
}: {
  entries: readonly ActivityEntry[];
  filter: FilterId;
  onFilter: (id: FilterId) => void;
}) {
  const c = counts(entries);
  const scope = c.total >= API_LIMIT ? `Last ${c.total} actions:` : "So far:";
  return (
    // A phone gets a 2 x 2 grid of thumb-sized buttons rather than a wrapped sentence with stray dots.
    // The first column takes the spare width: "3 refused by the server" doesn't fit half of a 375 px row.
    <p className="flex flex-wrap items-center gap-x-1 gap-y-1 border-b px-4 py-2 text-sm text-muted-foreground max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:gap-x-3 max-sm:gap-y-0">
      <span className="mr-0.5 font-medium text-foreground max-sm:col-span-2 max-sm:mb-0.5">{scope}</span>
      <Count id="agent" active={filter} onFilter={onFilter}>
        the agent did <strong>{c.agent}</strong>
      </Count>
      <Dot />
      <Count id="people" active={filter} onFilter={onFilter}>
        people did <strong>{c.people}</strong>
      </Count>
      <Dot />
      <Count id="refused" active={filter} onFilter={onFilter} alarm={c.refused > 0}>
        <strong>{c.refused}</strong> refused by the server
      </Count>
      <Dot />
      <span className="px-1 max-sm:flex max-sm:h-11 max-sm:items-center max-sm:gap-1 max-sm:px-1.5">
        <strong className="text-foreground tabular-nums">{c.approvals}</strong>{" "}
        {plural(c.approvals, "approval", "approvals")}
      </span>
      {/* Only once a mechanic has bought something: "0 parts bought" would be noise on every other day. */}
      {c.purchases > 0 && (
        <>
          <Dot />
          <Count id="purchases" active={filter} onFilter={onFilter}>
            <strong>{c.purchases}</strong> {plural(c.purchases, "part bought", "parts bought")}
          </Count>
        </>
      )}
    </p>
  );
}

function Dot() {
  return (
    <span aria-hidden className="text-foreground/40 max-sm:hidden">
      ·
    </span>
  );
}

function Count({
  id,
  active,
  onFilter,
  alarm,
  children,
}: {
  id: FilterId;
  active: FilterId;
  onFilter: (id: FilterId) => void;
  alarm?: boolean;
  children: React.ReactNode;
}) {
  const on = active === id;
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-controls="activity-list"
      onClick={() => onFilter(id)}
      className={cn(
        "inline-flex h-7 items-center gap-1 rounded-md px-1 whitespace-nowrap max-sm:justify-start max-sm:text-left max-sm:whitespace-normal underline decoration-dotted decoration-1 underline-offset-4 transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:h-11 max-sm:px-1.5",
        "[&_strong]:font-semibold [&_strong]:tabular-nums",
        alarm ? "text-red-800 dark:text-red-300 [&_strong]:text-red-800 dark:[&_strong]:text-red-300" : "[&_strong]:text-foreground",
        on && "bg-muted text-foreground no-underline",
      )}
    >
      {children}
    </button>
  );
}

/** While the log loads: a line the same height as the row, so nothing jumps when it arrives. */
export function SummarySkeleton() {
  return (
    <div aria-hidden className="flex h-[2.8125rem] items-center border-b px-4 max-sm:h-auto max-sm:flex-col max-sm:items-stretch max-sm:gap-0 max-sm:py-2">
      <Skeleton className="h-4 w-full max-w-md max-sm:mb-0.5 max-sm:h-5 max-sm:w-32" />
      <span className="hidden max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-2">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="flex h-11 items-center">
            <Skeleton className="h-4 w-28" />
          </span>
        ))}
      </span>
    </div>
  );
}
