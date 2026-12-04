"use client";

import { useEffect, useState } from "react";
import { ToolCallStatus, useHumanInTheLoop } from "@copilotkit/react-core/v2";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

interface ProposalView {
  id: string;
  summary: string;
  status: string;
  outage: { liftId: string; untilDay: string; reason: string } | null;
  changes: {
    id: string;
    jobId: string;
    vehicle: string;
    customerName: string;
    work: string;
    from: { day: string; start: string | null; liftId: string | null; mechanicId: string | null };
    to: { day: string; start: string; liftId: string; mechanicId: string };
    messageDraft: string | null;
  }[];
}

function ApprovalCard({
  proposalId,
  respond,
}: {
  proposalId: string;
  respond?: (result: unknown) => Promise<void>;
}) {
  const [proposal, setProposal] = useState<ProposalView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/proposals/${proposalId}`)
      .then(async (r) => (r.ok ? r.json() : Promise.reject((await r.json()).error)))
      .then(setProposal)
      .catch((e) => setError(String(e)));
  }, [proposalId]);

  async function decide(approve: boolean) {
    setBusy(true);
    const res = await fetch(`/api/proposals/${proposalId}/decision`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ approve, rejectedChangeIds: [...excluded] }),
    });
    const body = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(body.error ?? "The decision could not be saved.");
      return;
    }
    await respond?.({
      decision: approve ? "approved" : "rejected",
      proposalId,
      leftOutJobs: proposal?.changes.filter((c) => excluded.has(c.id)).map((c) => c.jobId) ?? [],
    });
  }

  if (error) return <p className="text-sm text-destructive">Couldn&apos;t load the proposal: {error}</p>;
  if (!proposal)
    return (
      <div className="space-y-2 rounded-lg border p-3">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-12 w-full" />
      </div>
    );

  const fmt = (s: { day: string; start: string | null; liftId: string | null; mechanicId: string | null }) =>
    `${s.start ?? "unscheduled"} ${s.liftId ?? ""} ${s.mechanicId ?? ""}`.trim();

  return (
    <div className="space-y-3 rounded-lg border p-3 text-sm">
      <div className="space-y-1">
        <p className="font-medium">Approve the new plan?</p>
        <p className="text-muted-foreground">{proposal.summary}</p>
        {proposal.outage && (
          <Badge variant="outline">
            {proposal.outage.liftId} out of service until {proposal.outage.untilDay}
          </Badge>
        )}
      </div>
      <ul className="space-y-2">
        {proposal.changes.map((c) => (
          <li key={c.id} className="flex gap-2">
            <input
              type="checkbox"
              className="mt-1"
              checked={!excluded.has(c.id)}
              disabled={!respond || busy}
              onChange={(e) => {
                const next = new Set(excluded);
                if (e.target.checked) next.delete(c.id);
                else next.add(c.id);
                setExcluded(next);
              }}
              aria-label={`Include ${c.jobId}`}
            />
            <div>
              <p>
                <span className="font-medium">{c.jobId}</span> · {c.vehicle} · {c.customerName}
              </p>
              <p className="text-muted-foreground">
                {c.work}: {fmt(c.from)} → {c.to.day !== c.from.day ? `${c.to.day} ` : ""}
                {c.to.start} {c.to.liftId} {c.to.mechanicId}
              </p>
              {c.messageDraft && (
                <p className="text-xs text-muted-foreground italic">
                  Message: {c.messageDraft.replaceAll("{{customer_name}}", c.customerName.split(" ")[0])}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
      {respond ? (
        <div className="flex gap-2">
          <Button size="sm" onClick={() => decide(true)} disabled={busy}>
            Approve{excluded.size ? ` ${proposal.changes.length - excluded.size} of ${proposal.changes.length}` : ""}
          </Button>
          <Button size="sm" variant="outline" onClick={() => decide(false)} disabled={busy}>
            Reject
          </Button>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Decision recorded.</p>
      )}
    </div>
  );
}

/** Registers the request_approval tool: the agent's run pauses until the lead mechanic decides. */
export function useApprovalTool() {
  useHumanInTheLoop({
    name: "request_approval",
    description:
      "Show a saved proposal to the lead mechanic and wait for their decision. Call this right after propose_replan succeeds.",
    parameters: z.object({ proposalId: z.string() }),
    render: ({ args, status, respond }) => {
      // While the call is still streaming, the id is incomplete: wait for it.
      if (status === ToolCallStatus.InProgress || !args.proposalId) {
        return <Skeleton className="h-16 w-full" />;
      }
      return (
        <ApprovalCard
          proposalId={args.proposalId}
          respond={status === ToolCallStatus.Executing ? respond : undefined}
        />
      );
    },
  });
}
