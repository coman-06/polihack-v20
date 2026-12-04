"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, CircleAlert, Lock, RefreshCw, ShieldX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  actorMeta,
  describe,
  exactTime,
  relativeTime,
  shortRef,
  type ActivityEntry,
} from "./activity-log/describe";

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

  const refused = entries?.filter((e) => !e.allowed).length ?? 0;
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
        {entries && entries.length > 0 && (
          <p className="text-xs text-muted-foreground tabular-nums">
            {entries.length} {entries.length === 1 ? "entry" : "entries"}
            {refused > 0 && (
              <>
                {" · "}
                <span className="font-medium text-destructive">{refused} refused</span>
              </>
            )}
          </p>
        )}
      </header>

      {status === "signed-out" ? (
        <SignedOutState />
      ) : entries === null ? (
        status === "error" ? <ErrorState onRetry={load} /> : <LoadingState />
      ) : entries.length === 0 ? (
        <State icon={Activity} title="Nothing yet: actions by the agent and the team appear here." />
      ) : (
        <TooltipProvider delay={300}>
          <ol aria-live="polite" aria-relevant="additions" className="divide-y">
            {entries.map((entry) => (
              <Row key={entry.id} entry={entry} now={now} fresh={fresh.has(entry.id)} />
            ))}
          </ol>
        </TooltipProvider>
      )}
    </section>
  );
}

function Row({ entry, now, fresh }: { entry: ActivityEntry; now: number; fresh: boolean }) {
  const actor = actorMeta(entry.actor);
  const { verb, ref, tail } = describe(entry);
  const refused = !entry.allowed;
  const Icon = actor.icon;

  return (
    <li
      className={cn(
        "flex gap-3 px-4 py-3",
        refused && "bg-destructive/[0.06] dark:bg-destructive/[0.1]",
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
            <span className="font-medium">{actor.label}</span> {verb}
            {ref && (
              <>
                {" "}
                <span
                  className="rounded bg-muted px-1 py-px font-mono text-[0.8125rem]"
                  title={ref !== shortRef(ref) ? ref : undefined}
                >
                  {shortRef(ref)}
                </span>
              </>
            )}
            {tail && ` ${tail}`}
          </p>
          {refused && (
            <Badge variant="destructive" className="gap-1">
              <ShieldX aria-hidden />
              Refused
            </Badge>
          )}
        </div>
        {entry.detail && (
          <p className="mt-0.5 text-sm break-words text-pretty text-muted-foreground">{entry.detail}</p>
        )}
      </div>

      <Tooltip>
        <TooltipTrigger
          render={<time dateTime={entry.at} />}
          className="mt-0.5 shrink-0 cursor-default text-right text-xs leading-5 whitespace-nowrap text-muted-foreground tabular-nums"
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
