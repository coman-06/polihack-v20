"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { useGSAP } from "@gsap/react";
import { Ban, Bot, CalendarX2, Check, ChevronLeft, ChevronRight, LoaderCircle, LogIn, PackageOpen, RotateCw, WifiOff, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { AgentViewBanner } from "@/components/board/agent-view-banner";
import { ChangeStrip, RestoredChangeStrip, changeSummary } from "@/components/board/change-strip";
import { JobBlock } from "@/components/board/job-block";
import { BoardDayError, BoardError, BoardSignedOut, BoardSkeleton, SIGN_IN_HREF } from "@/components/board/states";
import { type BoardFocus, boardView, useBoardView } from "@/components/board/board-view-store";
import { clock } from "@/components/board/failures";
import { useAgentViewAccess } from "@/components/board/use-agent-view-access";
import { useBoard, type SampleName } from "@/components/board/use-board";
import {
  type ChangeReport,
  type ViewPlan,
  DAY_END,
  DAY_START,
  HOURS,
  LIFT_KIND,
  activeOutage,
  addDays,
  changeReport,
  diffJobs,
  isPlaced,
  longDay,
  mechanicAccent,
  needsNewTime,
  pct,
  shortDay,
  toMin,
  workshopNow,
} from "@/components/board/model";

if (typeof window !== "undefined") gsap.registerPlugin(useGSAP, Flip);

/** How long moved and new blocks keep their mark: long enough to talk over. */
const HIGHLIGHT_MS = 15_000;

/** How long a job or lift the assistant showed keeps its ring. */
const FOCUS_MS = 15_000;

/**
 * Changes this close together are one change. The server writes a re-plan row by
 * row, so it can land over two polls; the strip and the marks should still show all of it.
 */
const SAME_CHANGE_MS = 12_000;

const timelineOf = (root: HTMLElement | null) => root?.querySelector<HTMLElement>("[data-board-timeline]") ?? null;

/** The workshop board: today's jobs by lift, re-arranging itself when a re-plan lands. */
export function Board() {
  const root = useRef<HTMLDivElement>(null);
  const flipState = useRef<Flip.FlipState | null>(null);
  const flipTop = useRef(0);
  const reducedMotion = useRef(false);
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const reportBase = useRef<ViewPlan | null>(null);
  const lastChangeAt = useRef(0);
  const [changes, setChanges] = useState<Map<string, "moved" | "new">>(new Map());
  const [report, setReport] = useState<ChangeReport | null>(null);
  // After a reload: the last re-plan's strip and Undo, until dismissed or a live change replaces it.
  const [restored, setRestored] = useState(true);

  // Runs right before a new plan renders: remember where every block is, and what changed.
  const beforeChange = useCallback((prev: ViewPlan | null, next: ViewPlan) => {
    if (!prev || prev.day !== next.day) {
      // First load or a new day: the last summary and the moved marks no longer apply.
      reportBase.current = null;
      setReport(null);
      clearTimeout(highlightTimer.current);
      setChanges(new Map());
      return;
    }
    // The strip stays until dismissed or replaced by the next change. A change that lands
    // soon after the last one is reported together with it, against the plan before both.
    if (changeReport(prev, next)) {
      const now = Date.now();
      if (!reportBase.current || now - lastChangeAt.current > SAME_CHANGE_MS) reportBase.current = prev;
      lastChangeAt.current = now;
      setReport(changeReport(reportBase.current, next));
    }
    const diff = diffJobs(prev, next);
    if (!diff.size) return;
    if (root.current) {
      flipState.current = Flip.getState(root.current.querySelectorAll(".board-job"));
      flipTop.current = timelineOf(root.current)?.getBoundingClientRect().top ?? 0;
    }
    // Marks still showing from a change a moment ago stay; "new" wins over "moved".
    setChanges((current) => {
      const merged = new Map(current);
      for (const [id, change] of diff) if (merged.get(id) !== "new") merged.set(id, change);
      return merged;
    });
    clearTimeout(highlightTimer.current);
    highlightTimer.current = setTimeout(() => setChanges(new Map()), HIGHLIGHT_MS);
  }, []);
  useEffect(() => () => clearTimeout(highlightTimer.current), []);

  // "Agent's view": the same day drawn from exactly what the agent's tools receive.
  // Only for roles with whole-board access (the lead); off by default.
  // The day, the "Agent's view" switch and the assistant's highlight live in a shared store,
  // so the workshop agent's frontend tools can move the board too.
  const view = useBoardView();
  const canAgentView = useAgentViewAccess();
  const agentView = view.agentView && canAgentView;
  const { plan, current, error, signedOut, staleSince, retry, sample, switchSample } = useBoard(
    beforeChange,
    agentView ? "agent" : "board",
    view.day,
  );
  const today = workshopNow().day;
  const viewDay = view.day ?? today;

  // The assistant's highlight fades after 15 seconds, wherever the board was when it was set.
  const focus = view.focus;
  useEffect(() => {
    if (!focus) return;
    const t = setTimeout(() => boardView.clearFocus(), Math.max(0, focus.at + FOCUS_MS - Date.now()));
    return () => clearTimeout(t);
  }, [focus]);

  // Once the focused day is on screen, bring the first focused job (or the lift) into view.
  const scrolledFor = useRef(0);
  useEffect(() => {
    const el = root.current;
    if (!focus || !current || !el || scrolledFor.current === focus.at) return;
    const target =
      focus.jobIds.map((id) => el.querySelector(`[data-flip-id="${CSS.escape(id)}"]`)).find(Boolean) ??
      (focus.liftId ? el.querySelector(`[data-lift-id="${CSS.escape(focus.liftId)}"]`) : null);
    if (!target) return;
    scrolledFor.current = focus.at;
    target.scrollIntoView({ block: "nearest", inline: "center", behavior: reducedMotion.current ? "auto" : "smooth" });
  }, [focus, current, plan]);

  // Reduced motion: no glide, only the highlight. The context reverts this on unmount.
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: reduce)", () => {
      reducedMotion.current = true;
      return () => {
        reducedMotion.current = false;
      };
    });
  });

  // After the new plan is in the DOM (before paint), glide each block from its old place.
  useGSAP(
    () => {
      const state = flipState.current;
      flipState.current = null;
      if (!state || !root.current || reducedMotion.current) return;
      // The "What changed" strip can appear (or change height) with the same plan and push
      // the whole timeline down. That isn't a move: measure the new places as if the
      // timeline hadn't shifted, so only the jobs that really moved glide.
      const timeline = timelineOf(root.current);
      const shift = timeline ? timeline.getBoundingClientRect().top - flipTop.current : 0;
      if (shift) gsap.set(timeline, { y: -shift });
      Flip.from(state, {
        targets: root.current.querySelectorAll(".board-job"),
        duration: 0.85,
        ease: "power2.inOut",
        stagger: 0.06,
        zIndex: 30,
        onEnter: (els) => gsap.fromTo(els, { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, duration: 0.4, delay: 0.5, ease: "power2.out" }),
      });
      if (shift) gsap.set(timeline, { clearProps: "transform" });
    },
    { dependencies: [plan], scope: root },
  );

  if (!plan) {
    const state = signedOut ? <BoardSignedOut /> : error ? <BoardError message={error} onRetry={retry} /> : <BoardSkeleton />;
    if (!agentView) return state;
    // The toolbar needs a plan, so keep a way back while the agent's view loads or fails.
    return (
      <div className="flex flex-col gap-2">
        {state}
        <Button variant="ghost" size="sm" className="self-start" onClick={() => boardView.setAgentView(false)}>
          Back to the normal board
        </Button>
      </div>
    );
  }

  // What a screen reader hears when a re-plan lands. It lives in one region that stays in the
  // DOM, so it is read once when the text changes; polls with the same plan leave it alone.
  const announcement = report ? changeSummary(report, plan, needsNewTime(plan)) : "";
  const shownFocus = current ? focus : null;
  const focusNote = shownFocus ? focusSummary(shownFocus, plan) : "";
  const dayFailed = !current && Boolean(error);

  return (
    <TooltipProvider delay={150}>
      <section ref={root} aria-labelledby="board-day" className="min-w-0 rounded-xl border bg-card text-card-foreground shadow-xs">
        {/* role="status" is already a polite live region: no aria-live on top. */}
        <p role="status" aria-atomic="true" className="sr-only">
          {announcement}
        </p>
        <p role="status" aria-atomic="true" className="sr-only">
          {focusNote}
        </p>
        <Toolbar
          plan={plan}
          current={current}
          stale={Boolean(error)}
          signedOut={signedOut}
          sample={sample}
          onSample={switchSample}
          agentView={canAgentView && !sample ? { on: agentView, set: boardView.setAgentView } : null}
          day={sample ? null : { shown: current ? plan.day : viewDay, today, failed: dayFailed }}
        />
        {dayFailed ? (
          <BoardDayError
            day={longDay(viewDay)}
            message={error!}
            signedOut={signedOut}
            onRetry={retry}
            onToday={viewDay === today ? null : () => boardView.setDay(null)}
          />
        ) : (
          <>
            {current && error && !sample && <StaleNotice since={staleSince} signedOut={signedOut} onRetry={retry} />}
            {current &&
              (report ? (
                <ChangeStrip
                  report={report}
                  plan={plan}
                  stuck={needsNewTime(plan)}
                  onDismiss={() => {
                    setReport(null);
                    setRestored(false);
                  }}
                />
              ) : (
                restored && <RestoredChangeStrip onDismiss={() => setRestored(false)} />
              ))}
            {agentView && <AgentViewBanner plan={plan} />}
            {/* Another day is loading: the last day stays, dimmed, so the board never goes blank. */}
            <div aria-busy={!current} className={cn("transition-opacity duration-200", !current && "pointer-events-none opacity-45")}>
              <Timeline plan={plan} changes={changes} focus={shownFocus} />
              <Legend plan={plan} />
            </div>
          </>
        )}
      </section>
    </TooltipProvider>
  );
}

/** What a screen reader hears when the assistant shows something on the board. */
function focusSummary(focus: BoardFocus, plan: ViewPlan) {
  const jobs = focus.jobIds.filter((id) => plan.jobs.some((j) => j.id === id));
  const lift = focus.liftId ? plan.lifts.find((l) => l.id === focus.liftId)?.name : undefined;
  const what = [...jobs, ...(lift ? [lift] : [])];
  return what.length ? `Shown by the assistant: ${what.join(", ")}.` : "";
}

/** Previous day · Today · next day. "Today" is stored as null, so it follows the clock. */
function DaySwitcher({ shown, today }: { shown: string; today: string }) {
  const go = (d: string) => boardView.setDay(d === today ? null : d);
  const prev = addDays(shown, -1);
  const next = addDays(shown, 1);
  return (
    <div role="group" aria-label="Choose the day" className="flex items-center gap-0.5">
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={`Previous day, ${longDay(prev)}`}
        onClick={() => go(prev)}
        className="max-sm:size-11"
      >
        <ChevronLeft aria-hidden />
      </Button>
      <Button
        variant="outline"
        size="xs"
        disabled={shown === today}
        onClick={() => go(today)}
        className="max-sm:h-11 max-sm:px-3 max-sm:text-sm"
      >
        Today
      </Button>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={`Next day, ${longDay(next)}`}
        onClick={() => go(next)}
        className="max-sm:size-11"
      >
        <ChevronRight aria-hidden />
      </Button>
    </div>
  );
}

function Toolbar({
  plan,
  current,
  stale,
  signedOut,
  sample,
  onSample,
  agentView,
  day,
}: {
  plan: ViewPlan;
  /** False while another day loads (or failed to): the plan is the last day's. */
  current: boolean;
  stale: boolean;
  signedOut: boolean;
  sample: SampleName | null;
  onSample: (s: SampleName) => void;
  /** The "Agent's view" switch, or null when this user may not use it. */
  agentView: { on: boolean; set: (on: boolean) => void } | null;
  /** The day switcher, or null on sample data (one fixed day). */
  day: { shown: string; today: string; failed: boolean } | null;
}) {
  const shownDay = day?.shown ?? plan.day;
  const waiting = plan.jobs.filter((j) => j.status === "waiting_parts").length;
  const out = plan.lifts.filter((l) => activeOutage(plan, l.id)).length;
  const stuck = needsNewTime(plan).length;
  const counts = !current ? (
    <p className="flex items-center gap-1.5 text-sm text-foreground/70">
      {day?.failed ? (
        <>Couldn&apos;t load this day.</>
      ) : (
        <>
          <LoaderCircle className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
          Loading {longDay(shownDay)}…
        </>
      )}
    </p>
  ) : (
    <p className="text-sm text-foreground/70">
      {/* The empty state lives here, not in a box above the lifts: a box pushed the last lift
          below the 720 px demo screen (mechanic panel, or the Agent's view banner, open). */}
      {plan.jobs.length === 0 ? (
        <span className="font-medium text-foreground">
          <CalendarX2 className="inline size-3.5 align-[-2px]" aria-hidden /> No jobs this day
        </span>
      ) : (
        <>
          {plan.jobs.length} {plan.jobs.length === 1 ? "job" : "jobs"}
        </>
      )}
      {waiting > 0 && <> · {waiting} waiting for parts</>}
      {out > 0 && (
        <span className="font-medium text-red-700 dark:text-red-400">
          {" "}
          · <Ban className="inline size-3.5 align-[-2px]" aria-hidden /> {out} {out === 1 ? "lift" : "lifts"} out of service
        </span>
      )}
      {stuck > 0 && (
        <span className="font-medium text-red-700 dark:text-red-400">
          {" "}
          · <CalendarX2 className="inline size-3.5 align-[-2px]" aria-hidden /> {stuck} {stuck === 1 ? "needs" : "need"} a new
          time
        </span>
      )}
    </p>
  );

  return (
    // Two lines at most: the day and the switches, then the counts across the full width.
    // (Beside the day, the counts after a re-plan wrapped into a narrow column: three lines.)
    <div className="border-b px-4 py-1.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <div className="mr-auto flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <h2 id="board-day" tabIndex={-1} className="font-semibold">
            <span className="sr-only">Workshop board, </span>
            {longDay(shownDay)}
            {day && shownDay === day.today && <span className="ml-1.5 font-normal text-foreground/70">· Today</span>}
          </h2>
          {day && <DaySwitcher shown={shownDay} today={day.today} />}
        </div>
        {sample && (
          <div className="flex items-center gap-2 text-xs">
            <span className="text-muted-foreground">Sample data</span>
            <div role="group" aria-label="Sample day" className="inline-flex rounded-md border p-0.5">
              {(["before", "after"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  data-sample={s}
                  aria-pressed={sample === s}
                  onClick={() => onSample(s)}
                  className={cn(
                    "rounded-sm px-2 py-1 font-medium transition-colors",
                    sample === s ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
                  )}
                >
                  {s === "before" ? "Before re-plan" : "After re-plan"}
                </button>
              ))}
            </div>
          </div>
        )}
        {agentView && (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant={agentView.on ? "default" : "outline"}
                  size="xs"
                  aria-pressed={agentView.on}
                  onClick={() => agentView.set(!agentView.on)}
                  className={cn(
                    "max-sm:h-11 max-sm:px-3 max-sm:text-sm",
                    agentView.on && "bg-emerald-700 text-white hover:bg-emerald-700/90 dark:bg-emerald-600",
                  )}
                />
              }
            >
              <Bot data-icon="inline-start" aria-hidden />
              Agent&apos;s view
            </TooltipTrigger>
            <TooltipContent side="bottom">Exactly what the agent&apos;s tools receive</TooltipContent>
          </Tooltip>
        )}
        {!sample &&
          // The notice under the toolbar says why and offers the way back (retry or sign in).
          (stale || signedOut ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 dark:text-amber-400">
              <WifiOff className="size-3.5" aria-hidden /> Not live
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs text-foreground/70">
              <span aria-hidden className="size-2 rounded-full bg-emerald-600" />
              Live
            </span>
          ))}
      </div>
      {counts}
    </div>
  );
}

/**
 * A poll failed after a good one: the last plan stays on screen, and this says how old
 * it is. It goes away by itself as soon as a poll works again.
 */
function StaleNotice({ since, signedOut, onRetry }: { since: Date | null; signedOut: boolean; onRetry: () => void }) {
  const from = since ? `, showing the plan from ${clock(since)}` : "";
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-amber-500/30 bg-amber-50/70 px-4 py-1.5 text-xs dark:bg-amber-950/30"
    >
      <p className="flex min-w-0 flex-1 items-center gap-1.5 text-amber-900 dark:text-amber-200">
        {signedOut ? <LogIn className="size-3.5 shrink-0" aria-hidden /> : <WifiOff className="size-3.5 shrink-0" aria-hidden />}
        {signedOut ? `You've been signed out${from}.` : `Couldn't refresh${from}.`}
      </p>
      {signedOut ? (
        <a
          href={SIGN_IN_HREF}
          className="rounded-sm font-medium text-amber-900 underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 dark:text-amber-200"
        >
          Sign in again
        </a>
      ) : (
        <Button variant="ghost" size="xs" onClick={onRetry} className="text-amber-900 dark:text-amber-200 max-sm:h-11">
          <RotateCw data-icon="inline-start" aria-hidden />
          Try again
        </Button>
      )}
    </div>
  );
}

function useNowMinute(day: string) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => {
      const n = workshopNow();
      setNow(n.day === day && n.min >= DAY_START && n.min <= DAY_END ? n.min : null);
    };
    tick();
    const t = setInterval(tick, 30_000);
    return () => clearInterval(t);
  }, [day]);
  return now;
}

function Timeline({
  plan,
  changes,
  focus,
}: {
  plan: ViewPlan;
  changes: Map<string, "moved" | "new">;
  /** What the assistant asked to show: those jobs (or that lift) get a ring for 15 seconds. */
  focus: BoardFocus | null;
}) {
  const now = useNowMinute(plan.day);
  const placed = plan.jobs.filter(isPlaced);
  const unplaced = plan.jobs.filter((j) => !isPlaced(j));

  return (
    <div className="px-3 pt-1 pb-3 sm:px-4" data-board-timeline>
      {/* Scrolls sideways inside the board on narrow screens, never the page. */}
      <div className="overflow-x-auto overscroll-x-contain pb-1 [scrollbar-color:var(--color-border)_transparent] [scrollbar-width:thin]">
        <div className="min-w-[46rem] sm:min-w-[34rem]">
          {/* Time axis */}
          <div className="flex" aria-hidden>
            <div className="sticky left-0 z-20 w-20 shrink-0 bg-card sm:w-28" />
            {/* 12 px labels need ~3rem per hour: below that (the demo screen with the chat open)
                only every other hour is labelled, so neighbours never touch. The grid keeps every hour. */}
            <div className="@container relative mb-0.5 h-4 flex-1 text-xs leading-4 font-medium tabular-nums text-foreground/70">
              {HOURS.map((h, i) => (
                <span
                  key={h}
                  className={cn(
                    "absolute",
                    i === 0 ? "" : i === HOURS.length - 1 ? "-translate-x-full" : "-translate-x-1/2",
                    i % 2 === 1 && "hidden @[36rem]:inline",
                  )}
                  style={{ left: `${pct(h * 60)}%` }}
                >
                  {String(h).padStart(2, "0")}:00
                </span>
              ))}
            </div>
          </div>

          {/* Short screens: 4 px between rows, so after a re-plan the strip and all 4 lifts fit in 720 px. */}
          <div className="space-y-2 [@media(max-height:820px)_and_(min-width:640px)]:space-y-1">
            {plan.lifts.map((lift) => {
              const outage = activeOutage(plan, lift.id);
              // In start-time order, so Tab walks each lift from morning to evening.
              const jobs = placed.filter((j) => j.liftId === lift.id).sort((a, b) => toMin(a.start!) - toMin(b.start!));
              const kind = LIFT_KIND[lift.kind] ?? lift.kind;
              const liftFocused = focus?.liftId === lift.id;
              // One label for the row ("Lift 2, two-post lift, out of service until Thu 10 Dec: ..."),
              // so a screen reader says which lift a job is on; the visible labels repeat it and are hidden.
              const label = [
                lift.name,
                kind.toLowerCase(),
                outage ? `out of service until ${shortDay(outage.untilDay)}: ${outage.reason}` : null,
                liftFocused ? "shown by the assistant" : null,
                jobs.length === 0 ? "no jobs" : `${jobs.length} ${jobs.length === 1 ? "job" : "jobs"}`,
              ]
                .filter(Boolean)
                .join(", ");
              return (
                <div key={lift.id} role="group" aria-label={label} data-lift-id={lift.id} className="flex items-stretch">
                  <div aria-hidden className="sticky left-0 z-20 flex w-20 shrink-0 flex-col justify-center bg-card pr-2 sm:w-28">
                    <p className="text-sm font-semibold">{lift.name}</p>
                    {liftFocused ? (
                      <p className="inline-flex items-center gap-1 text-xs leading-tight font-semibold text-sky-800 dark:text-sky-300">
                        <Bot className="size-3 shrink-0" aria-hidden />
                        Shown by the assistant
                      </p>
                    ) : (
                      <p className="text-xs leading-tight text-foreground/70">{kind}</p>
                    )}
                  </div>
                  <div
                    className={cn(
                      "relative flex-1 rounded-lg border transition-shadow duration-300",
                      // Inset: the timeline scrolls sideways, so a ring outside the row would be clipped.
                      liftFocused && "border-sky-600 ring-3 ring-sky-600 ring-inset dark:border-sky-400 dark:ring-sky-400",
                      // The out-of-service row keeps h-28 on short screens too: its jobs sit below the
                      // red band and also carry the "Needs a new time" badge, and at h-22 their work
                      // line collapsed to nothing.
                      outage
                        ? "h-28 border-destructive/40 bg-destructive/5"
                        : "h-21 bg-muted/40 [@media(max-height:820px)_and_(min-width:640px)]:h-16",
                    )}
                  >
                    {/* Hour grid */}
                    {HOURS.slice(1, -1).map((h) => (
                      <span key={h} aria-hidden className="absolute inset-y-0 w-px bg-border" style={{ left: `${pct(h * 60)}%` }} />
                    ))}
                    {outage && (
                      <>
                        <span
                          aria-hidden
                          className="absolute inset-0 rounded-lg text-destructive opacity-[0.12]"
                          style={{ backgroundImage: "repeating-linear-gradient(135deg, currentColor 0 2px, transparent 2px 11px)" }}
                        />
                        <p aria-hidden className="absolute inset-x-0 top-0 flex h-6 items-center gap-1.5 truncate rounded-t-lg border-b border-red-600/30 bg-red-100 px-2 text-xs font-semibold text-red-800 dark:bg-red-950/70 dark:text-red-300">
                          <Ban className="size-3.5 shrink-0" aria-hidden />
                          Out of service until {shortDay(outage.untilDay)}
                          <span className="truncate font-normal">· {outage.reason}</span>
                        </p>
                      </>
                    )}
                    {now !== null && (
                      <span aria-hidden className="absolute inset-y-0 z-[5] w-0.5 -translate-x-1/2 bg-red-500/80" style={{ left: `${pct(now)}%` }} />
                    )}
                    {jobs.map((j) => (
                      <JobBlock
                        key={j.id}
                        job={j}
                        plan={plan}
                        change={changes.get(j.id)}
                        blocked={Boolean(outage)}
                        focused={Boolean(focus?.jobIds.includes(j.id))}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {unplaced.length > 0 && (
        <div className="mt-4 border-t pt-3">
          <p className="mb-2 text-xs font-medium text-foreground/70">Not on a lift yet</p>
          <ul className="flex flex-wrap gap-2">
            {unplaced.map((j) => (
              <li key={j.id} className="inline-flex items-center gap-1.5 rounded-md border bg-muted/40 px-2 py-1 text-xs">
                <span className="font-medium">{j.vehicle}</span>
                <span className="text-foreground/70">· {j.work}</span>
                {j.status === "waiting_parts" && <PackageOpen className="size-3.5 text-amber-700 dark:text-amber-400" aria-label="Waiting for parts" />}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Legend({ plan }: { plan: ViewPlan }) {
  if (!plan.mechanics.length) return null;
  // Named only on days that have them. With both, the 1152x720 board (chat open) has ~600 px for
  // 5 mechanics and 3 keys: 8 px gaps, 4 px inside each item and 8 px dots keep it on one line,
  // with room for a classic Windows scrollbar.
  const working = plan.jobs.some((j) => j.status === "in_progress");
  const done = plan.jobs.some((j) => j.status === "done");
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 border-t px-4 py-2 text-xs text-foreground/70">
      {plan.mechanics.map((m) => (
        <span key={m.id} className="inline-flex items-center gap-1">
          <span aria-hidden className={cn("size-2 rounded-full", mechanicAccent(plan, m.id))} />
          {m.name}
        </span>
      ))}
      <span className="inline-flex items-center gap-1 sm:ml-auto">
        <PackageOpen className="size-3.5 text-amber-700 dark:text-amber-400" aria-hidden /> Waiting for parts
      </span>
      {/* The same chips as on the job blocks. */}
      {working && (
        <span className="inline-flex items-center gap-1">
          <span aria-hidden className="inline-flex rounded-sm bg-sky-100 p-0.5 text-sky-900 dark:bg-sky-500/20 dark:text-sky-200">
            <Wrench className="size-3" />
          </span>
          In progress
        </span>
      )}
      {done && (
        <span className="inline-flex items-center gap-1">
          <span aria-hidden className="inline-flex rounded-sm bg-emerald-100 p-0.5 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200">
            <Check className="size-3" />
          </span>
          Done
        </span>
      )}
    </div>
  );
}
