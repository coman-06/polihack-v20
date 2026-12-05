"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Check, CircleAlert, ExternalLink, Lock, RefreshCw, ShieldX, ShoppingCart } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  actorMeta,
  describe,
  refusalReason,
  exactTime,
  relativeTime,
  shortRef,
  type ActivityEntry,
} from "./activity-log/describe";
import { FILTERS, isApproval, type FilterId } from "./activity-log/filters";
import { SummaryRow, SummarySkeleton } from "./activity-log/summary-row";

const POLL_MS = 4000;

type Status = "loading" | "ok" | "error" | "signed-out";

class SignedOut extends Error {}

// Development only: the fixture's times are shifted once so the newest entry is
// a few seconds old, and from then on they age like real entries.
let fixtureOffset: number | null = null;
async function loadFixture(): Promise<ActivityEntry[]> {
  const entries = (await import("@/data/fixtures/activity.json")).default as ActivityEntry[];
  const newest = Math.max(...entries.map((e) => new Date(e.at).getTime()));
  fixtureOffset ??= Date.now() - 20_000 - newest;
  const offset = fixtureOffset;
  return entries.map((e) => ({ ...e, at: new Date(new Date(e.at).getTime() + offset).toISOString() }));
}

async function fetchActivity(): Promise<{ entries: ActivityEntry[]; sample: boolean }> {
  try {
    const res = await fetch("/api/activity", { cache: "no-store" });
    if (res.status === 401) throw new SignedOut();
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: unknown = await res.json();
    if (!Array.isArray(data)) throw new Error("Unexpected response");
    return { entries: data as ActivityEntry[], sample: false };
  } catch (err) {
    // Without keys the API can't answer locally: show the saved sample instead.
    if (process.env.NODE_ENV === "development") return { entries: await loadFixture(), sample: true };
    throw err;
  }
}

/** The live activity log: what the agent and the team did, refusals included. */
export function ActivityLog() {
  const [entries, setEntries] = useState<ActivityEntry[] | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [sample, setSample] = useState(false);
  const [fresh, setFresh] = useState<ReadonlySet<number>>(new Set());
  const [now, setNow] = useState(0);
  const known = useRef<Set<number> | null>(null);
  const inFlight = useRef(false);
  const alive = useRef(true);

  const load = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const { entries: next, sample } = await fetchActivity();
      if (!alive.current) return;
      const sorted = [...next].sort((a, b) => b.id - a.id);
      // Animate only entries that arrive after the first load.
      if (known.current) {
        const seen = known.current;
        setFresh(new Set(sorted.filter((e) => !seen.has(e.id)).map((e) => e.id)));
      }
      known.current = new Set(sorted.map((e) => e.id));
      setEntries(sorted);
      setSample(sample);
      setStatus("ok");
    } catch (err) {
      if (alive.current) setStatus(err instanceof SignedOut ? "signed-out" : "error");
    } finally {
      inFlight.current = false;
      if (alive.current) setNow(Date.now());
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    load();
    const poll = setInterval(() => {
      if (!document.hidden) load();
    }, POLL_MS);
    const onVisible = () => {
      if (!document.hidden) load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive.current = false;
      clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  const [filter, setFilter] = useState<FilterId>("all");
  const active = FILTERS.find((f) => f.id === filter) ?? FILTERS[0];
  const shown = entries?.filter(active.match) ?? [];
  const stale = status === "error" && entries !== null;

  return (
    <section
      aria-label="Activity log"
      className="flex flex-col overflow-hidden rounded-xl border bg-card text-card-foreground"
    >
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b px-4 py-3">
        <p className="flex items-center gap-2 text-sm font-medium">
          <LiveDot state={stale ? "stale" : status === "ok" ? "live" : "idle"} />
          {stale ? "Reconnecting…" : "Live activity"}
          {sample && (
            <Badge variant="outline" className="font-normal text-muted-foreground" title="The API isn't reachable locally; showing src/data/fixtures/activity.json">
              Sample data
            </Badge>
          )}
        </p>
      </header>

      {/* The summary row: a skeleton while loading, hidden when the log is empty, failed or signed out. */}
      {entries === null && status === "loading" && <SummarySkeleton />}
      {entries && entries.length > 0 && status !== "signed-out" && (
        <>
          <SummaryRow entries={entries} filter={filter} onFilter={setFilter} />
          <FilterBar entries={entries} value={filter} onChange={setFilter} />
        </>
      )}

      {status === "signed-out" ? (
        <SignedOutState />
      ) : entries === null ? (
        status === "error" ? <ErrorState onRetry={load} /> : <LoadingState />
      ) : shown.length === 0 ? (
        <div id="activity-list">
          <State
            icon={filter === "refused" ? ShieldX : filter === "purchases" ? ShoppingCart : Activity}
            title={entries.length === 0 ? FILTERS[0].empty : active.empty}
          />
        </div>
      ) : (
        <TooltipProvider delay={300}>
          {/* Keyed by filter: a new live region doesn't read out every row when the filter changes. */}
          <ol key={filter} id="activity-list" aria-live="polite" aria-relevant="additions" className="divide-y">
            {shown.map((entry) => (
              <Row key={entry.id} entry={entry} now={now} fresh={fresh.has(entry.id)} />
            ))}
          </ol>
        </TooltipProvider>
      )}
    </section>
  );
}

/** All · Agent · People · Refused, with counts. Filters on the client: no new API. */
function FilterBar({
  entries,
  value,
  onChange,
}: {
  entries: readonly ActivityEntry[];
  value: FilterId;
  onChange: (id: FilterId) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Show activity"
      // Wraps on a phone rather than scrolling: a hidden "Refused" would defeat the point.
      className="flex flex-wrap gap-1.5 border-b px-4 py-2.5"
    >
      {FILTERS.map((f) => {
        const count = entries.filter(f.match).length;
        const pressed = value === f.id;
        const refused = f.id === "refused" && count > 0;
        return (
          <button
            key={f.id}
            type="button"
            aria-pressed={pressed}
            aria-controls="activity-list"
            onClick={() => onChange(f.id)}
            className={cn(
              "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium max-sm:h-11 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              pressed
                ? "border-foreground bg-foreground text-background"
                : "border-border text-foreground hover:bg-muted",
            )}
          >
            {f.label}
            <span
              className={cn(
                "min-w-5 rounded-full px-1.5 text-center text-xs tabular-nums",
                pressed
                  ? "bg-background/20 text-background"
                  : refused
                    ? "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300"
                    : "bg-muted text-foreground",
              )}
            >
              <span className="sr-only">(</span>
              {count}
              <span className="sr-only">)</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Row({ entry, now, fresh }: { entry: ActivityEntry; now: number; fresh: boolean }) {
  const actor = actorMeta(entry.actor);
  const { who, verb, ref, tail, detail, link } = describe(entry);
  // describe() may put the server's detail in words (or hide it, null); otherwise it shows as it came.
  const shownDetail = detail === undefined ? entry.detail : detail;
  const refused = !entry.allowed;
  const agent = entry.actor === "agent";
  const approval = isApproval(entry);
  const reason = refused ? refusalReason(entry.detail) : null;
  const Icon = actor.icon;

  return (
    <li
      className={cn(
        "flex gap-3 border-l-4 border-l-transparent py-3 pr-4 pl-3",
        refused && "border-l-red-600 bg-red-50/70 dark:border-l-red-400 dark:bg-red-500/[0.08]",
        fresh && "animate-in fade-in-0 slide-in-from-top-2 duration-500 ease-out motion-reduce:animate-none",
      )}
    >
      <span
        className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-full", actor.chip)}
        title={actor.label}
      >
        <Icon aria-hidden className="size-4" />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="min-w-0 text-sm text-pretty">
            <span
              className={cn(
                "font-medium",
                // The agent's name reads as a chip, so its rows stand apart from people's at a glance.
                agent &&
                  "rounded bg-violet-100 px-1 py-px text-violet-800 dark:bg-violet-500/15 dark:text-violet-200",
              )}
            >
              {who ?? actor.label}
            </span>{" "}
            {verb}
            {ref && (
              <>
                {" "}
                <span
                  className="rounded bg-muted px-1 py-px font-mono text-[0.8125rem] whitespace-nowrap"
                  title={ref !== shortRef(ref) ? ref : undefined}
                >
                  {shortRef(ref)}
                </span>
              </>
            )}
            {tail && ` ${tail}`}
          </p>
          {refused && (
            // red-800/red-300, not the destructive token: the token is below 4.5:1 on a red tint,
            // and red-700 fades under a washed-out projector. 13px: the speaker points at it.
            <Badge
              variant="outline"
              className="h-6 border-red-600/35 bg-red-100 px-2.5 text-[0.8125rem] text-red-800 dark:border-red-400/30 dark:bg-red-500/15 dark:text-red-300 [&>svg]:size-3.5!"
            >
              <ShieldX aria-hidden data-icon="inline-start" />
              Refused by the server
            </Badge>
          )}
          {approval && (
            <Badge
              variant="outline"
              className="border-emerald-600/25 bg-emerald-500/10 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-300"
            >
              <Check aria-hidden data-icon="inline-start" />
              Approved
            </Badge>
          )}
        </div>
        {refused ? (
          reason && (
            <p className="mt-0.5 text-sm break-words text-pretty text-red-800 dark:text-red-300">
              <span className="font-medium">Reason:</span> {reason}
            </p>
          )
        ) : (
          (shownDetail || link) && (
            <p className="mt-0.5 text-sm break-words text-pretty text-muted-foreground">
              {shownDetail}
              {link && (
                <>
                  {shownDetail && " "}
                  {/* The dot wraps with the link, never alone; on a phone the link gets its own thumb-sized line. */}
                  <span className="whitespace-nowrap max-sm:flex">
                    {shownDetail && (
                      <span aria-hidden className="max-sm:hidden">
                        ·{" "}
                      </span>
                    )}
                    <a
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-sm font-medium text-sky-800 underline-offset-2 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:min-h-11 dark:text-sky-300"
                    >
                      {link.label}
                      <ExternalLink aria-hidden className="size-3.5" />
                      <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  </span>
                </>
              )}
            </p>
          )
        )}
      </div>

      <Tooltip>
        <TooltipTrigger
          render={<time dateTime={entry.at} />}
          className={cn(
            "mt-0.5 shrink-0 cursor-default text-right text-xs leading-5 whitespace-nowrap tabular-nums",
            // The muted token loses contrast on the red tint.
            refused ? "text-neutral-600 dark:text-neutral-300" : "text-muted-foreground",
          )}
        >
          {now ? relativeTime(entry.at, now) : ""}
          <span className="sr-only">, {exactTime(entry.at)}</span>
        </TooltipTrigger>
        <TooltipContent>{exactTime(entry.at)}</TooltipContent>
      </Tooltip>
    </li>
  );
}

function LiveDot({ state }: { state: "live" | "stale" | "idle" }) {
  return (
    <span aria-hidden className="relative flex size-2">
      {state === "live" && (
        <span className="absolute inline-flex size-full rounded-full bg-emerald-500 opacity-60 motion-safe:animate-ping [animation-duration:2s]" />
      )}
      <span
        className={cn(
          "relative inline-flex size-2 rounded-full",
          state === "live" ? "bg-emerald-500" : state === "stale" ? "bg-amber-500" : "bg-muted-foreground/40",
        )}
      />
    </span>
  );
}

function LoadingState() {
  return (
    <ol aria-busy="true" aria-label="Loading activity" className="divide-y">
      {[0, 1, 2, 3, 4].map((i) => (
        <li key={i} className="flex gap-3 px-4 py-3">
          <Skeleton className="size-8 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2 py-0.5">
            <Skeleton className="h-4" style={{ width: `${70 - i * 8}%` }} />
            <Skeleton className="h-3.5 w-2/5" />
          </div>
        </li>
      ))}
    </ol>
  );
}

function State({
  icon: Icon,
  title,
  children,
  tone = "muted",
}: {
  icon: typeof Activity;
  title: string;
  children?: React.ReactNode;
  tone?: "muted" | "error";
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span
        className={cn(
          "grid size-10 place-items-center rounded-full",
          tone === "error" ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground",
        )}
      >
        <Icon aria-hidden className="size-5" />
      </span>
      <p className="max-w-xs text-sm font-medium text-pretty">{title}</p>
      {children}
    </div>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <State icon={CircleAlert} tone="error" title="The activity log couldn't load.">
      <p className="-mt-2 max-w-xs text-sm text-pretty text-muted-foreground">
        It keeps trying every few seconds.
      </p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        <RefreshCw aria-hidden />
        Try again
      </Button>
    </State>
  );
}

function SignedOutState() {
  const pathname = usePathname();
  return (
    <State icon={Lock} title="Sign in as workshop staff to see the activity log.">
      <p className="-mt-2 max-w-xs text-sm text-pretty text-muted-foreground">
        Mechanics and the lead mechanic can see it.
      </p>
      <Link
        href={`/sign-in?next=${encodeURIComponent(pathname || "/activity")}`}
        className={buttonVariants({ variant: "outline", size: "sm" })}
      >
        Staff sign-in
      </Link>
    </State>
  );
}
