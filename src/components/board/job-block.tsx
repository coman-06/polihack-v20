"use client";

import { ArrowRightLeft, Bot, CalendarX2, Check, PackageOpen, Sparkles, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { type ViewJob, type ViewPlan, mechanicAccent, pct, ron, statusLabel, toMin } from "./model";

interface Props {
  /** From /api/board, or from the agent's view: then there is no name or plate, only the reference. */
  job: ViewJob;
  plan: ViewPlan;
  /** "moved" or "new" for ~15 seconds after a re-plan lands. */
  change?: "moved" | "new";
  /** The job sits on a lift that is out of service today. */
  blocked?: boolean;
  /** The assistant asked to show this job ("show me J-107"): a ring and a label for ~15 seconds. */
  focused?: boolean;
}

export function JobBlock({ job, plan, change, blocked, focused }: Props) {
  const mechanic = plan.mechanics.find((m) => m.id === job.mechanicId);
  const lift = plan.lifts.find((l) => l.id === job.liftId);
  const left = pct(toMin(job.start!));
  const width = Math.max(pct(toMin(job.end!)) - left, 0.5);
  const waiting = job.status === "waiting_parts";
  const working = job.status === "in_progress";
  const done = job.status === "done";
  // Still drawn on a lift that's out of service: it can't happen here, it needs a new time.
  const stuck = Boolean(blocked) && !done;
  // Every status but "scheduled" is said in the block, not by colour alone (waiting for parts has its own badge).
  const said = waiting ? ", waiting for parts" : working ? ", in progress" : done ? ", done" : "";

  return (
    <Tooltip>
      <TooltipTrigger
        data-flip-id={job.id}
        aria-label={`${job.id}, ${job.vehicle}, ${job.work}, ${job.start} to ${job.end}${said}${stuck ? ", needs a new time" : ""}${change === "moved" ? ", moved" : change === "new" ? ", new" : ""}${focused ? ", shown by the assistant" : ""}`}
        className={cn(
          "board-job group @container absolute bottom-1.5 flex overflow-hidden rounded-md border bg-card text-left text-card-foreground shadow-xs",
          blocked ? "top-7.5" : "top-1.5",
          // The ring shows at once on focus (duration-0); the 700 ms fade is for the "moved" highlight.
          "outline-none focus-visible:ring-3 focus-visible:ring-ring/70 focus-visible:duration-0",
          "transition-[box-shadow,background-color,border-color] duration-700 ease-out",
          "hover:z-10 hover:shadow-md",
          waiting && "border-dashed border-amber-500/70 dark:border-amber-400/60",
          // Done: a quieter block (with a check in it), so the eye goes to the work still ahead.
          done && "bg-muted/70 text-foreground/75 dark:bg-muted/40",
          blocked && "border-destructive/70",
          // dark:border-destructive too, or a waiting job's dark:border-amber wins in dark mode.
          stuck && "border-2 border-dashed border-destructive bg-red-50 dark:border-destructive dark:bg-red-950/60",
          change && "z-10 border-amber-500 bg-amber-50 shadow-md ring-1 ring-amber-500 dark:border-amber-400 dark:bg-amber-950/60 dark:ring-amber-400",
          // Not colour alone: a thick ring with a gap, plus the "Shown" label inside the block.
          focused && "z-20 shadow-lg ring-3 ring-sky-600 ring-offset-2 ring-offset-card dark:ring-sky-400",
        )}
        style={{ left: `${left}%`, width: `${width}%` }}
      >
        {/* Short screens (h-16 rows): less padding and no gaps, so car, work and mechanic all fit unclipped. */}
        <span className="flex min-w-0 flex-1 flex-col justify-center gap-px px-2 py-1 text-xs leading-[1.3] [@media(max-height:820px)_and_(min-width:640px)]:gap-0 [@media(max-height:820px)_and_(min-width:640px)]:py-0.5">
          <span className="flex min-w-0 items-center gap-1">
            {(working || done) && (
              // Before the car, so it never truncates away: a wrench while someone works on it, a check when done.
              <span
                className={cn(
                  "inline-flex shrink-0 items-center rounded-sm p-0.5",
                  working
                    ? "bg-sky-100 text-sky-900 dark:bg-sky-500/20 dark:text-sky-200"
                    : "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200",
                )}
              >
                {working ? <Wrench className="size-3" aria-hidden /> : <Check className="size-3" aria-hidden />}
              </span>
            )}
            {waiting && !stuck && !change && (
              // Short screens: no room for a fourth line, so the Parts badge sits before the car, like
              // the other status icons, and the work line stays. While the Moved/New badge shows, it
              // gets the room. The block's aria-label already says "waiting for parts".
              <span className="hidden shrink-0 items-center rounded-sm bg-amber-100 p-0.5 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200 [@media(max-height:820px)_and_(min-width:640px)]:inline-flex">
                <PackageOpen className="size-3" aria-hidden />
              </span>
            )}
            <span className="truncate font-semibold">{job.vehicle}</span>
            {focused && (
              <span className="ml-auto inline-flex shrink-0 items-center gap-0.5 rounded-sm bg-sky-700 px-1 text-xs leading-4 font-semibold text-white dark:bg-sky-400 dark:text-sky-950">
                <Bot className="size-3" aria-hidden />
                <span className="hidden @[7.5rem]:inline">Shown</span>
              </span>
            )}
            {change && !focused && (
              <span className="ml-auto inline-flex shrink-0 items-center gap-0.5 rounded-sm bg-amber-700 px-1 text-xs leading-4 font-semibold text-white dark:bg-amber-400 dark:text-amber-950">
                {change === "moved" ? <ArrowRightLeft className="size-3" aria-hidden /> : <Sparkles className="size-3" aria-hidden />}
                <span className="hidden @[7.5rem]:inline">{change === "moved" ? "Moved" : "New"}</span>
              </span>
            )}
          </span>
          <span className="truncate text-foreground/70">{job.work}</span>
          <span className="flex min-w-0 items-center gap-1 text-foreground/70">
            <span aria-hidden className={cn("size-2 shrink-0 rounded-full", mechanicAccent(plan, job.mechanicId))} />
            <span className="truncate">
              {mechanic?.name ?? "No mechanic"} · {job.customerName ?? job.customerRef}
            </span>
          </span>
          {stuck && (
            // red-700, not bg-destructive: the dark theme's destructive is too light for white text.
            <span className="mt-0.5 inline-flex w-fit max-w-full items-center gap-1 rounded-sm bg-red-700 px-1 text-xs leading-4 font-semibold text-white">
              {/* Sized so no label truncates: icon only, then "New time" alone, then icon and the full label. */}
              <CalendarX2 className="size-3 shrink-0 @[5rem]:hidden @[9.5rem]:inline" aria-hidden />
              <span className="hidden truncate @[9.5rem]:inline">Needs a new time</span>
              <span className="hidden truncate @[5rem]:inline @[9.5rem]:hidden">New time</span>
              <span className="sr-only @[5rem]:hidden">Needs a new time</span>
            </span>
          )}
          {waiting && !stuck && (
            <span className="mt-0.5 inline-flex w-fit max-w-full items-center gap-1 rounded-sm bg-amber-100 px-1 text-xs leading-4 font-semibold text-amber-900 dark:bg-amber-500/20 dark:text-amber-200 [@media(max-height:820px)_and_(min-width:640px)]:hidden">
              <PackageOpen className="size-3 shrink-0" aria-hidden />
              <span className="hidden truncate @[9.5rem]:inline">Waiting for parts</span>
              <span className="truncate @[9.5rem]:hidden">Parts</span>
            </span>
          )}
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" className="block max-w-72 p-3">
        <p className="text-sm font-semibold">{job.vehicle}</p>
        <p className="mb-2 opacity-80">{job.work}</p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
          <Detail label="Job">{job.id}</Detail>
          <Detail label="Time">
            {job.start}–{job.end} ({job.durationMin} min)
          </Detail>
          <Detail label="Lift">{lift?.name ?? job.liftId}</Detail>
          <Detail label="Mechanic">{mechanic?.name ?? "Not assigned"}</Detail>
          <Detail label="Customer">
            {job.customerName !== undefined ? (
              <>
                {job.customerName}
                {job.plate ? ` · ${job.plate}` : ""}
              </>
            ) : (
              // Agent's view: the reference and the car, as the agent's tools return them.
              `${job.customerRef} · ${job.vehicle}`
            )}
          </Detail>
          <Detail label="Status">{statusLabel(job.status)}</Detail>
          <Detail label="Estimate">
            {ron(job.estimateRon)} {job.estimateAccepted ? "(accepted)" : "(not yet accepted)"}
          </Detail>
        </dl>
        {blocked && (
          <p className="mt-2 font-medium text-red-300 dark:text-red-700">
            This lift is out of service today.{stuck && " This job needs a new time; the agent suggests new days in the chat."}
          </p>
        )}
      </TooltipContent>
    </Tooltip>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="opacity-60">{label}</dt>
      <dd className="tabular-nums">{children}</dd>
    </>
  );
}
