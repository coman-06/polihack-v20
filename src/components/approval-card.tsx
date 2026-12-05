"use client";

import { useEffect, useRef, useState } from "react";
import { ToolCallStatus, useHumanInTheLoop } from "@copilotkit/react-core/v2";
import { z } from "zod";
import { ArrowRight, Ban, Check, CheckCircle2, ChevronRight, ClipboardCheck, Loader2, MessageSquareText, RotateCw, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { FriendlyError, OFFLINE, asFriendly, httpFailure } from "@/components/board/failures";
import { shortDay } from "@/components/board/model";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useWaitingCard } from "@/components/waiting-card";

interface ProposalView {
  id: string;
  summary: string;
  status: string;
  outage: { liftId: string; untilDay: string; reason: string } | null;
  endOutage: { liftId: string; untilDay: string; reason: string } | null;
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
  /** Loading the proposal failed: shown instead of the card, with a retry. */
  const [loadError, setLoadError] = useState<string | null>(null);
  /** Saving Approve/Reject failed: shown on the card, the buttons stay usable. */
  const [decideError, setDecideError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  /** The viewer isn't the lead mechanic (a mechanic reported the problem): they can't approve. */
  const [needsLead, setNeedsLead] = useState(false);
  /** The plan couldn't load and the person closed the card: the agent was told, the chat goes on. */
  const [dismissed, setDismissed] = useState(false);
  const respondRef = useRef(respond);
  useEffect(() => {
    respondRef.current = respond;
  });
  const toldAgent = useRef(false);
  useWaitingCard(!!respond && !needsLead && !dismissed);

  useEffect(() => {
    let alive = true;
    fetch(`/api/proposals/${proposalId}`)
      .then(async (r) => {
        if (r.status === 403) {
          // Answer the agent, so the chat doesn't wait forever on a card nobody here can use.
          if (alive) setNeedsLead(true);
          if (toldAgent.current) return null;
          toldAgent.current = true;
          await respondRef.current?.({
            decision: "needs_lead_mechanic",
            proposalId,
            nextStep:
              "Nothing changed and nobody was notified: the lead mechanic has not seen this plan. Reply with one short sentence: only the lead mechanic can approve a new plan, so the mechanic should ask them to report the problem from their own chat. Never say you asked or told the lead mechanic, and never say you will apply it later. Do not call apply_proposal and draw no options cards.",
          });
          return null;
        }
        if (!r.ok) throw new FriendlyError(r.status === 404 ? "This proposal no longer exists." : httpFailure(r.status));
        const body = await r.json().catch(() => null);
        if (!body || !Array.isArray(body.changes)) throw new FriendlyError("The workshop server sent an unreadable proposal.");
        return body as ProposalView;
      })
      .then((p) => {
        if (!alive || !p) return;
        setProposal(p);
        setLoadError(null);
      })
      .catch((e) => alive && setLoadError(asFriendly(e).message));
    return () => {
      alive = false;
    };
  }, [proposalId, attempt]);

  async function decide(approve: boolean) {
    if (busy) return;
    setBusy(true);
    setDecideError(null);
    let failure: string | null = null;
    try {
      const res = await fetch(`/api/proposals/${proposalId}/decision`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ approve, rejectedChangeIds: [...excluded] }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        // A retry after an answer that got lost on the way: the first click was saved.
        const alreadySaved = body?.error === `Proposal is already ${approve ? "approved" : "rejected"}.`;
        if (!alreadySaved)
          failure =
            res.status >= 500
              ? "The workshop server couldn't save your decision, so nothing changed. Try again."
              : res.status === 401
                ? "You've been signed out, so nothing was decided. Sign in again."
                : readableRefusal(body?.error) ?? `${httpFailure(res.status)} Nothing was decided.`;
      }
    } catch {
      failure = `${OFFLINE} Nothing was decided; try again.`;
    }
    if (failure) {
      // Nothing was decided: say so, keep the buttons, and tell the agent nothing.
      setDecideError(failure);
      setBusy(false);
      return;
    }
    // Saved: the buttons stay busy until the card turns into "Decision recorded", so a
    // second click can't send the decision twice.
    await respond?.({
      decision: approve ? "approved" : "rejected",
      proposalId,
      leftOutJobs: proposal?.changes.filter((c) => excluded.has(c.id)).map((c) => c.jobId) ?? [],
      // Spelled out for the model: an approval is only half the job until apply_proposal runs.
      nextStep: approve
        ? `Call apply_proposal with proposalId ${proposalId} now, then report what it returns.`
        : "Nothing changed. Ask the lead mechanic what to change.",
    });
  }

  if (needsLead)
    return (
      <div role="status" className="flex items-start gap-2 rounded-lg border bg-muted/40 p-3 text-sm">
        <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden />
        <p className="min-w-0 flex-1">
          <span className="font-medium">Only the lead mechanic can approve a new plan.</span>{" "}
          <span className="text-muted-foreground">Nothing has changed. Ask the lead mechanic to report the problem from their own chat.</span>
        </p>
      </div>
    );

  if (loadError)
    return (
      <div role="alert" className="flex flex-wrap items-start gap-x-2 gap-y-2 rounded-lg border border-red-500/30 bg-red-500/5 p-3 text-sm">
        <TriangleAlert className="mt-0.5 size-4 shrink-0 text-red-700 dark:text-red-400" aria-hidden />
        <p className="min-w-0 flex-1">
          <span className="font-medium text-red-700 dark:text-red-400">Couldn&apos;t load the new plan.</span>{" "}
          <span className="text-muted-foreground">{loadError} Nothing has been decided.</span>
        </p>
        {dismissed ? null : (
          <Button
            size="sm"
            variant="outline"
            className="max-sm:h-11"
            onClick={() => {
              setLoadError(null);
              setAttempt((n) => n + 1);
            }}
          >
            <RotateCw data-icon="inline-start" aria-hidden />
            Try again
          </Button>
        )}
        {respond && !dismissed ? (
          <Button
            size="sm"
            variant="ghost"
            className="max-sm:h-11"
            onClick={() => {
              setDismissed(true);
              void respond({
                decision: "not_shown",
                proposalId,
                nextStep: "The approval card couldn't load the plan, so nothing was decided and nothing changed. Say so in one short sentence and offer to draft the plan again. Do not call apply_proposal.",
              });
            }}
          >
            Dismiss
          </Button>
        ) : null}
      </div>
    );
  if (!proposal) return <ApprovalSkeleton />;

  const total = proposal.changes.length;
  const included = total - excluded.size;
  /** "Put L2 back in service?": no job moves, so the buttons name the lift, not a re-plan. */
  const endOnly = Boolean(proposal.endOutage) && total === 0;

  return (
    <div
      role="group"
      aria-labelledby={`approval-${proposalId}`}
      // The darker --ring, as on the board: inside the chat sidebar CopilotKit sets its own faint one,
      // and Approve, Reject and the checkboxes need a ring the lead can see.
      className="overflow-hidden rounded-xl border bg-card text-sm text-card-foreground shadow-xs [--ring:oklch(0.269_0_0)] dark:[--ring:oklch(0.922_0_0)]"
    >
      <div className="space-y-2 border-b bg-muted/40 px-3.5 py-3">
        <div className="flex items-start gap-2.5">
          <span className="grid size-7 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground">
            <ClipboardCheck className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <p id={`approval-${proposalId}`} className="text-base leading-tight font-semibold">
              {proposal.endOutage && total === 0 ? `Put ${proposal.endOutage.liftId} back in service?` : "Approve the new plan?"}
            </p>
            <p className="text-xs text-foreground/70">
              {proposal.endOutage && total === 0
                ? "No jobs move · nothing changes until you approve"
                : `${total} ${total === 1 ? "change" : "changes"} · nothing moves until you approve`}
            </p>
          </div>
        </div>
        <p className="text-pretty">{proposal.summary}</p>
        {proposal.endOutage && (
          // The title already names the lift: a shorter badge fits a 375 px phone, and wraps below that.
          // Same shape as the outage badge below (icon, then the lift's state), so the two cards read as one family.
          <Badge variant="outline" className="h-auto max-w-full gap-1.5 border-emerald-600/40 bg-emerald-500/10 py-0.5 text-xs font-semibold whitespace-normal text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 aria-hidden />
            Back in service · was out until {shortDay(proposal.endOutage.untilDay)}
          </Badge>
        )}
        {proposal.outage && (
          // Explicit reds, like the board: inside the chat sidebar CopilotKit redefines
          // --destructive, and in dark mode its value is too dark to read as text.
          <Badge variant="outline" className="h-auto max-w-full gap-1.5 border-red-600/40 bg-red-500/10 py-0.5 text-xs font-semibold whitespace-normal text-red-800 dark:text-red-300">
            <Ban aria-hidden />
            {proposal.outage.liftId} out of service until {shortDay(proposal.outage.untilDay)}
          </Badge>
        )}
      </div>

      {/* No list when no job moves ("Put L2 back in service?"): an empty one would only double the border. */}
      {total > 0 && (
      <ul className="divide-y" aria-label="Changes in this plan">
        {proposal.changes.map((c) => {
          const on = !excluded.has(c.id);
          const first = c.customerName.split(" ")[0];
          const dayChanges = c.to.day !== c.from.day;
          const mechChanges = c.to.mechanicId !== c.from.mechanicId;
          return (
            <li key={c.id} className={cn("flex gap-3 px-3.5 py-2.5 transition-opacity", !on && "opacity-55")}>
              {/* On phones the padding makes a 44 px tap area around the box; on desktop it's just the box. */}
              <label className="shrink-0 self-start max-sm:-m-3 max-sm:p-3">
                <input
                  type="checkbox"
                  // A bigger box on phones, so it can be hit with a thumb.
                  className="mt-1 size-4 shrink-0 accent-primary max-sm:mt-0.5 max-sm:size-5"
                  checked={on}
                  disabled={!respond || busy}
                  onChange={(e) => {
                    const next = new Set(excluded);
                    if (e.target.checked) next.delete(c.id);
                    else next.add(c.id);
                    setExcluded(next);
                  }}
                  // Enter toggles too, like Space: the lead may reach for either key.
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    e.currentTarget.click();
                  }}
                  aria-label={`Include ${c.jobId}, ${c.vehicle}`}
                />
              </label>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="flex min-w-0 flex-wrap items-baseline gap-x-1.5" title={c.work}>
                  <span className="font-mono text-xs text-foreground/70">{c.jobId}</span>
                  <span className="font-semibold">{c.vehicle}</span>
                  <span className="text-foreground/70">· {c.customerName}</span>
                </p>
                <p className={cn("flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums", !on && "line-through")}>
                  <span className="text-foreground/70">
                    {dayChanges && `${shortDay(c.from.day)} `}
                    {c.from.start ?? "unscheduled"} {c.from.liftId ?? ""}
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-foreground/70" aria-label="to" />
                  <span className="rounded bg-emerald-500/15 px-1.5 py-px font-semibold text-emerald-900 dark:text-emerald-300">
                    {dayChanges && `${shortDay(c.to.day)} `}
                    {c.to.start} {c.to.liftId}
                  </span>
                  {mechChanges && (
                    <span className="text-foreground/70">
                      · {c.from.mechanicId ?? "nobody"} → <span className="font-medium text-foreground">{c.to.mechanicId}</span>
                    </span>
                  )}
                </p>
                {c.messageDraft && (
                  <details className="group text-xs">
                    <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded text-foreground/70 outline-none select-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
                      <ChevronRight className="size-3 transition-transform group-open:rotate-90" aria-hidden />
                      <MessageSquareText className="size-3" aria-hidden />
                      Message to {first}
                    </summary>
                    <p className="mt-1 rounded-md bg-muted/60 px-2.5 py-1.5 text-pretty text-foreground/75">
                      {c.messageDraft.replaceAll("{{customer_name}}", first)}
                    </p>
                  </details>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      )}

      {decideError && (
        // Explicit reds, as on the outage badge: CopilotKit redefines --destructive in the sidebar.
        <p role="alert" className="flex items-start gap-2 border-t border-red-500/30 bg-red-500/5 px-3.5 py-2 text-sm text-red-700 dark:text-red-400">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{decideError}</span>
        </p>
      )}
      <div
        className={cn(
          "flex flex-wrap items-center gap-2 border-t bg-muted/30 px-3.5 py-2.5",
          // Right under the header (no list, no error): the header's own border is the line.
          total === 0 && !decideError && "border-t-0",
        )}
      >
        {respond ? (
          <>
            {/* Full-width, thumb-sized buttons on phones; compact in the desktop sidebar. */}
            {/* Named for what they decide ("Approve re-plan"), not a bare "Approve": a chat can hold several cards. */}
            <Button
              size="sm"
              onClick={() => decide(true)}
              disabled={busy}
              aria-label={
                endOnly
                  ? `Approve: put ${proposal.endOutage?.liftId} back in service`
                  : excluded.size
                    ? `Approve ${included} of ${total} changes of the re-plan`
                    : "Approve re-plan"
              }
              className="max-sm:h-11 max-sm:flex-1 max-sm:text-sm"
            >
              {busy ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Check data-icon="inline-start" />}
              Approve{excluded.size ? ` ${included} of ${total}` : ""}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => decide(false)}
              disabled={busy}
              aria-label={endOnly ? `Reject: keep ${proposal.endOutage?.liftId} out of service` : "Reject re-plan"}
              className="max-sm:h-11 max-sm:flex-1 max-sm:text-sm"
            >
              Reject
            </Button>
            {excluded.size > 0 && (
              <span className="text-xs text-foreground/70 max-sm:basis-full">
                {excluded.size} left out
              </span>
            )}
          </>
        ) : (
          <p className="flex items-center gap-1.5 text-sm font-medium text-foreground/75" role="status">
            <CheckCircle2 className="size-4 text-emerald-700 dark:text-emerald-400" aria-hidden />
            Decision recorded.
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * The decision route answers 403 for any failure, database errors included, so only
 * show its text when it's one of the refusals written for people.
 */
function readableRefusal(error: unknown): string | null {
  if (typeof error !== "string") return null;
  return /^(A .+ may not:|The agent may never:|Proposal is already )/.test(error) ? error : null;
}

function ApprovalSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border bg-card" aria-busy="true" aria-label="Loading the proposal">
      <div className="space-y-2 border-b px-3.5 py-3">
        <div className="flex items-center gap-2.5">
          <Skeleton className="size-7 rounded-md" />
          <Skeleton className="h-4 w-44" />
        </div>
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-5 w-52 rounded-full" />
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex gap-3 border-b px-3.5 py-2.5 last:border-b-0">
          <Skeleton className="mt-0.5 size-4" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-48" />
            <Skeleton className="h-3.5 w-36" />
          </div>
        </div>
      ))}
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
        return <ApprovalSkeleton />;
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
