"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, ArrowRightLeft, Ban, CalendarX2, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UndoReplan, useCanUndo } from "@/components/workshop-tool-cards";
import { type ChangeReport, type ViewJob, type ViewPlan, liftShort, shortDay } from "./model";

/** "Dacia Sandero 2018" -> "Dacia Sandero": the year adds nothing from the back of the room. */
const car = (j: ViewJob) => j.vehicle.replace(/\s+\d{4}$/, "");

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "5 jobs moved", "Lift 2 out until Thu 10 Dec": the strip's first line, as parts. */
function headlineParts(report: ChangeReport, plan: ViewPlan) {
  const lift = (id: string) => plan.lifts.find((l) => l.id === id)?.name ?? id;
  return [
    report.moved.length > 0 && plural(report.moved.length, "job moved", "jobs moved"),
    report.added.length > 0 && plural(report.added.length, "new job", "new jobs"),
    report.leftToday.length > 0 && `${plural(report.leftToday.length, "job", "jobs")} off today`,
    ...report.newOutages.map((o) => `${lift(o.liftId)} out until ${shortDay(o.untilDay)}`),
  ].filter(Boolean) as string[];
}

/**
 * One sentence for screen readers when a re-plan lands: the headline and the jobs that
 * still need a new time. The board reads it out once, from a live region that stays put.
 */
export function changeSummary(report: ChangeReport, plan: ViewPlan, stuck: ViewJob[]) {
  const parts = [`What changed: ${headlineParts(report, plan).join(", ")}.`];
  if (stuck.length > 0) {
    parts.push(`${plural(stuck.length, "job needs", "jobs need")} a new time: ${stuck.map((j) => `${car(j)} (${j.id})`).join(", ")}.`);
  }
  return parts.join(" ");
}

/** GET /api/proposals/last-applied: the change the strip's Undo would reverse. */
interface LastApplied {
  proposalId: string;
  kind: "replan" | "end_outage" | "part_order";
  summary: string;
  appliedAt: string;
  undoable: boolean;
  undoneAt: string | null;
}

/**
 * When part of the strip leaves the page while it holds keyboard focus (the "Undone…" line
 * after an Undo, which the board's next poll removes; or Dismiss), the browser drops focus to
 * <body>. This hands it to the board's day heading instead, so a keyboard or screen-reader user
 * keeps their place. Focus that is elsewhere (the chat, another control) is left alone.
 */
function useFocusFallback<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  // A layout effect's cleanup runs before React removes the DOM nodes, so focus is still inside.
  useLayoutEffect(() => {
    const node = ref.current;
    return () => {
      if (!node?.contains(document.activeElement)) return;
      queueMicrotask(() => {
        // By now the nodes are gone; move focus only if it really fell to <body>.
        if (document.activeElement && document.activeElement !== document.body) return;
        document.getElementById("board-day")?.focus({ preventScroll: true });
      });
    };
  }, []);
  return ref;
}

/** A wrapper that hands focus to the day heading when it unmounts holding it (see useFocusFallback). */
function FocusFallback({ className, children }: { className?: string; children: React.ReactNode }) {
  const ref = useFocusFallback<HTMLDivElement>();
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

/**
 * A board change counts as the last applied proposal if it landed within this long of it.
 * The board sees a re-plan on its next poll (4 s), a little later after a failed poll; a
 * change much later than the proposal is something else (a new booking, a status).
 */
const SAME_CHANGE_MS = 3 * 60_000;

/** The last applied proposal, read again for every new change the strip shows. Null on any failure: no Undo. */
function useUndoFor(report: ChangeReport, enabled: boolean) {
  const [last, setLast] = useState<LastApplied | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    fetch("/api/proposals/last-applied", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((body: { proposal?: LastApplied | null } | null) => {
        if (alive) setLast(body?.proposal ?? null);
      })
      .catch(() => {
        if (alive) setLast(null);
      });
    return () => {
      alive = false;
    };
  }, [report.at, enabled]);
  if (!enabled || !last?.undoable || last.kind === "part_order") return null;
  return Math.abs(report.at - Date.parse(last.appliedAt)) <= SAME_CHANGE_MS ? last : null;
}

/**
 * "What changed": a compact summary of the last re-plan. It stays until dismissed
 * or until the next change replaces it, so the speaker can talk over it.
 */
export function ChangeStrip({
  report,
  plan,
  stuck,
  onDismiss,
}: {
  report: ChangeReport;
  plan: ViewPlan;
  /** Jobs still on a lift that's out of service today. */
  stuck: ViewJob[];
  onDismiss: () => void;
}) {
  const mechanic = (id: string | null) => plan.mechanics.find((m) => m.id === id)?.name ?? "no mechanic";
  /** "09:00 L2", the day first when it changed. */
  const slot = (day: string | null, start: string | null, liftId: string | null) =>
    start && liftId ? `${day ? `${shortDay(day)} ` : ""}${start} ${liftShort(plan, liftId)}` : "not on a lift";
  const headline = headlineParts(report, plan);
  // Undo, for the lead, when this change is the re-plan the server says can still be undone.
  const canUndo = useCanUndo();
  const undoable = useUndoFor(report, canUndo);
  const undoId = undoable?.proposalId;
  // While the Undo confirm or a refusal shows, it takes the moved-jobs list's place, so the
  // strip doesn't grow and the board still fits the 720 px demo screen.
  const [undoActive, setUndoActive] = useState(false);
  const showList = !(undoId && undoActive);
  const sectionRef = useFocusFallback<HTMLElement>();

  return (
    // Not a live region itself: it appears together with its text, which screen readers often
    // skip. The board announces changeSummary() from a region that is always there.
    <section
      ref={sectionRef}
      aria-label="What changed"
      className="@container border-b border-amber-500/30 bg-amber-50/70 px-4 py-1 dark:bg-amber-950/30"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 hidden size-7 shrink-0 place-items-center rounded-md bg-amber-500/20 text-amber-800 @2xl:grid dark:text-amber-300">
          <ArrowRightLeft className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="text-sm leading-[1.3] font-semibold">
              <span className="text-amber-900 dark:text-amber-300">What changed</span>{" "}
              <span className="font-medium">{headline.join(" · ")}</span>
            </p>
            {undoable && (
              // Thumb-sized (44 px) Undo and confirm buttons on a phone; compact on the laptop.
              // The strip can stay while its Undo goes (the undo itself is the next change it
              // shows), so the Undo has its own focus fallback.
              <FocusFallback className="contents max-sm:[&_button]:h-11 max-sm:[&_button]:px-3.5">
                <UndoReplan
                  key={undoable.proposalId}
                  proposalId={undoable.proposalId}
                  endOutage={undoable.kind === "end_outage"}
                  compact
                  onActiveChange={setUndoActive}
                />
              </FocusFallback>
            )}
          </div>

          {showList && (report.moved.length > 0 || report.added.length > 0 || report.leftToday.length > 0) && (
            // As many ~250 px columns as fit: two at the demo zoom with the chat open, so the
            // strip doesn't push the lifts off the screen. One column on a phone. Tight vertical
            // spacing for the same reason: 5 moves on the 720 px demo screen still show the last lift,
            // with the Agent's view banner open too. 14 px text on an 18 px line: still one item per line.
            <ul className="mt-0.5 grid grid-cols-[repeat(auto-fill,minmax(min(15.5rem,100%),1fr))] gap-x-4 text-sm leading-[1.3]">
              {report.moved.map(({ job, from }) => {
                const otherDay = from.day !== job.day;
                const before = slot(otherDay ? from.day : null, from.start, from.liftId);
                const after = slot(otherDay ? job.day : null, job.start, job.liftId);
                // Same place and time, another mechanic: say who instead.
                const [was, now] = before === after ? [mechanic(from.mechanicId), mechanic(job.mechanicId)] : [before, after];
                return (
                  <li key={job.id} className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate font-medium">{car(job)}</span>
                    <span className="shrink-0 text-foreground/60" aria-hidden>·</span>
                    <span className="flex shrink-0 items-center gap-1 tabular-nums">
                      <span className="text-foreground/70 line-through decoration-foreground/40">{was}</span>
                      <ArrowRight className="size-4 text-amber-800 dark:text-amber-400" aria-label="to" />
                      <span className="font-semibold">{now}</span>
                    </span>
                  </li>
                );
              })}
              {report.added.map((job) => (
                <li key={job.id} className="flex min-w-0 items-center gap-1.5">
                  <Sparkles className="size-3.5 shrink-0 text-amber-800 dark:text-amber-400" aria-hidden />
                  <span className="truncate font-medium">{car(job)}</span>
                  <span className="shrink-0 text-foreground/70 tabular-nums">
                    · new, {job.start ?? "no time yet"} {job.liftId ? liftShort(plan, job.liftId) : ""}
                  </span>
                </li>
              ))}
              {report.leftToday.map((job) => (
                <li key={job.id} className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate font-medium">{car(job)}</span>
                  <span className="shrink-0 text-foreground/70 tabular-nums">
                    · {slot(null, job.start, job.liftId)} → off today
                  </span>
                </li>
              ))}
            </ul>
          )}

          {stuck.length > 0 && (
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm leading-[1.3] font-semibold text-red-700 dark:text-red-400">
              <CalendarX2 className="size-4 shrink-0" aria-hidden />
              {plural(stuck.length, "job needs", "jobs need")} a new time:
              <span className="font-medium">{stuck.map((j) => `${car(j)} (${j.id})`).join(", ")}</span>
            </p>
          )}
          {report.newOutages.length > 0 && stuck.length === 0 && (
            <p className="mt-0.5 flex items-center gap-1.5 text-sm leading-[1.3] text-foreground/70">
              <Ban className="size-3.5 shrink-0" aria-hidden /> Every job on the broken lift has a new place.
            </p>
          )}
        </div>
        <Button variant="ghost" size="icon-sm" onClick={onDismiss} aria-label="Dismiss what changed" className="-mt-0.5 -mr-1.5 shrink-0 max-sm:size-11">
          <X />
        </Button>
      </div>
    </section>
  );
}

/**
 * After a reload the board has no "before" to compare with, so a re-plan applied a moment
 * ago would lose its strip and its Undo. This brings back the short version: the proposal's
 * own summary and Undo, while it can still be undone. Older changes stay hidden.
 */
const RESTORE_MS = 30 * 60_000;

/**
 * The newest proposal that can still be undone, read once on load, if it is recent. After the
 * lead undid the latest re-plan, that is the one before it.
 */
function useRestorable(enabled: boolean) {
  const [last, setLast] = useState<LastApplied | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    fetch("/api/proposals/last-applied", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((body: { undoable?: LastApplied | null } | null) => {
        const p = body?.undoable;
        // Clock skew of a minute or so between the server and this laptop is fine.
        const age = p ? Date.now() - Date.parse(p.appliedAt) : NaN;
        if (alive) setLast(p && age >= -60_000 && age <= RESTORE_MS ? p : null);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [enabled]);
  return enabled && last?.undoable && last.kind !== "part_order" ? last : null;
}

/** "What changed" for the lead after a reload: the last re-plan's summary and its Undo. */
export function RestoredChangeStrip({ onDismiss }: { onDismiss: () => void }) {
  const canUndo = useCanUndo();
  const last = useRestorable(canUndo);
  if (!last) return null;
  return <RestoredStrip last={last} onDismiss={onDismiss} />;
}

function RestoredStrip({ last, onDismiss }: { last: LastApplied; onDismiss: () => void }) {
  const ref = useFocusFallback<HTMLElement>();
  return (
    <section
      ref={ref}
      aria-label="What changed"
      className="@container border-b border-amber-500/30 bg-amber-50/70 px-4 py-1 dark:bg-amber-950/30"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 hidden size-7 shrink-0 place-items-center rounded-md bg-amber-500/20 text-amber-800 @2xl:grid dark:text-amber-300">
          <ArrowRightLeft className="size-4" aria-hidden />
        </span>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 pt-1 max-sm:pt-2.5">
          <p className="min-w-0 text-sm leading-[1.3] font-semibold">
            <span className="text-amber-900 dark:text-amber-300">What changed</span>{" "}
            <span className="font-medium">{last.summary}</span>
          </p>
          <div className="contents max-sm:[&_button]:h-11 max-sm:[&_button]:px-3.5">
            <UndoReplan key={last.proposalId} proposalId={last.proposalId} endOutage={last.kind === "end_outage"} compact />
          </div>
        </div>
        <Button variant="ghost" size="icon-sm" onClick={onDismiss} aria-label="Dismiss what changed" className="-mt-0.5 -mr-1.5 shrink-0 max-sm:size-11">
          <X />
        </Button>
      </div>
    </section>
  );
}
