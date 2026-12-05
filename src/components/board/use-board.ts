"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FriendlyError, SignedOutError, asFriendly, httpFailure } from "./failures";
import type { ViewPlan } from "./model";

const POLL_MS = 4000;
/**
 * Failed polls in a row after which the next good plan counts as a recovery and is drawn
 * quietly. One failed poll is a blip: a re-plan the lead just approved still glides in.
 */
const OUTAGE_POLLS = 2;
const IS_DEV = process.env.NODE_ENV === "development";

export type SampleName = "before" | "after";

/** "board": the staff board (names and plates). "agent": exactly what the agent's tools receive. */
export type BoardSource = "board" | "agent";
const SOURCE_URL: Record<BoardSource, string> = { board: "/api/board", agent: "/api/board/agent-view" };

/** Sample days for building the board without API keys (development only). */
async function loadSample(name: SampleName): Promise<ViewPlan> {
  const mod =
    name === "before"
      ? await import("@/data/fixtures/board-before-replan.json")
      : await import("@/data/fixtures/board-after-replan.json");
  return mod.default as ViewPlan;
}

/** Throws a SignedOutError (401) or a FriendlyError: never the server's raw text. */
async function fetchBoard(source: BoardSource): Promise<ViewPlan> {
  const r = await fetch(SOURCE_URL[source], { cache: "no-store" }).catch((e) => {
    throw asFriendly(e);
  });
  if (r.status === 401) throw new SignedOutError();
  if (!r.ok) throw new FriendlyError(httpFailure(r.status));
  const body = await r.json().catch(() => null);
  if (!body || !Array.isArray(body.jobs)) throw new FriendlyError("The workshop server sent an unreadable plan.");
  return body as ViewPlan;
}

/**
 * Polls the board API every 4 seconds (/api/board, or /api/board/agent-view for the
 * "Agent's view"). `onBeforeChange` runs right before a new
 * plan is rendered, so the board can capture block positions for the Flip.
 * In development, when the API is unreachable (no .env.local), it serves the sample day.
 */
export function useBoard(onBeforeChange: (prev: ViewPlan | null, next: ViewPlan) => void, source: BoardSource = "board") {
  const [plan, setPlan] = useState<ViewPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [sample, setSample] = useState<SampleName | null>(null);
  const [attempt, setAttempt] = useState(0);
  /** When a poll fails after a good one: the time of the plan still on screen. */
  const [staleSince, setStaleSince] = useState<Date | null>(null);

  // Switching the view is not a change: drop the plan (the board shows its loading state)
  // and draw the other view from scratch, without the move animation or "What changed".
  const [shownSource, setShownSource] = useState(source);
  if (shownSource !== source) {
    setShownSource(source);
    setPlan(null);
    setError(null);
    setSignedOut(false);
    setStaleSince(null);
  }
  const sourceRef = useRef(source);
  const quiet = useRef(false);
  /** Failed polls in a row: after OUTAGE_POLLS, the next good plan is a recovery, not a change. */
  const failedPolls = useRef(0);
  const lastOkAt = useRef<Date | null>(null);

  const planRef = useRef<ViewPlan | null>(null);
  const sigRef = useRef("");
  const sampleRef = useRef<SampleName | null>(null);
  const beforeChange = useRef(onBeforeChange);
  useEffect(() => {
    beforeChange.current = onBeforeChange;
  });

  const show = useCallback((next: ViewPlan) => {
    const sig = JSON.stringify(next);
    // Taken before the check below, so an unchanged plan also uses up the quiet turn.
    const silent = quiet.current;
    quiet.current = false;
    if (sig === sigRef.current) return; // nothing changed: no re-render, no animation
    if (!silent) beforeChange.current(planRef.current, next);
    sigRef.current = sig;
    planRef.current = next;
    setPlan(next);
  }, []);

  useEffect(() => {
    let alive = true;
    if (sourceRef.current !== source) {
      sourceRef.current = source;
      planRef.current = null;
      sigRef.current = "";
      quiet.current = true;
      failedPolls.current = 0;
      lastOkAt.current = null;
    }
    const load = async () => {
      if (sampleRef.current) return; // on sample data, only the sample switch changes the plan
      try {
        const next = await fetchBoard(source);
        if (!alive) return;
        // Back after an outage: whatever changed meanwhile is drawn quietly, without
        // the move animation or "What changed" (the lead didn't see it happen).
        if (failedPolls.current >= OUTAGE_POLLS) quiet.current = true;
        failedPolls.current = 0;
        show(next);
        lastOkAt.current = new Date();
        setStaleSince(null);
        setError(null);
        setSignedOut(false);
      } catch (e) {
        if (!alive) return;
        if (IS_DEV && source === "board" && !planRef.current) {
          sampleRef.current = "before";
          setSample("before");
          show(await loadSample("before"));
          return;
        }
        failedPolls.current += 1;
        // Keep the last plan on screen and say how old it is.
        if (planRef.current) setStaleSince(lastOkAt.current);
        setSignedOut(e instanceof SignedOutError);
        setError(asFriendly(e).message);
      }
    };
    load();
    const t = setInterval(load, POLL_MS);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [show, attempt, source]);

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

  return { plan, error, signedOut, staleSince, retry, sample, switchSample };
}
