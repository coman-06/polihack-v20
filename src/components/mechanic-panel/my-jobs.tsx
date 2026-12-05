"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ArrowRightLeft, CalendarX2, Check, Clock, Loader2, PackageOpen, Play, Sparkles, Undo2, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { statusLabel, type BoardJob } from "@/components/board/model";
import { STEP_BACK, type JobStatus } from "./use-my-jobs";

const STATUS_TONE: Record<string, string> = {
  scheduled: "bg-muted text-muted-foreground",
  in_progress: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  waiting_parts: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  done: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
};

/** A mechanic's jobs for today, in start-time order, with Start and Done. */
export function MyJobsList({
  jobs,
  onStatus,
  movedIds,
  newIds,
  stuckIds,
}: {
  jobs: BoardJob[];
  onStatus: (jobId: string, status: JobStatus) => Promise<string | null>;
  /** Moved by the last re-plan: marked "Moved" while its notice shows. */
  movedIds?: Set<string>;
  /** Came from another mechanic in the last re-plan: marked "New" while its notice shows. */
  newIds?: Set<string>;
  /** On a lift that's out of service today. */
  stuckIds?: Set<string>;
}) {
  if (jobs.length === 0) {
    return (
      <div className="flex items-center gap-3 px-4 py-5 text-sm text-muted-foreground">
        <PackageOpen className="size-5 shrink-0" aria-hidden />
        <p>
          <span className="font-medium text-foreground">No jobs for you today.</span> New work shows up here as soon as
          it&apos;s booked on your name.
        </p>
      </div>
    );
  }
  return (
    <ul className="@container max-h-64 divide-y overflow-y-auto overscroll-contain" aria-label="My jobs today">
      {jobs.map((j) => (
        <JobRow
          key={j.id}
          job={j}
          onStatus={onStatus}
          moved={movedIds?.has(j.id)}
          isNew={newIds?.has(j.id)}
          stuck={stuckIds?.has(j.id)}
        />
      ))}
    </ul>
  );
}

function JobRow({
  job,
  onStatus,
  moved,
  isNew,
  stuck,
}: {
  job: BoardJob;
  onStatus: (jobId: string, status: JobStatus) => Promise<string | null>;
  moved?: boolean;
  isNew?: boolean;
  stuck?: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const action: { next: JobStatus; label: string; icon: typeof Play } | null =
    job.status === "scheduled"
      ? { next: "in_progress", label: "Start", icon: Play }
      : job.status === "in_progress"
        ? { next: "done", label: "Done", icon: Check }
        : null;

  // One step back, for a Start or a Done pressed by mistake.
  const back = STEP_BACK[job.status];
  const [stepping, setStepping] = useState(false);

  async function run() {
    if (!action) return;
    setPending(true);
    setRefusal(null);
    const reason = await onStatus(job.id, action.next);
    setPending(false);
    setRefusal(reason);
  }

  async function stepBack() {
    if (!back) return;
    setStepping(true);
    setRefusal(null);
    const reason = await onStatus(job.id, back.to);
    setStepping(false);
    setRefusal(reason);
    if (reason) toast.error(`${job.id} didn't change`, { description: reason });
    else toast.success(`${job.id}: ${back.label.toLowerCase()}`, { description: `${job.vehicle} is back to ${statusLabel(back.to)}.` });
  }

  const Icon = action?.icon;
  const busy = pending || stepping;
  return (
    <li className={cn("px-4 py-2.5", job.status === "done" && "opacity-70")}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 @xl:flex-nowrap @xl:gap-x-4">
        <div className="flex shrink-0 items-center gap-1.5 font-mono text-sm whitespace-nowrap tabular-nums @xl:w-28">
          <Clock className="hidden size-3.5 text-muted-foreground @sm:block" aria-hidden />
          {job.start ? (
            <span>
              {job.start}
              <span className="text-muted-foreground">–{job.end}</span>
            </span>
          ) : (
            <span className="text-muted-foreground">Not placed</span>
          )}
        </div>
        <div className="order-last min-w-0 basis-full @xl:order-none @xl:flex-1 @xl:basis-auto">
          <p className="truncate text-sm font-medium">
            {job.vehicle} <span className="font-normal text-muted-foreground">· {job.id}</span>
          </p>
          <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
            <Wrench className="size-3 shrink-0" aria-hidden />
            <span className="truncate">{job.work}</span>
          </p>
        </div>
        <span
          className={cn(
            "inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-medium",
            STATUS_TONE[job.status] ?? STATUS_TONE.scheduled,
            // On a phone, "Scheduled" (the plain default) makes way for a Moved, New or new-time badge.
            (moved || isNew || stuck) && job.status === "scheduled" && "@max-sm:hidden",
          )}
        >
          {statusLabel(job.status)}
        </span>
        {/* Icon and word, like the board's job blocks: not colour alone. On a phone the word
            goes to screen readers only (like the board's narrow blocks), so time, status, badge
            and the button still share one line; the notice above says it in words. */}
        {moved && (
          <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-amber-700 px-2.5 text-xs font-semibold text-white @max-sm:px-1.5 dark:bg-amber-400 dark:text-amber-950">
            <ArrowRightLeft className="size-3.5" aria-hidden />
            <span className="@max-sm:sr-only">Moved</span>
          </span>
        )}
        {isNew && (
          <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-amber-700 px-2.5 text-xs font-semibold text-white @max-sm:px-1.5 dark:bg-amber-400 dark:text-amber-950">
            <Sparkles className="size-3.5" aria-hidden />
            <span className="@max-sm:sr-only">New</span>
          </span>
        )}
        {stuck && (
          <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-red-700 px-2.5 text-xs font-semibold text-white @max-sm:px-1.5 dark:bg-red-400 dark:text-red-950">
            <CalendarX2 className="size-3.5" aria-hidden />
            <span className="@max-sm:sr-only">Needs a new time</span>
          </span>
        )}
        {back && (
          <Button
            size="xs"
            variant="ghost"
            onClick={stepBack}
            disabled={busy}
            aria-label={`${back.label}: put ${job.id} back to ${statusLabel(back.to).toLowerCase()}`}
            title={`${back.label}: back to ${statusLabel(back.to)}`}
            className="shrink-0 text-muted-foreground max-sm:h-11 max-sm:px-3 max-sm:text-sm"
          >
            {stepping ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Undo2 data-icon="inline-start" />}
            {stepping ? "Saving" : "Undo"}
          </Button>
        )}
        {/* Sized to its label on phones, so time, status and the button share one line. */}
        <div className="ml-auto shrink-0 text-right @xl:w-24">
          {action && Icon && (
            <Button
              size="sm"
              variant={action.next === "done" ? "default" : "outline"}
              onClick={run}
              disabled={busy}
              aria-label={`${action.label} ${job.id}, ${job.vehicle}`}
              // Thumb-sized on phones (44 px), compact on desktop.
              className="@xl:w-full max-sm:h-11 max-sm:min-w-24 max-sm:px-4 max-sm:text-sm"
            >
              {pending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Icon data-icon="inline-start" />}
              {pending ? "Saving" : action.label}
            </Button>
          )}
        </div>
      </div>
      {refusal && (
        <p role="alert" className="mt-1.5 text-xs text-destructive @xl:pl-32">
          {refusal}
        </p>
      )}
    </li>
  );
}

export function MyJobsSkeleton() {
  return (
    <div role="status" className="divide-y" aria-busy="true">
      <span className="sr-only">Loading your jobs…</span>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-3">
          <Skeleton className="h-4 w-24" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-4 w-48 max-w-full" />
            <Skeleton className="h-3 w-64 max-w-full" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="h-7 w-24" />
        </div>
      ))}
    </div>
  );
}
