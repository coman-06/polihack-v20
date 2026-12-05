"use client";

import { ArrowRight, ArrowRightLeft, Ban, CalendarX2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { liftShort, type ViewPlan } from "@/components/board/model";
import { car, goneText, type MyChanges } from "./my-changes";

/**
 * "Your plan changed": which of the mechanic's own jobs a re-plan moved, from where to
 * where, and why. Stays until dismissed or replaced by the next change. Not a live region
 * itself: the panel reads `changes.summary` out from a status region that is always there.
 */
export function ChangesNotice({
  changes,
  plan,
  me,
  onDismiss,
}: {
  changes: MyChanges;
  plan: ViewPlan;
  /** The signed-in mechanic's id. */
  me: string;
  onDismiss: () => void;
}) {
  const mechanic = (id: string | null) => plan.mechanics.find((m) => m.id === id)?.name ?? "another mechanic";
  return (
    <section
      aria-label="Your plan changed"
      className="border-t border-amber-500/30 bg-amber-50/70 px-4 py-2 dark:bg-amber-950/30"
    >
      <div className="flex items-start gap-3">
        <ArrowRightLeft className="mt-0.5 size-4 shrink-0 text-amber-800 dark:text-amber-300" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">
            <span className="text-amber-900 dark:text-amber-300">Your plan changed</span>
            {changes.why.map((w) => (
              <span key={w} className="font-medium">
                {" "}
                · <Ban className="inline size-3.5 align-[-2px] text-red-700 dark:text-red-400" aria-hidden /> {w}
              </span>
            ))}
          </p>
          <ul className="mt-1 space-y-0.5 text-sm">
            {changes.lines.map((l) => (
              <li key={l.job.id} className="flex flex-wrap items-center gap-x-1.5">
                <span className="font-medium">
                  {l.job.id} {car(l.job)}
                </span>
                <span className="text-foreground/60" aria-hidden>
                  ·
                </span>
                {l.kind === "moved" ? (
                  <span className="flex items-center gap-1 tabular-nums">
                    <span className="text-foreground/70 line-through decoration-foreground/40">{l.was}</span>
                    <ArrowRight className="size-4 text-amber-800 dark:text-amber-400" aria-label="to" />
                    <span className="font-semibold">{l.now}</span>
                  </span>
                ) : l.kind === "yours" ? (
                  <span className="tabular-nums">
                    now yours, <span className="font-semibold">{l.job.start && l.job.liftId ? `${l.job.start} ${liftShort(plan, l.job.liftId)}` : "not on a lift yet"}</span>
                  </span>
                ) : l.kind === "stuck" ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-red-700 dark:text-red-400">
                    <CalendarX2 className="size-3.5 shrink-0" aria-hidden /> needs a new time
                  </span>
                ) : (
                  <span className="tabular-nums text-foreground/80">{goneText(l.to, plan, me, mechanic)}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onDismiss}
          aria-label="Dismiss your plan changes"
          className="-mt-0.5 -mr-1.5 shrink-0 max-sm:size-10"
        >
          <X />
        </Button>
      </div>
    </section>
  );
}
