"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Plan } from "./model";

const POLL_MS = 4000;
const IS_DEV = process.env.NODE_ENV === "development";

export type SampleName = "before" | "after";

/** Sample days for building the board without API keys (development only). */
async function loadSample(name: SampleName): Promise<Plan> {
  const mod =
    name === "before"
      ? await import("@/data/fixtures/board-before-replan.json")
      : await import("@/data/fixtures/board-after-replan.json");
  return mod.default as Plan;
}

/** GET /api/board answered 401: the staff session has ended. */
class SignedOutError extends Error {}

async function fetchBoard(): Promise<Plan> {
  const r = await fetch("/api/board", { cache: "no-store" });
  if (r.status === 401) throw new SignedOutError("Signed out");
  const body = await r.json().catch(() => null);
  if (!r.ok || !body || !Array.isArray(body.jobs)) throw new Error(body?.error ?? `HTTP ${r.status}`);
  return body as Plan;
}

/**
 * Polls GET /api/board every 4 seconds. `onBeforeChange` runs right before a new
 * plan is rendered, so the board can capture block positions for the Flip.
 * In development, when the API is unreachable (no .env.local), it serves the sample day.
 */
export function useBoard(onBeforeChange: (prev: Plan | null, next: Plan) => void) {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [sample, setSample] = useState<SampleName | null>(null);
  const [attempt, setAttempt] = useState(0);

  const planRef = useRef<Plan | null>(null);
  const sigRef = useRef("");
  const sampleRef = useRef<SampleName | null>(null);
  const beforeChange = useRef(onBeforeChange);
  useEffect(() => {
    beforeChange.current = onBeforeChange;
  });

  const show = useCallback((next: Plan) => {
    const sig = JSON.stringify(next);
    if (sig === sigRef.current) return; // nothing changed: no re-render, no animation
    beforeChange.current(planRef.current, next);
    sigRef.current = sig;
    planRef.current = next;
    setPlan(next);
  }, []);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (sampleRef.current) return; // on sample data, only the sample switch changes the plan
      try {
        const next = await fetchBoard();
        if (!alive) return;
        show(next);
        setError(null);
        setSignedOut(false);
      } catch (e) {
        if (!alive) return;
        if (IS_DEV && !planRef.current) {
          sampleRef.current = "before";
          setSample("before");
          show(await loadSample("before"));
          return;
        }
        setSignedOut(e instanceof SignedOutError);
        setError(e instanceof Error ? e.message : String(e));
      }
    };
    load();
    const t = setInterval(load, POLL_MS);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [show, attempt]);

  const retry = useCallback(() => {
    setError(null);
    setAttempt((n) => n + 1);
  }, []);

  const switchSample = useCallback(
    async (name: SampleName) => {
      sampleRef.current = name;
      setSample(name);
      show(await loadSample(name));
    },
    [show],
  );

  return { plan, error, signedOut, retry, sample, switchSample };
}
