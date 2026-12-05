"use client";

import { useEffect, useRef, useState } from "react";
import {
  CalendarCheck,
  CalendarClock,
  CalendarX2,
  CircleCheck,
  CircleAlert,
  MessageSquareText,
  PackageSearch,
  Play,
  Undo2,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

// A booking's live timeline (GET /api/bookings/{id}/timeline, #106): what happened to the
// car, newest first. Polls every 10 s while the tab is visible, so the customer sees the
// mechanic's Start, a part being waited for, or Ready without reloading. The texts come
// from the server as they are; this only adds the time and an icon per kind.

export type TimelineKind =
  | "booked"
  | "moved"
  | "started"
  | "waiting_parts"
  | "resumed"
  | "ready"
  | "note"
  | "cancelled"
  | "restored";

export type TimelineEvent = { at: string; kind: TimelineKind; text: string };

export type LiveStatus = { status: string | null; stage: number | null; updatedAt: string | null };

type Timeline = LiveStatus & { jobId: string; events: TimelineEvent[] };

const POLL_MS = 10_000;

const KIND: Record<TimelineKind, { icon: LucideIcon; tone: string }> = {
  booked: { icon: CalendarCheck, tone: "text-sky-700 dark:text-sky-300" },
  moved: { icon: CalendarClock, tone: "text-sky-700 dark:text-sky-300" },
  started: { icon: Wrench, tone: "text-violet-700 dark:text-violet-300" },
  waiting_parts: { icon: PackageSearch, tone: "text-amber-700 dark:text-amber-300" },
  resumed: { icon: Play, tone: "text-violet-700 dark:text-violet-300" },
  ready: { icon: CircleCheck, tone: "text-emerald-700 dark:text-emerald-300" },
  note: { icon: MessageSquareText, tone: "text-muted-foreground" },
  cancelled: { icon: CalendarX2, tone: "text-muted-foreground" },
  restored: { icon: Undo2, tone: "text-sky-700 dark:text-sky-300" },
};

const TZ = "Europe/Bucharest";
const hhmm = (d: Date) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
const dayKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ });

/** "08:05" today, "Thu 3 Dec, 16:40" on another day. */
function when(at: string) {
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return "";
  if (dayKey(d) === dayKey(new Date())) return hhmm(d);
  const day = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: TZ });
  return `${day}, ${hhmm(d)}`;
}

const keyOf = (e: TimelineEvent) => `${e.at}|${e.kind}|${e.text}`;

/** Polls one booking's timeline while the tab is visible. */
function useTimeline(jobId: string, initial?: { events: TimelineEvent[]; updatedAt: string | null }) {
  const [data, setData] = useState<Timeline | null>(
    initial ? { jobId, status: null, stage: null, updatedAt: initial.updatedAt, events: initial.events } : null,
  );
  const [failed, setFailed] = useState(false);
  const [checkedAt, setCheckedAt] = useState<Date | null>(initial ? new Date() : null);
  // Events that arrived with the last poll: they animate in and are read out once.
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  const [announce, setAnnounce] = useState("");
  const initialRef = useRef(initial);

  useEffect(() => {
    let alive = true;
    let inFlight = false;
    let clearFresh: ReturnType<typeof setTimeout> | undefined;
    // What the customer has already seen; the first load is not news.
    let known: Set<string> | null = initialRef.current ? new Set(initialRef.current.events.map(keyOf)) : null;
    let last: Timeline | null = null;

    async function tick() {
      if (inFlight || document.visibilityState !== "visible") return;
      inFlight = true;
      try {
        const r = await fetch(`/api/bookings/${encodeURIComponent(jobId)}/timeline`, { cache: "no-store" });
        if (!r.ok) throw new Error(String(r.status));
        const body = (await r.json()) as Timeline;
        if (!alive) return;
        const t = { ...body, events: Array.isArray(body.events) ? body.events : [] };
        setFailed(false);
        setCheckedAt(new Date());
        // A new object only when something changed, so nothing re-renders every 10 s for nothing.
        if (last && last.updatedAt === t.updatedAt && last.status === t.status && last.events.length === t.events.length) return;
        last = t;
        setData(t);
        if (known) {
          const added = t.events.filter((e) => !known!.has(keyOf(e)));
          if (added.length) {
            setFresh(new Set(added.map(keyOf)));
            setAnnounce(`New: ${added.map((e) => `${e.text.replace(/[.\s]+$/, "")}, ${when(e.at)}`).join(". ")}.`);
            clearTimeout(clearFresh);
            clearFresh = setTimeout(() => alive && setFresh(new Set()), 1200);
          }
        }
        known = new Set(t.events.map(keyOf));
      } catch {
        if (alive) setFailed(true);
      } finally {
        inFlight = false;
      }
    }

    tick();
    const timer = setInterval(tick, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      clearInterval(timer);
      clearTimeout(clearFresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [jobId]);

  return { data, failed, checkedAt, fresh, announce };
}

export function BookingTimeline({
  jobId,
  initial,
  limit,
  onChange,
  className,
}: {
  jobId: string;
  /** Events already known (the status card's tool result): shown at once, then kept live. */
  initial?: { events: TimelineEvent[]; updatedAt: string | null };
  /** Show only the newest N, with "Show all". */
  limit?: number;
  /** Called when the live status or stage changes. */
  onChange?: (live: LiveStatus) => void;
  className?: string;
}) {
  const { data, failed, checkedAt, fresh, announce } = useTimeline(jobId, initial);
  const [expanded, setExpanded] = useState(false);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  // Tell the card about a new status (the tracker and the buttons follow it).
  const status = data?.status ?? null;
  const stage = data?.stage ?? null;
  const updatedAt = data?.updatedAt ?? null;
  useEffect(() => {
    if (status !== null) onChangeRef.current?.({ status, stage, updatedAt });
  }, [status, stage, updatedAt]);

  // Newest first: the latest step is at the top, where a new one appears.
  const events = data ? [...data.events].reverse() : [];

  const checked = checkedAt ? hhmm(checkedAt) : null;
  const shown = limit && !expanded ? events.slice(0, limit) : events;
  const hidden = events.length - shown.length;
  const listId = `timeline-${jobId}`;

  return (
    <section aria-label={`What happened to booking ${jobId}`} className={cn("flex flex-col gap-2.5", className)}>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.8125rem]">
        {failed ? (
          <span className="flex items-start gap-1.5 text-amber-800 dark:text-amber-300">
            <CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            {checked ? `Couldn't refresh. Showing the last update from ${checked}.` : "Couldn't load the updates. Trying again…"}
          </span>
        ) : (
          <>
            <span className="flex items-center gap-1.5 font-medium text-emerald-800 dark:text-emerald-300">
              <span aria-hidden className="relative flex size-2">
                <span className="absolute inline-flex size-full rounded-full bg-emerald-500 opacity-60 motion-safe:animate-ping" />
                <span className="relative inline-flex size-2 rounded-full bg-emerald-600" />
              </span>
              Live
            </span>
            {checked && <span className="text-muted-foreground tabular-nums">· updated {checked}</span>}
          </>
        )}
      </p>

      {/* Polite: a new step is read out once, without interrupting. */}
      <p aria-live="polite" className="sr-only">
        {announce}
      </p>

      {!data ? (
        failed ? null : (
          <div aria-hidden className="flex flex-col gap-2.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="size-6 shrink-0 rounded-full" />
                <Skeleton className="h-4 w-12" />
                <Skeleton className="h-4 flex-1" />
              </div>
            ))}
          </div>
        )
      ) : events.length === 0 ? (
        <p className="rounded-lg border border-dashed px-3 py-2.5 text-[0.8125rem] text-muted-foreground">
          Nothing yet: we&apos;ll show each step here.
        </p>
      ) : (
        <>
          <ol id={listId} className="flex flex-col">
            {shown.map((e, i) => {
              const k = KIND[e.kind] ?? KIND.note;
              const Icon = k.icon;
              const newest = i === 0;
              const last = i === shown.length - 1;
              return (
                <li
                  key={keyOf(e)}
                  className={cn(
                    "relative flex gap-3 pb-3 last:pb-0",
                    fresh.has(keyOf(e)) &&
                      "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 motion-safe:duration-500",
                  )}
                >
                  {/* The line between steps. */}
                  {!last && <span aria-hidden className="absolute top-7 bottom-0 left-3 w-px -translate-x-1/2 bg-border" />}
                  <span
                    className={cn(
                      "relative grid size-6 shrink-0 place-items-center rounded-full border bg-background",
                      newest && "border-foreground/30 bg-card shadow-xs",
                      k.tone,
                    )}
                  >
                    <Icon aria-hidden className="size-3.5" />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-0.5 sm:flex-row sm:items-baseline sm:gap-3">
                    <time
                      dateTime={e.at}
                      className={cn(
                        "shrink-0 text-[0.8125rem] tabular-nums sm:w-28",
                        newest ? "font-medium text-foreground" : "text-muted-foreground",
                      )}
                    >
                      {when(e.at)}
                    </time>
                    <p className={cn("text-sm text-pretty", newest ? "font-medium text-foreground" : "text-muted-foreground")}>
                      {e.text}
                      {newest && <span className="sr-only"> (latest)</span>}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
          {limit !== undefined && events.length > limit && (
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={listId}
              onClick={() => setExpanded((x) => !x)}
              className="-mx-1 self-start rounded px-1 py-1 text-[0.8125rem] font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:min-h-11"
            >
              {expanded ? "Show fewer" : `Show all ${events.length} steps (${hidden} more)`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
