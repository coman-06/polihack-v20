"use client";

import { useRenderTool } from "@copilotkit/react-core/v2";
import { z } from "zod";
import { Ban, CalendarSearch, CheckCircle2, Loader2, Route, ShieldAlert } from "lucide-react";

// Compact, readable lines for the workshop agent's tool calls. Server refusals
// are shown in red on purpose: they prove the permissions are enforced. 14 px and
// near-black, because the speaker points at them on a projector. Explicit reds: inside
// the chat sidebar CopilotKit redefines --destructive.

const AGENT = "workshop";

function parse<T>(result: string | undefined): T | null {
  if (!result) return null;
  try {
    return JSON.parse(result) as T;
  } catch {
    return null;
  }
}

function Line({ icon: Icon, children, tone = "muted" }: { icon: typeof Ban; children: React.ReactNode; tone?: "muted" | "ok" | "refused" }) {
  const color =
    tone === "refused" ? "font-medium text-red-700 dark:text-red-400" : tone === "ok" ? "text-foreground" : "text-foreground/75";
  return (
    <div className={`flex items-start gap-2 py-0.5 text-sm leading-snug ${color}`}>
      <Icon className={`mt-0.5 size-4 shrink-0 ${Icon === Loader2 ? "animate-spin" : ""}`} aria-hidden />
      <div>{children}</div>
    </div>
  );
}

export function useWorkshopToolCards() {
  useRenderTool({
    name: "get_day_plan",
    agentId: AGENT,
    parameters: z.object({ day: z.string().optional() }),
    render: ({ status, parameters, result }) => {
      if (status !== "complete") return <Line icon={Loader2}>Reading the plan…</Line>;
      const plan = parse<{ day: string; jobs: unknown[]; outages: unknown[] }>(result);
      return (
        <Line icon={CalendarSearch}>
          Read the plan for {plan?.day ?? parameters.day ?? "today"}: {plan?.jobs.length ?? 0} jobs
          {plan?.outages.length ? `, ${plan.outages.length} lift outage(s)` : ""}
        </Line>
      );
    },
  });

  useRenderTool({
    name: "plan_around_outage",
    agentId: AGENT,
    parameters: z.object({ liftId: z.string(), untilDay: z.string(), reason: z.string() }),
    render: ({ status, parameters, result }) => {
      if (status !== "complete") return <Line icon={Loader2}>Working out a plan around {parameters.liftId ?? "the lift"}…</Line>;
      const r = parse<{
        error?: string;
        affectedJobs?: string[];
        changes?: unknown[];
        unplaced?: unknown[];
        checkedByServer?: boolean;
      }>(result);
      if (!r || r.error) return <Line icon={Ban} tone="refused">Couldn&apos;t plan: {r?.error ?? "unknown problem"}</Line>;
      return (
        <Line icon={Route} tone="ok">
          Plan for {parameters.liftId} out until {parameters.untilDay}: {r.changes?.length ?? 0} of {r.affectedJobs?.length ?? 0} jobs
          placed{r.checkedByServer ? ", every move passes the server's checks" : ""}
          {r.unplaced?.length ? `; ${r.unplaced.length} need another day` : ""}
        </Line>
      );
    },
  });

  useRenderTool({
    name: "propose_replan",
    agentId: AGENT,
    parameters: z.object({ summary: z.string(), changes: z.array(z.object({ jobId: z.string() })) }),
    render: ({ status, parameters, result }) => {
      if (status !== "complete") {
        return <Line icon={Loader2}>Drafting a re-plan{parameters.changes ? ` (${parameters.changes.length} changes)` : ""}…</Line>;
      }
      const r = parse<{ ok: boolean; proposalId?: string; problems?: string[] }>(result);
      if (r?.ok) return <Line icon={CheckCircle2} tone="ok">Proposal saved: {parameters.changes.length} changes, waiting for approval</Line>;
      return (
        <Line icon={ShieldAlert} tone="refused">
          The server rejected this plan:
          <ul className="list-disc pl-4">
            {(r?.problems ?? ["unknown problem"]).slice(0, 4).map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          The agent revises and tries again.
        </Line>
      );
    },
  });

  useRenderTool({
    name: "apply_proposal",
    agentId: AGENT,
    parameters: z.object({ proposalId: z.string() }),
    render: ({ status, result }) => {
      if (status !== "complete") return <Line icon={Loader2}>Applying the approved plan…</Line>;
      const r = parse<{ ok: boolean; applied?: string[]; outageRecorded?: boolean; messagesQueued?: number; reason?: string }>(result);
      if (!r?.ok) return <Line icon={Ban} tone="refused">Refused by the server: {r?.reason ?? "not approved"}</Line>;
      return (
        <Line icon={CheckCircle2} tone="ok">
          Applied: {r.applied?.length ?? 0} jobs moved{r.outageRecorded ? ", outage recorded" : ""}, {r.messagesQueued ?? 0} customer
          message(s) queued
        </Line>
      );
    },
  });

  useRenderTool({
    name: "change_estimate",
    agentId: AGENT,
    parameters: z.object({ jobId: z.string(), newEstimateRon: z.number() }),
    render: ({ status, parameters, result }) => {
      if (status !== "complete") return <Line icon={Loader2}>Trying to change the estimate for {parameters.jobId}…</Line>;
      const r = parse<{ ok: boolean; reason?: string }>(result);
      return r?.ok ? (
        <Line icon={CheckCircle2} tone="ok">Estimate changed</Line>
      ) : (
        <Line icon={Ban} tone="refused">Refused by the server: {r?.reason}</Line>
      );
    },
  });
}
