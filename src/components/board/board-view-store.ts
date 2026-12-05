"use client";

import { useSyncExternalStore } from "react";

// What the board shows, shared between the board and anything else in this browser that
// moves it: the day switcher, and the workshop agent's frontend tools ("show me Monday",
// "show me J-107"). A module-level store, read with useSyncExternalStore; no dependency.

export type BoardFocus = { jobIds: string[]; liftId: string | null; at: number };
export type BoardViewState = { day: string | null; focus: BoardFocus | null; agentView: boolean }; // day: YYYY-MM-DD, null = today

const INITIAL: BoardViewState = { day: null, focus: null, agentView: false };

let state: BoardViewState = INITIAL;
const listeners = new Set<() => void>();

function set(patch: Partial<BoardViewState>) {
  state = { ...state, ...patch };
  for (const fn of listeners) fn();
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const boardView = {
  get(): BoardViewState {
    return state;
  },
  subscribe(fn: () => void): () => void {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  setDay(day: string | null): void {
    // A malformed day would only make the board ask the server for nonsense: treat it as today.
    const next = day && DAY.test(day) ? day : null;
    if (next !== state.day) set({ day: next });
  },
  focus(f: { jobIds?: string[]; liftId?: string }): void {
    set({ focus: { jobIds: f.jobIds ?? [], liftId: f.liftId ?? null, at: Date.now() } });
  },
  clearFocus(): void {
    if (state.focus) set({ focus: null });
  },
  setAgentView(on: boolean): void {
    if (on !== state.agentView) set({ agentView: on });
  },
};

const getServerSnapshot = () => INITIAL;

export function useBoardView(): BoardViewState {
  return useSyncExternalStore(boardView.subscribe, boardView.get, getServerSnapshot);
}

// For trying the agent's moves by hand in development:
// window.__boardView.setDay("2026-12-07"); window.__boardView.focus({ jobIds: ["J-107"] })
if (typeof window !== "undefined" && process.env.NODE_ENV === "development") {
  (window as unknown as { __boardView?: typeof boardView }).__boardView = boardView;
}
