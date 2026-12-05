"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FriendlyError, OFFLINE, SignedOutError, asFriendly, httpFailure } from "@/components/board/failures";
import type { BoardJob, Plan } from "@/components/board/model";
import { describe, fetchDestinations, myReport, needsDestinations, type MyChanges } from "./my-changes";

const POLL_MS = 5000;
/**
 * Changes this close together are one change, as on the board: the server writes a
 * re-plan row by row, so it can land over two polls; the notice still says all of it.
 */
const SAME_CHANGE_MS = 12_000;
const IS_DEV = process.env.NODE_ENV === "development";

export type JobStatus = "scheduled" | "in_progress" | "waiting_parts" | "done";

/** The longest part name the server takes with "waiting for parts", and the longest customer update. */
export const PART_MAX = 80;
export const NOTE_MAX = 200;

/** True while My jobs shows the sample day (development without a server): nothing is sent then. */
const sampleMode = { on: false };

/**
 * The one step back a mechanic can take for a Start or a Done pressed by mistake
 * (the server allows scheduled <-> in_progress <-> done; waiting for parts has Resume).
 */
export const STEP_BACK: Partial<Record<string, { to: JobStatus; label: string }>> = {
  in_progress: { to: "scheduled", label: "Not started yet" },
  done: { to: "in_progress", label: "Not done yet" },
};

/** Throws a SignedOutError (401) or a FriendlyError: never the server's raw text. */
async function fetchPlan(): Promise<Plan> {
  const r = await fetch("/api/board", { cache: "no-store" }).catch((e) => {
    throw asFriendly(e);
  });
  if (r.status === 401) throw new SignedOutError();
  if (!r.ok) throw new FriendlyError(httpFailure(r.status));
  const body = await r.json().catch(() => null);
  if (!body || !Array.isArray(body.jobs)) throw new FriendlyError("The workshop server sent an unreadable plan.");
  return body as Plan;
}

/** The sample day the board also uses in development without API keys. */
async function loadSample(mechanicId: string | undefined, role: "lead" | "mechanic"): Promise<Plan> {
  const plan = (await import("@/data/fixtures/board-before-replan.json")).default as Plan;
  return role === "mechanic" ? { ...plan, jobs: plan.jobs.filter((j) => j.mechanicId === mechanicId) } : plan;
}

const byStart = (a: BoardJob, b: BoardJob) => (a.start ?? "99:99").localeCompare(b.start ?? "99:99");

/**
 * Today's plan for the signed-in staff member. The server already narrows it:
 * a mechanic gets only their own jobs, the lead mechanic all of them.
 * Polls like the board does, so Start/Done and approved re-plans show up here too.
 */
export function useMyJobs(role: "lead" | "mechanic", mechanicId?: string) {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [sample, setSample] = useState(false);
  const sampleRef = useRef(false);
  const hasPlan = useRef(false);
  /** When a poll fails after a good one: the time of the jobs still on screen. */
  const [staleSince, setStaleSince] = useState<Date | null>(null);
  const lastOkAt = useRef<Date | null>(null);

  const [attempt, setAttempt] = useState(0);
  const reload = useRef<() => void>(() => {});

  /** What the last re-plan changed in this mechanic's own jobs (mechanics only). */
  const [changes, setChanges] = useState<MyChanges | null>(null);
  /** The last plan the server sent, compared with the next one. Kept through failed polls. */
  const shown = useRef<Plan | null>(null);
  /** The plan before the change on show: a change close behind it is reported together. */
  const changeBase = useRef<Plan | null>(null);
  const lastChangeAt = useRef(0);
  const changeSeq = useRef(0);

  useEffect(() => {
    let alive = true;

    // A mechanic's /api/board holds only their own jobs, so the board's diff of two polls is
    // already "what changed for me". Where a job went (another day or mechanic) comes from the
    // activity log, which says it in references only.
    const noteChange = async (prev: Plan | null, next: Plan) => {
      if (!prev || prev.day !== next.day) {
        // First load or a new day: nothing to compare with.
        changeBase.current = null;
        if (prev) setChanges(null);
        return;
      }
      if (!myReport(prev, next)) return;
      const now = Date.now();
      const grouped = changeBase.current !== null && now - lastChangeAt.current <= SAME_CHANGE_MS;
      if (!grouped) changeBase.current = prev;
      lastChangeAt.current = now;
      const report = myReport(changeBase.current!, next);
      const seq = ++changeSeq.current;
      if (!report) {
        // Moved and moved back within one change: nothing differs from before it any more.
        setChanges(null);
        return;
      }
      let log = needsDestinations(report) ? await fetchDestinations() : null;
      // The server writes the job first and its log entry right after: one more look if it lags.
      if (log && [...report.added, ...report.leftToday].some((j) => !log!.has(j.id))) {
        await new Promise((r) => setTimeout(r, 1500));
        log = (await fetchDestinations()) ?? log;
      }
      if (!alive || seq !== changeSeq.current) return;
      const notice = describe(report, next, mechanicId!, log);
      // Within one change, a notice with nothing left to say replaces the old one. A later change
      // with nothing to say (a new booking) leaves the last notice up.
      if (notice || grouped) setChanges(notice);
    };

    const load = async () => {
      if (sampleRef.current) return;
      try {
        const next = await fetchPlan();
        if (!alive) return;
        hasPlan.current = true;
        lastOkAt.current = new Date();
        const prev = shown.current;
        shown.current = next;
        if (role === "mechanic" && mechanicId) void noteChange(prev, next);
        setPlan(next);
        setStaleSince(null);
        setError(null);
        setSignedOut(false);
      } catch (e) {
        if (!alive) return;
        if (IS_DEV && !hasPlan.current) {
          sampleRef.current = true;
          sampleMode.on = true;
          hasPlan.current = true;
          setSample(true);
          setPlan(await loadSample(mechanicId, role));
          return;
        }
        // Keep the last jobs on screen and say how old they are.
        if (hasPlan.current) setStaleSince(lastOkAt.current);
        setSignedOut(e instanceof SignedOutError);
        setError(asFriendly(e).message);
      }
    };
    reload.current = load;
    load();
    const t = setInterval(load, POLL_MS);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [mechanicId, role, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  const dismissChanges = useCallback(() => {
    setChanges(null);
    changeBase.current = null;
  }, []);

  /**
   * Calls the status API. With "waiting_parts", `note` names the part (optional, up to 80 characters);
   * the customer sees it in their timeline. Resolves to the server's refusal message, or null when it worked.
   */
  const setStatus = useCallback(
    async (jobId: string, status: JobStatus, note?: string): Promise<string | null> => {
      const apply = () =>
        setPlan((p) => (p ? { ...p, jobs: p.jobs.map((j) => (j.id === jobId ? { ...j, status } : j)) } : p));
      if (sampleRef.current) {
        apply();
        return null;
      }
      try {
        const r = await fetch(`/api/jobs/${encodeURIComponent(jobId)}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(note?.trim() ? { status, note: note.trim() } : { status }),
        });
        if (r.status === 401) return "You've been signed out, so nothing changed. Sign in again.";
        // A 5xx is a server fault: say so plainly. Below that, the server's own refusal
        // (e.g. the capability check's "A mechanic may not: …") is written for people.
        if (r.status >= 500) return "The workshop server couldn't save this, so nothing changed. Try again.";
        const body = await r.json().catch(() => null);
        if (!r.ok) return typeof body?.error === "string" ? body.error : `${httpFailure(r.status)} Nothing changed.`;
        apply();
        reload.current();
        return null;
      } catch {
        return `${OFFLINE} Nothing changed; try again.`;
      }
    },
    [],
  );

  const jobs = plan ? [...plan.jobs].sort(byStart) : [];
  return { plan, jobs, error, signedOut, staleSince, sample, retry, setStatus, changes, dismissChanges };
}

/**
 * The job's mechanic (or the lead) sends the customer a short update about their car (up to 200
 * characters). It shows in the customer's timeline on My car. Resolves to a refusal message, or null.
 */
export async function sendJobNote(jobId: string, text: string): Promise<string | null> {
  if (sampleMode.on) return null;
  try {
    const r = await fetch(`/api/jobs/${encodeURIComponent(jobId)}/note`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (r.status === 401) return "You've been signed out, so nothing was sent. Sign in again.";
    if (r.status >= 500) return "The workshop server couldn't send this, so nothing was sent. Try again.";
    if (r.ok) return null;
    // The server's refusals (too long, personal data, not your job) are written for people.
    const body = await r.json().catch(() => null);
    return typeof body?.error === "string" ? body.error : `${httpFailure(r.status)} Nothing was sent.`;
  } catch {
    return `${OFFLINE} Nothing was sent; try again.`;
  }
}
