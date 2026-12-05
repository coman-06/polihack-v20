"use client";

import { useState } from "react";
import { randomUUID, useAgent, useCopilotChatConfiguration, useCopilotKit } from "@copilotkit/react-core/v2";
import { ChevronDown, LogIn, MessageSquareText, RotateCw, TriangleAlert, WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { clock } from "@/components/board/failures";
import { needsNewTime } from "@/components/board/model";
import { SIGN_IN_HREF } from "@/components/board/states";
import { ChangesNotice } from "@/components/mechanic-panel/changes-notice";
import { MyJobsList, MyJobsSkeleton } from "@/components/mechanic-panel/my-jobs";
import { ReportProblem } from "@/components/mechanic-panel/report-problem";
import { useMyJobs } from "@/components/mechanic-panel/use-my-jobs";

export interface MechanicPanelProps {
  role: "lead" | "mechanic";
  name: string;
  mechanicId?: string;
}

const WORKSHOP_AGENT = "workshop";

type Sent = { state: "sending" | "sent" | "failed"; message: string };

/**
 * The staff member's own strip above the board. A mechanic gets today's jobs with
 * Start / Done; everyone gets "Report a problem", which hands the disruption to the
 * workshop agent so the re-plan starts in the chat.
 */
export function MechanicPanel({ role, name, mechanicId }: MechanicPanelProps) {
  const { plan, jobs, error, signedOut, staleSince, sample, retry, setStatus, changes, dismissChanges } = useMyJobs(
    role,
    mechanicId,
  );
  const { agent } = useAgent({ agentId: WORKSHOP_AGENT });
  const { copilotkit } = useCopilotKit();
  const chat = useCopilotChatConfiguration();
  const [open, setOpen] = useState(true);
  const [sent, setSent] = useState<Sent | null>(null);

  async function sendToAgent(message: string) {
    chat?.setModalOpen(true);
    setSent({ state: "sending", message });
    // copilotkit.runAgent doesn't reject when the run fails (network, model or runtime error):
    // it reports AGENT_RUN_FAILED to its error subscribers and resolves with no messages. So
    // listen to this agent's own failure callbacks for the length of the run (follow-up runs too).
    let failed = false;
    const markFailed = () => {
      failed = true;
    };
    const { unsubscribe } = agent.subscribe({ onRunFailed: markFailed, onRunErrorEvent: markFailed });
    try {
      // A retry after a failed run: the message is already the chat's last one, so run it again
      // without adding it twice.
      const last = agent.messages.at(-1);
      if (!(last?.role === "user" && last.content === message)) {
        agent.addMessage({ id: randomUUID(), role: "user", content: message });
      }
      await copilotkit.runAgent({ agent });
    } catch {
      failed = true;
    } finally {
      unsubscribe();
    }
    setSent({ state: failed ? "failed" : "sent", message });
  }

  const isLead = role === "lead";
  const reportJobs = isLead ? jobs : jobs.filter((j) => j.mechanicId === mechanicId);
  const report = <ReportProblem plan={plan} jobs={reportJobs} busy={agent.isRunning} onSend={sendToAgent} />;

  return (
    <section
      aria-label={isLead ? "Lead mechanic" : "My jobs today"}
      className="min-w-0 rounded-xl border bg-card text-card-foreground shadow-xs"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-2">
        {isLead ? (
          <div className="mr-auto flex min-w-0 flex-wrap items-baseline gap-x-2">
            <h2 className="font-semibold">
              {name} <span className="font-normal text-foreground/70">· Lead mechanic</span>
            </h2>
            <Summary plan={plan} loading={!plan && !error} />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="my-jobs-list"
            className="group mr-auto flex min-w-0 items-center gap-2 rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:min-h-11"
          >
            <ChevronDown
              className={cn("size-4 shrink-0 text-muted-foreground transition-transform", !open && "-rotate-90")}
              aria-hidden
            />
            <span className="min-w-0">
              <span className="block font-semibold">My jobs today</span>
              <MineSummary name={name} jobs={jobs} loading={!plan && !error} />
            </span>
          </button>
        )}
        {sample && <span className="text-xs text-muted-foreground">Sample data</span>}
        {report}
      </div>

      {sent && <AgentNote sent={sent} isLead={isLead} onDismiss={() => setSent(null)} onRetry={() => sendToAgent(sent.message)} />}

      {!isLead && (
        // Always in the DOM, so a re-plan is read out once when its text arrives (as on the board).
        <p role="status" aria-atomic="true" className="sr-only">
          {changes?.summary ?? ""}
        </p>
      )}
      {/* Above the list and outside it: a mechanic with the list folded still sees what moved. */}
      {!isLead && plan && changes && <ChangesNotice changes={changes} plan={plan} onDismiss={dismissChanges} />}

      {!isLead && open && (
        <div id="my-jobs-list" className="border-t">
          {plan ? (
            <>
              {/* A poll failed after a good one: keep the jobs, say how old they are. (The lead's
                  panel shows only today's numbers; the board under it carries the same notice.) */}
              {error && <PanelStale since={staleSince} signedOut={signedOut} onRetry={retry} />}
              <MyJobsList
                jobs={jobs}
                onStatus={setStatus}
                movedIds={changes?.movedIds}
                newIds={changes?.newIds}
                stuckIds={new Set(needsNewTime(plan).map((j) => j.id))}
              />
            </>
          ) : signedOut ? (
            <PanelSignedOut />
          ) : error ? (
            <PanelError message={error} onRetry={retry} />
          ) : (
            <MyJobsSkeleton />
          )}
        </div>
      )}
      {isLead && !plan && error && (
        <div className="border-t">
          {signedOut ? <PanelSignedOut /> : <PanelError title="Today's numbers couldn't load." message={error} onRetry={retry} />}
        </div>
      )}
    </section>
  );
}

function Summary({ plan, loading }: { plan: ReturnType<typeof useMyJobs>["plan"]; loading: boolean }) {
  if (loading) return <Skeleton className="h-4 w-56 self-center" />;
  if (!plan) return <p className="text-sm text-muted-foreground">Today&apos;s numbers are unavailable right now.</p>;
  const n = plan.jobs.length;
  const waiting = plan.jobs.filter((j) => j.status === "waiting_parts").length;
  const active = plan.jobs.filter((j) => j.status === "in_progress").length;
  return (
    <p className="text-sm text-foreground/70">
      {n === 0 ? "No jobs today" : `${n} ${n === 1 ? "job" : "jobs"} today`}
      {active > 0 && <> · {active} in progress</>}
      {waiting > 0 && <> · {waiting} waiting for parts</>}
    </p>
  );
}

function MineSummary({ name, jobs, loading }: { name: string; jobs: ReturnType<typeof useMyJobs>["jobs"]; loading: boolean }) {
  if (loading) return <Skeleton className="mt-1 h-4 w-40" />;
  const left = jobs.filter((j) => j.status !== "done").length;
  const done = jobs.length - left;
  return (
    <span className="block truncate text-sm text-muted-foreground">
      {name}
      {jobs.length > 0 && (
        <>
          {" "}
          · {left} to go{done > 0 && <>, {done} done</>}
        </>
      )}
    </span>
  );
}

function AgentNote({
  sent,
  isLead,
  onDismiss,
  onRetry,
}: {
  sent: Sent;
  isLead: boolean;
  onDismiss: () => void;
  onRetry: () => void;
}) {
  const failed = sent.state === "failed";
  return (
    <div
      role={failed ? "alert" : "status"}
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-1 border-t px-4 py-2 text-sm",
        failed ? "bg-destructive/5" : "bg-muted/40",
      )}
    >
      {failed ? (
        <TriangleAlert className="size-4 shrink-0 text-destructive" aria-hidden />
      ) : (
        <MessageSquareText className={cn("size-4 shrink-0 text-primary", sent.state === "sending" && "animate-pulse")} aria-hidden />
      )}
      <p className="min-w-0 flex-1">
        {failed ? (
          <>
            The agent couldn&apos;t take this right now. Try again,{" "}
            {isLead ? "or type it in the chat." : "or tell the lead mechanic."}
          </>
        ) : sent.state === "sending" ? (
          <>
            Sent to the agent. It&apos;s re-planning in the chat&hellip;
            {/* On a phone the chat covers the screen and is often closed again: say where to look. */}
            <span className="sm:hidden"> Open the chat to follow it.</span>
          </>
        ) : (
          <>
            {isLead
              ? "The agent has answered in the chat. Approve the new plan there."
              : "The agent has answered in the chat. Only the lead mechanic can approve a re-plan, from their own chat: tell them, so they report it there."}
            <span className="sm:hidden"> Open the chat to read it.</span>
          </>
        )}
        <span className="block truncate text-xs text-foreground/70">&ldquo;{sent.message}&rdquo;</span>
      </p>
      {failed && (
        <Button size="xs" variant="outline" onClick={onRetry} className="max-sm:h-11 max-sm:px-3.5 max-sm:text-sm">
          <RotateCw data-icon="inline-start" />
          Try again
        </Button>
      )}
      {sent.state !== "sending" && (
        <Button size="xs" variant="ghost" onClick={onDismiss} className="max-sm:h-11 max-sm:px-3.5 max-sm:text-sm">
          Dismiss
        </Button>
      )}
    </div>
  );
}

function PanelError({
  title = "Your jobs couldn't load.",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry: () => void;
}) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 px-4 py-4 text-sm">
      <TriangleAlert className="size-5 shrink-0 text-destructive" aria-hidden />
      <p className="min-w-0 flex-1">
        <span className="font-medium">{title}</span>{" "}
        {/* Already a friendly sentence (board/failures.ts), never the server's raw text. */}
        <span className="text-muted-foreground">{message}</span>
      </p>
      <Button size="sm" variant="outline" onClick={onRetry} className="max-sm:h-11 max-sm:px-4 max-sm:text-sm">
        <RotateCw data-icon="inline-start" />
        Try again
      </Button>
    </div>
  );
}

function PanelStale({ since, signedOut, onRetry }: { since: Date | null; signedOut: boolean; onRetry: () => void }) {
  const from = since ? `, showing your jobs from ${clock(since)}` : "";
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b bg-amber-50/70 px-4 py-1.5 text-xs dark:bg-amber-950/30">
      <p className="flex min-w-0 flex-1 items-center gap-1.5 text-amber-900 dark:text-amber-200">
        {signedOut ? <LogIn className="size-3.5 shrink-0" aria-hidden /> : <WifiOff className="size-3.5 shrink-0" aria-hidden />}
        {signedOut ? `You've been signed out${from}.` : `Couldn't refresh${from}.`}
      </p>
      {signedOut ? (
        <a
          href={SIGN_IN_HREF}
          className="rounded-sm font-medium text-amber-900 underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:-my-1 max-sm:inline-flex max-sm:min-h-11 max-sm:items-center max-sm:px-1 max-sm:text-sm dark:text-amber-200"
        >
          Sign in again
        </a>
      ) : (
        <Button variant="ghost" size="xs" onClick={onRetry} className="text-amber-900 dark:text-amber-200 max-sm:-my-1 max-sm:h-11 max-sm:px-3 max-sm:text-sm">
          <RotateCw data-icon="inline-start" aria-hidden />
          Try again
        </Button>
      )}
    </div>
  );
}

function PanelSignedOut() {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 px-4 py-4 text-sm">
      <LogIn className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      <p className="min-w-0 flex-1">
        <span className="font-medium">You&apos;ve been signed out.</span>{" "}
        <span className="text-muted-foreground">Sign in again to see your jobs.</span>
      </p>
      <a
        href={SIGN_IN_HREF}
        className="rounded-sm text-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:inline-flex max-sm:min-h-11 max-sm:items-center max-sm:px-2 max-sm:underline"
      >
        Sign in
      </a>
    </div>
  );
}
