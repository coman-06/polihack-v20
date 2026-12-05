"use client";

import { ToolCallStatus, useRenderTool } from "@copilotkit/react-core/v2";
import { z } from "zod";
import { CircleAlert, Lightbulb } from "lucide-react";
import { BriefSkeleton, BriefView, parseBrief } from "@/components/mechanic-panel/job-brief";

// The workshop agent's job_brief tool, drawn as a card in the staff chat: the same
// suggestions a mechanic sees under a diagnostic job in My jobs, in the same layout.
// Explicit colours: inside the chat sidebar CopilotKit redefines --destructive.

const AGENT = "workshop";

function Shell({ children, busy, title, sub }: { children: React.ReactNode; busy?: boolean; title: string; sub?: string }) {
  return (
    <section
      aria-busy={busy || undefined}
      aria-label={title}
      className="my-1.5 w-full max-w-md overflow-hidden rounded-lg border bg-card text-sm text-card-foreground shadow-xs"
    >
      <header className="flex items-start gap-2 border-b bg-muted/40 px-3 py-2">
        <Lightbulb className="mt-0.5 size-4 shrink-0 text-foreground/70" aria-hidden />
        <div className="min-w-0">
          <p className="leading-snug font-semibold text-pretty">{title}</p>
          {sub && (
            <p className="line-clamp-2 text-xs text-foreground/70" title={sub}>
              {sub}
            </p>
          )}
        </div>
      </header>
      <div className="px-3 py-2.5">{children}</div>
    </section>
  );
}

const titleFor = (jobId?: string) => (jobId ? `Suggestions for ${jobId}` : "Suggestions for the mechanic");

/** Renders the workshop agent's job_brief tool as a suggestions card for the mechanic. */
export function useJobBriefCard() {
  useRenderTool({
    name: "job_brief",
    agentId: AGENT,
    parameters: z.object({ jobId: z.string() }),
    render: ({ status, parameters, result }) => {
      const jobId = parameters?.jobId;
      if (status !== ToolCallStatus.Complete) {
        return (
          <Shell busy title={titleFor(jobId)}>
            <BriefSkeleton label="Writing suggestions… (a few seconds the first time)" />
          </Shell>
        );
      }
      const r = parseBrief(result);
      if (!r || "error" in r) {
        return (
          <Shell title={titleFor(jobId)}>
            <p role="alert" className="flex items-start gap-2 text-red-700 dark:text-red-400">
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              {/* The server's errors are whole sentences ("No job J-999.", "J-118 has no
                  description the agent may read."), so they're shown as they are. */}
              <span>{r ? `${r.error.replace(/[.\s]+$/, "")}.` : "Couldn't read the suggestions. Ask again in a moment."}</span>
            </p>
          </Shell>
        );
      }
      return (
        <Shell title={`Suggestions for ${r.jobId}`} sub={`${r.vehicle} · “${r.symptoms}”`}>
          <BriefView brief={r} />
        </Shell>
      );
    },
  });
}
