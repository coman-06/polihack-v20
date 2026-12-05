"use client";

import { ChevronRight, ShieldCheck } from "lucide-react";
import { type ViewPlan, isPlaced } from "./model";

/**
 * Above the timeline in "Agent's view": says what the board now shows, and lets a technical
 * judge open one job exactly as /api/board/agent-view returned it.
 */
export function AgentViewBanner({ plan }: { plan: ViewPlan }) {
  // A job on a lift, if there is one: the most complete example.
  const sample = plan.jobs.find(isPlaced) ?? plan.jobs[0];
  return (
    <section
      aria-label="Agent's view"
      className="border-b border-emerald-600/20 bg-emerald-50/70 px-4 py-1 text-sm dark:border-emerald-400/20 dark:bg-emerald-950/30"
    >
      <details className="group">
        <summary className="flex cursor-pointer list-none items-start gap-2 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden />
          <span className="min-w-0 flex-1 text-pretty">
            <span className="font-semibold text-emerald-900 dark:text-emerald-300">Agent&apos;s view:</span>{" "}
            <span className="text-foreground/85">
              what the agent&apos;s tools return. References, make, model, year. No names, phone numbers, emails or
              plates.
            </span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-0.5 font-medium text-emerald-900 underline-offset-2 group-hover:underline dark:text-emerald-300">
            <ChevronRight className="size-3.5 transition-transform group-open:rotate-90" aria-hidden />
            <span className="group-open:hidden">Show raw data</span>
            <span className="hidden group-open:inline">Hide raw data</span>
          </span>
        </summary>
        <div className="mt-1.5 mb-0.5">
          {sample ? (
            <>
              <p className="mb-1 text-xs text-foreground/70">
                Job {sample.id}, exactly as <code className="font-mono">/api/board/agent-view</code> returned it:
              </p>
              <pre
                tabIndex={0}
                aria-label={`Raw data for job ${sample.id}`}
                className="max-h-48 overflow-auto rounded-md border bg-card p-2 font-mono text-xs leading-4 text-card-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {JSON.stringify(sample, null, 2)}
              </pre>
            </>
          ) : (
            <p className="text-xs text-foreground/70">No jobs today, so there is no job to show.</p>
          )}
          {/* Here, not in the line above: at the demo size (1152x720, chat open) one more sentence there
              costs two lines and pushes the last lift down. */}
          <p className="mt-1.5 text-xs text-pretty text-foreground/70">
            The one exception is the WhatsApp notifier, a separate agent with no chat: it gets a phone number, for updates
            the customer confirmed twice and can stop at any time.
          </p>
        </div>
      </details>
    </section>
  );
}
