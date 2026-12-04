"use client";

import { useEffect, useState } from "react";
import { check, type Role } from "@/lib/capabilities";

/**
 * May the signed-in user switch the board to "Agent's view"? It shows the whole day, so
 * only roles with whole-board access (the capability table's "board.view": yes) may.
 * The route checks the same; this only decides whether the switch is drawn.
 */
export function useAgentViewAccess() {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch("/api/session", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((user: { role?: Role } | null) => {
        if (alive && user?.role) setAllowed(check(user.role, "board.view").ok);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return allowed;
}
