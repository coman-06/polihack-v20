"use client";

import { useEffect } from "react";

// How many chat cards are waiting for the person (a booking, move, approval or job-update card).
// While one waits, a typed message would only be queued behind it, out of sight: the chat's input
// keeps the text and says to answer the card first (see GuardedInput in app/assistant/chat-slots).
let waiting = 0;

export const cardIsWaiting = () => waiting > 0;

/** Counts this card as waiting while `isWaiting` is true. */
export function useWaitingCard(isWaiting: boolean) {
  useEffect(() => {
    if (!isWaiting) return;
    waiting += 1;
    return () => {
      waiting -= 1;
    };
  }, [isWaiting]);
}
