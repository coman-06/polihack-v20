"use client";

import { ArrowRight, ArrowRightLeft, Ban, CalendarX2, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { type BoardJob, type ChangeReport, type Plan, liftShort, shortDay } from "./model";

/** "Dacia Sandero 2018" -> "Dacia Sandero": the year adds nothing from the back of the room. */
const car = (j: BoardJob) => j.vehicle.replace(/\s+\d{4}$/, "");

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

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
  plan: Plan;
  /** Jobs still on a lift that's out of service today. */
  stuck: BoardJob[];
  onDismiss: () => void;
}) {
  const lift = (id: string) => plan.lifts.find((l) => l.id === id)?.name ?? id;
  const headline = [
    report.moved.length > 0 && plural(report.moved.length, "job moved", "jobs moved"),
    report.added.length > 0 && plural(report.added.length, "new job", "new jobs"),
    report.leftToday.length > 0 && `${plural(report.leftToday.length, "job", "jobs")} off today`,
    ...report.newOutages.map((o) => `${lift(o.liftId)} out until ${shortDay(o.untilDay)}`),
  ].filter(Boolean) as string[];

  return (
    <section
      aria-label="What changed"
      aria-live="polite"
      className="@container border-b border-amber-500/30 bg-amber-50/70 px-4 py-3 dark:bg-amber-950/30"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md bg-amber-500/20 text-amber-800 dark:text-amber-300">
          <ArrowRightLeft className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">
            <span className="mr-1.5 text-amber-800 dark:text-amber-300">What changed</span>
            <span className="font-medium">{headline.join(" · ")}</span>
          </p>

          {(report.moved.length > 0 || report.added.length > 0 || report.leftToday.length > 0) && (
            <ul className="mt-1.5 grid gap-x-6 gap-y-0.5 text-sm @2xl:grid-cols-2 @5xl:grid-cols-3">
              {report.moved.map(({ job, from }) => (
                <li key={job.id} className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate font-medium">{car(job)}</span>
                  <span className="shrink-0 text-muted-foreground">·</span>
                  <span className="flex shrink-0 items-center gap-1 tabular-nums">
                    <span className="text-muted-foreground line-through decoration-muted-foreground/50">
                      {from.day !== job.day && `${shortDay(from.day)} `}
                      {from.start} {liftShort(plan, from.liftId)}
                    </span>
                    <ArrowRight className="size-3.5 text-amber-700 dark:text-amber-400" aria-label="to" />
                    <span className="font-medium">
                      {from.day !== job.day && `${shortDay(job.day)} `}
                      {job.start} {liftShort(plan, job.liftId)}
                    </span>
                  </span>
                </li>
              ))}
              {report.added.map((job) => (
                <li key={job.id} className="flex min-w-0 items-center gap-1.5">
                  <Sparkles className="size-3.5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden />
                  <span className="truncate font-medium">{car(job)}</span>
                  <span className="shrink-0 text-muted-foreground tabular-nums">
                    · new, {job.start ?? "no time yet"} {job.liftId ? liftShort(plan, job.liftId) : ""}
                  </span>
                </li>
              ))}
              {report.leftToday.map((job) => (
                <li key={job.id} className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate font-medium">{car(job)}</span>
                  <span className="shrink-0 text-muted-foreground tabular-nums">
                    · {job.start} {liftShort(plan, job.liftId)} → another day
                  </span>
                </li>
              ))}
            </ul>
          )}

          {stuck.length > 0 && (
            <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm font-medium text-destructive">
              <CalendarX2 className="size-3.5 shrink-0" aria-hidden />
              {plural(stuck.length, "job needs", "jobs need")} a new time:
              <span className="font-normal">{stuck.map((j) => `${car(j)} (${j.id})`).join(", ")}</span>
            </p>
          )}
          {report.newOutages.length > 0 && stuck.length === 0 && (
            <p className="mt-1.5 flex items-center gap-1.5 text-sm text-muted-foreground">
              <Ban className="size-3.5 shrink-0" aria-hidden /> Every job on the broken lift has a new place.
            </p>
          )}
        </div>
        <Button variant="ghost" size="icon-sm" onClick={onDismiss} aria-label="Dismiss what changed" className="-mt-0.5 -mr-1.5 shrink-0">
          <X />
        </Button>
      </div>
    </section>
  );
}
