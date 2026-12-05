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
async function fetchBoard(source: BoardSource, day: string | null): Promise<ViewPlan> {
  const url = day ? `${SOURCE_URL[source]}?day=${encodeURIComponent(day)}` : SOURCE_URL[source];
  const r = await fetch(url, { cache: "no-store" }).catch((e) => {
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
 *
 * `day` is YYYY-MM-DD, or null for today. Switching day keeps the last plan on screen until
 * the new day arrives: `current` is false meanwhile, and `error` is that day's failure.
 */
export function useBoard(
  onBeforeChange: (prev: ViewPlan | null, next: ViewPlan) => void,
  source: BoardSource = "board",
  day: string | null = null,
) {
  const key = `${source}|${day ?? ""}`;
  const [plan, setPlan] = useState<ViewPlan | null>(null);
  /** Which source and day the plan on screen came from. */
  const [planKey, setPlanKey] = useState<string | null>(null);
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
  // Switching day is not a change either, but the board stays: the last day is drawn
  // (dimmed) until the new one arrives, so the screen never goes blank or flashes an error.
  const [shownDay, setShownDay] = useState(day);
  if (shownDay !== day) {
    setShownDay(day);
    setError(null);
    setSignedOut(false);
    setStaleSince(null);
  }
  const sourceRef = useRef(source);
  const keyRef = useRef(key);
  /** A plan has been shown at least once: from then on, no switch to the sample day. */
  const everShown = useRef(false);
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

  const show = useCallback((next: ViewPlan, k: string) => {
    const sig = JSON.stringify(next);
    // Taken before the check below, so an unchanged plan also uses up the quiet turn.
    const silent = quiet.current;
    quiet.current = false;
    if (sig === sigRef.current) return; // nothing changed: no re-render, no animation
    if (!silent) beforeChange.current(planRef.current, next);
    sigRef.current = sig;
    planRef.current = next;
    everShown.current = true;
    setPlan(next);
    setPlanKey(k);
  }, []);

  useEffect(() => {
    let alive = true;
    if (keyRef.current !== key) {
      keyRef.current = key;
      // Another view: drawn quietly. Another day: the board itself resets its marks and strip.
      if (sourceRef.current !== source) quiet.current = true;
      sourceRef.current = source;
      planRef.current = null;
      sigRef.current = "";
      failedPolls.current = 0;
      lastOkAt.current = null;
    }
    const load = async () => {
      if (sampleRef.current) return; // on sample data, only the sample switch changes the plan
      try {
        const next = await fetchBoard(source, day);
        if (!alive) return;
        // Back after an outage: whatever changed meanwhile is drawn quietly, without
        // the move animation or "What changed" (the lead didn't see it happen).
        if (failedPolls.current >= OUTAGE_POLLS) quiet.current = true;
        failedPolls.current = 0;
        show(next, key);
        lastOkAt.current = new Date();
        setStaleSince(null);
        setError(null);
        setSignedOut(false);
      } catch (e) {
        if (!alive) return;
        if (IS_DEV && source === "board" && !everShown.current) {
          sampleRef.current = "before";
          setSample("before");
          show(await loadSample("before"), key);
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
  }, [show, attempt, source, day, key]);

  const retry = useCallback(() => {
    setError(null);
    setAttempt((n) => n + 1);
  }, []);

  const switchSample = useCallback(
    async (name: SampleName) => {
      sampleRef.current = name;
      setSample(name);
      show(await loadSample(name), keyRef.current);
    },
    [show],
  );

  // The sample day is one fixed day: it is always "current".
  return { plan, current: sample !== null || planKey === key, error, signedOut, staleSince, retry, sample, switchSample };
}
