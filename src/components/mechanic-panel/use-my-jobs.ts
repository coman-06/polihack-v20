"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { BoardJob, Plan } from "@/components/board/model";

const POLL_MS = 5000;
const IS_DEV = process.env.NODE_ENV === "development";

export type JobStatus = "scheduled" | "in_progress" | "done";

/** GET /api/board answered 401: the staff session has ended. */
class SignedOutError extends Error {}

async function fetchPlan(): Promise<Plan> {
  const r = await fetch("/api/board", { cache: "no-store" });
  if (r.status === 401) throw new SignedOutError("Signed out");
  const body = await r.json().catch(() => null);
  if (!r.ok || !body || !Array.isArray(body.jobs)) throw new Error(body?.error ?? `HTTP ${r.status}`);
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

  const [attempt, setAttempt] = useState(0);
  const reload = useRef<() => void>(() => {});

  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (sampleRef.current) return;
      try {
        const next = await fetchPlan();
        if (!alive) return;
        hasPlan.current = true;
        setPlan(next);
        setError(null);
        setSignedOut(false);
      } catch (e) {
        if (!alive) return;
        if (IS_DEV && !hasPlan.current) {
          sampleRef.current = true;
          hasPlan.current = true;
          setSample(true);
          setPlan(await loadSample(mechanicId, role));
          return;
        }
        setSignedOut(e instanceof SignedOutError);
        setError(e instanceof Error ? e.message : String(e));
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

  /** Calls the status API. Resolves to the server's refusal message, or null when it worked. */
  const setStatus = useCallback(
    async (jobId: string, status: JobStatus): Promise<string | null> => {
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
          body: JSON.stringify({ status }),
        });
        const body = await r.json().catch(() => null);
        if (!r.ok) return body?.error ?? `The workshop server answered ${r.status}.`;
        apply();
        reload.current();
        return null;
      } catch {
        return "Couldn't reach the workshop server. Check the connection and try again.";
      }
    },
    [],
  );

  const jobs = plan ? [...plan.jobs].sort(byStart) : [];
  return { plan, jobs, error, signedOut, sample, retry, setStatus };
}
