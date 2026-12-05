"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRenderTool } from "@copilotkit/react-core/v2";
import { z } from "zod";
import { Ban, CalendarSearch, CheckCircle2, Loader2, Route, ShieldAlert, Undo2, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { check, type Role } from "@/lib/capabilities";
import { shortDay } from "@/components/board/model";

// Compact, readable lines for the workshop agent's tool calls. Server refusals
// are shown in red on purpose: they prove the permissions are enforced. 14 px and
// near-black, because the speaker points at them on a projector. Explicit reds: inside
// the chat sidebar CopilotKit redefines --destructive.

const AGENT = "workshop";

/** "1 job", "3 jobs". */
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "2026-12-10" -> "Thu 10 Dec"; anything else (or a date that doesn't exist) as it came. */
const dayLabel = (day: string | undefined) =>
  day && /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(`${day}T12:00:00Z`)) ? shortDay(day) : (day ?? "");

function parse<T>(result: string | undefined): T | null {
  if (!result) return null;
  try {
    return JSON.parse(result) as T;
  } catch {
    return null;
  }
}

/** A backend tool's line. Finished lines end in "· server": the server ran it, not this browser. */
function Line({ icon: Icon, children, tone = "muted" }: { icon: typeof Ban; children: React.ReactNode; tone?: "muted" | "ok" | "refused" }) {
  const color =
    tone === "refused" ? "font-medium text-red-700 dark:text-red-400" : tone === "ok" ? "text-foreground" : "text-foreground/75";
  const busy = Icon === Loader2;
  return (
    <div className={`flex items-start gap-2 py-0.5 text-sm leading-snug ${color}`}>
      <Icon className={`mt-0.5 size-4 shrink-0 ${busy ? "animate-spin motion-reduce:animate-none" : ""}`} aria-hidden />
      <div>
        {children}
        {!busy && <span className="font-normal text-foreground/60"> · server</span>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Undo for an applied re-plan: the lead's own click calls the server, the model is not involved.
// Shared by the chat's "Applied" line and the board's "What changed" strip.
// ---------------------------------------------------------------------------

/** What a successful undo did, as the server said. */
type UndoneInfo = { corrections: number; outageRestored: boolean };

/** Proposals undone in this browser, so the chat and the strip agree at once. */
const undone = new Map<string, UndoneInfo>();
const undoneListeners = new Set<() => void>();
let undoneVersion = 0;
function markUndone(id: string, info: UndoneInfo) {
  undone.set(id, info);
  undoneVersion++;
  for (const fn of undoneListeners) fn();
}
const subscribeUndone = (fn: () => void) => {
  undoneListeners.add(fn);
  return () => {
    undoneListeners.delete(fn);
  };
};
/** Re-renders when any proposal is undone here; read `undone` after it. */
const useUndoneVersion = () => useSyncExternalStore(subscribeUndone, () => undoneVersion, () => 0);

let rolePromise: Promise<Role | null> | null = null;
/** May the signed-in user undo a re-plan? The capability table decides (job.replan: the lead). */
export function useCanUndo() {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    let alive = true;
    rolePromise ??= fetch("/api/session", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((u: { role?: Role } | null) => u?.role ?? null)
      .catch(() => {
        rolePromise = null; // try again next time
        return null;
      });
    rolePromise.then((role) => {
      if (alive) setAllowed(Boolean(role && check(role, "job.replan").ok));
    });
    return () => {
      alive = false;
    };
  }, []);
  return allowed;
}

type UndoState =
  | { step: "idle" }
  | { step: "confirm" }
  | { step: "busy" }
  | ({ step: "done" } & UndoneInfo)
  | { step: "refused"; reason: string; blockers: string[] };

async function postUndo(proposalId: string): Promise<UndoState> {
  try {
    const r = await fetch(`/api/proposals/${encodeURIComponent(proposalId)}/undo`, { method: "POST" });
    const body = await r.json().catch(() => null);
    // outageRestored: undoing "Lift 2 is fixed" put the outage back (#87); absent before that.
    if (r.ok && body?.ok) {
      return { step: "done", corrections: Number(body.correctionsQueued) || 0, outageRestored: body.outageRestored === true };
    }
    if (r.status === 401) return { step: "refused", reason: "You've been signed out, so nothing changed. Sign in again.", blockers: [] };
    const reason =
      typeof body?.reason === "string" ? body.reason : "The workshop server couldn't undo this, so nothing changed. Try again.";
    return { step: "refused", reason, blockers: Array.isArray(body?.blockers) ? body.blockers : [] };
  } catch {
    return { step: "refused", reason: "The workshop server didn't answer, so nothing changed. Try again.", blockers: [] };
  }
}

/**
 * Undo, then a short confirm, then the server's answer. `onDone` runs after a successful undo.
 * Explicit colours: inside the chat sidebar CopilotKit redefines --destructive.
 */
export function UndoReplan({
  proposalId,
  onDone,
  onActiveChange,
  compact = false,
  endOutage = false,
}: {
  proposalId: string;
  /** The change being undone put a lift back in service ("Lift 2 is fixed"), not a re-plan. */
  endOutage?: boolean;
  onDone?: () => void;
  /** True while the confirm or a refusal shows, so a tight host (the board's strip) can make room. */
  onActiveChange?: (active: boolean) => void;
  /** The board's strip: a refusal shows with OK instead of a second Undo, to stay short. */
  compact?: boolean;
}) {
  const [state, setStateRaw] = useState<UndoState>({ step: "idle" });
  // Each step swaps the buttons, so keyboard focus is moved on by hand: Undo -> "Keep it"
  // (the safe choice), "Keep it" or Esc -> back to Undo, a refusal -> OK (strip) or Undo (chat).
  const triggerRef = useRef<HTMLButtonElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const okRef = useRef<HTMLButtonElement>(null);
  const doneRef = useRef<HTMLParagraphElement>(null);
  const focusNext = useRef<React.RefObject<HTMLElement | null> | null>(null);
  const setState = (next: UndoState, focus?: React.RefObject<HTMLElement | null>) => {
    focusNext.current = focus ?? null;
    setStateRaw(next);
    onActiveChange?.(next.step === "confirm" || next.step === "busy" || next.step === "refused");
  };
  useEffect(() => {
    const target = focusNext.current;
    focusNext.current = null;
    if (!target) return;
    // Only if focus was lost or is still in this Undo: never pull it out of the chat box or the board.
    const a = document.activeElement;
    if (a && a !== document.body && a.closest("[data-undo-replan]")?.getAttribute("data-undo-replan") !== proposalId) return;
    target.current?.focus();
  }, [state, proposalId]);
  useUndoneVersion();
  const undoneHere = undone.get(proposalId);

  async function run() {
    setState({ step: "busy" });
    const next = await postUndo(proposalId);
    // Done: focus the "Undone: …" line, so it isn't dropped to the page with the buttons gone.
    setState(next, next.step === "refused" ? (compact ? okRef : triggerRef) : doneRef);
    if (next.step === "done") {
      markUndone(proposalId, { corrections: next.corrections, outageRestored: next.outageRestored });
      onDone?.();
    }
  }

  const info: UndoneInfo | undefined = state.step === "done" ? state : state.step !== "refused" ? undoneHere : undefined;
  if (info) {
    const { corrections } = info;
    return (
      <p
        ref={doneRef}
        tabIndex={-1}
        data-undo-replan={proposalId}
        role="status"
        className="rounded-sm text-sm font-medium text-emerald-800 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 dark:text-emerald-300"
      >
        <Undo2 className="mr-1.5 inline size-4 align-[-3px]" aria-hidden />
        {info.outageRestored ? "Undone: outage put back" : "Undone: board restored"}
        {corrections > 0 && (
          <span className="font-normal text-foreground/70">
            {" "}
            · {corrections} correction {corrections === 1 ? "message" : "messages"} queued
          </span>
        )}
      </p>
    );
  }
  if (state.step === "confirm" || state.step === "busy") {
    const busy = state.step === "busy";
    return (
      <div
        role="group"
        data-undo-replan={proposalId}
        aria-label={endOutage ? "Undo putting the lift back in service" : "Undo this re-plan"}
        onKeyDown={(e) => {
          if (e.key === "Escape" && !busy) {
            e.stopPropagation();
            setState({ step: "idle" }, triggerRef);
          }
        }}
        className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm"
      >
        <span className="font-medium">
          {endOutage
            ? "Undo this? The lift goes back out of service; jobs stay where they are."
            : "Undo this re-plan? Customers who were already told get a correction."}
        </span>
        <span className="flex items-center gap-1.5">
          <Button
            size="xs"
            onClick={run}
            disabled={busy}
            aria-label={busy ? undefined : endOutage ? "Yes, undo: take the lift out of service again" : undefined}
            className="bg-red-700 text-white hover:bg-red-700/90 max-sm:h-9 max-sm:px-3 dark:bg-red-600"
          >
            {busy ? <Loader2 data-icon="inline-start" className="animate-spin" aria-hidden /> : <Undo2 data-icon="inline-start" aria-hidden />}
            {/* Not "Undo re-plan" again: that is the button that opened this question. */}
            {busy ? "Undoing…" : endOutage ? "Yes, undo" : "Yes, undo re-plan"}
          </Button>
          <Button ref={keepRef} size="xs" variant="ghost" onClick={() => setState({ step: "idle" }, triggerRef)} disabled={busy} className="max-sm:h-9">
            Keep it
          </Button>
        </span>
      </div>
    );
  }
  const refusal =
    state.step === "refused" ? (
      <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-400">
        {state.reason}
        {/* The job ids, unless the reason already names every one of them. */}
        {state.blockers.some((b) => !state.reason.includes(b)) && (
          <span className="block font-normal">Blocking: {state.blockers.join(", ")}</span>
        )}
      </p>
    ) : null;
  if (compact && refusal) {
    return (
      <div data-undo-replan={proposalId} className="flex basis-full items-start gap-2">
        <div className="min-w-0 flex-1">{refusal}</div>
        <Button ref={okRef} size="xs" variant="ghost" onClick={() => setState({ step: "idle" }, triggerRef)} className="shrink-0 max-sm:h-9">
          OK
        </Button>
      </div>
    );
  }
  return (
    <div data-undo-replan={proposalId} className="flex flex-col items-start gap-1">
      <Button
        ref={triggerRef}
        size="xs"
        variant="outline"
        onClick={() => setState({ step: "confirm" }, keepRef)}
        // "Undo" alone is ambiguous next to other cards: say what it undoes.
        aria-label={endOutage ? "Undo putting the lift back in service" : "Undo re-plan"}
        className="max-sm:h-9 max-sm:px-3"
      >
        <Undo2 data-icon="inline-start" aria-hidden />
        Undo
      </Button>
      {refusal}
    </div>
  );
}

/** proposalId -> lift, from propose_end_outage lines, so "Applied" can say which lift is back. */
const endOutageLift = new Map<string, string>();

/** The lift an end-outage proposal put back: from its chat line, else from the proposal itself. */
function useEndedLift(proposalId: string | undefined, enabled: boolean) {
  const known = proposalId ? endOutageLift.get(proposalId) : undefined;
  const [fetched, setFetched] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled || !proposalId || known) return;
    let alive = true;
    fetch(`/api/proposals/${encodeURIComponent(proposalId)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((p: { endOutage?: { liftId?: string } | null } | null) => {
        if (alive && p?.endOutage?.liftId) setFetched(p.endOutage.liftId);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [proposalId, enabled, known]);
  return known ?? fetched;
}

type ApplyResult = {
  ok: boolean;
  proposalId?: string;
  applied?: string[];
  outageRecorded?: boolean;
  /** An end-outage proposal ("Lift 2 is fixed") put its lift back in service (#87). */
  outageEnded?: boolean;
  messagesQueued?: number;
  undoable?: boolean;
  reason?: string;
};

/** The chat's "Applied" line: Undo for the lead only, while the server says it can be undone. */
function AppliedLine({ r }: { r: ApplyResult }) {
  const canUndo = useCanUndo();
  const ended = r.outageEnded === true;
  const lift = useEndedLift(r.proposalId, ended);
  const moved = r.applied?.length ?? 0;
  const queued = r.messagesQueued ?? 0;
  return (
    <div>
      {ended ? (
        <Line icon={Wrench} tone="ok">
          {lift ?? "The lift"} back in service
          {moved > 0 ? `, ${count(moved, "job", "jobs")} moved` : ""}
          {queued > 0 ? `, ${count(queued, "customer message", "customer messages")} queued` : ""}
        </Line>
      ) : (
        <Line icon={CheckCircle2} tone="ok">
          Applied: {count(moved, "job", "jobs")} moved{r.outageRecorded ? ", outage recorded" : ""},{" "}
          {count(queued, "customer message", "customer messages")} queued
        </Line>
      )}
      {canUndo && r.undoable && r.proposalId && (
        <div className="py-1 pl-6">
          <UndoReplan proposalId={r.proposalId} endOutage={ended} />
        </div>
      )}
    </div>
  );
}

type ProposeResult = { ok: boolean; proposalId?: string; problems?: string[] };

/** The server rejected a proposal: its reasons, in red. */
function Rejected({ problems }: { problems?: string[] }) {
  return (
    <Line icon={ShieldAlert} tone="refused">
      The server rejected this plan:
      <ul className="list-disc pl-4">
        {(problems ?? ["unknown problem"]).slice(0, 4).map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      The agent revises and tries again.
    </Line>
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
          Plan for {parameters.liftId} out until {dayLabel(parameters.untilDay)}: {r.changes?.length ?? 0} of{" "}
          {count(r.affectedJobs?.length ?? 0, "job", "jobs")} placed{r.checkedByServer ? ", every move passes the server's checks" : ""}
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
        return <Line icon={Loader2}>Drafting a re-plan{parameters.changes ? ` (${count(parameters.changes.length, "change", "changes")})` : ""}…</Line>;
      }
      const r = parse<ProposeResult>(result);
      if (r?.ok) return <Line icon={CheckCircle2} tone="ok">Proposal saved: {count(parameters.changes.length, "change", "changes")}, waiting for approval</Line>;
      return <Rejected problems={r?.problems} />;
    },
  });

  // "Lift 2 is fixed": a proposal to end an outage, through the same approval, apply and undo path.
  useRenderTool({
    name: "propose_end_outage",
    agentId: AGENT,
    parameters: z.object({ liftId: z.string() }),
    render: ({ status, parameters, result }) => {
      if (status !== "complete") return <Line icon={Loader2}>Drafting the end of the {parameters.liftId ?? "lift"} outage…</Line>;
      const r = parse<ProposeResult>(result);
      if (r?.ok) {
        if (r.proposalId) endOutageLift.set(r.proposalId, parameters.liftId);
        return (
          <Line icon={Wrench} tone="ok">
            Proposal saved: {parameters.liftId} back in service, waiting for approval
          </Line>
        );
      }
      return <Rejected problems={r?.problems} />;
    },
  });

  useRenderTool({
    name: "apply_proposal",
    agentId: AGENT,
    parameters: z.object({ proposalId: z.string() }),
    render: ({ status, result }) => {
      if (status !== "complete") return <Line icon={Loader2}>Applying the approved plan…</Line>;
      const r = parse<ApplyResult>(result);
      if (!r?.ok) return <Line icon={Ban} tone="refused">Refused by the server: {r?.reason ?? "not approved"}</Line>;
      return <AppliedLine r={r} />;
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
