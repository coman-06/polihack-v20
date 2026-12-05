"use client";

import { useAgent, useDefaultRenderTool } from "@copilotkit/react-core/v2";
import { useEffect } from "react";
import { useApprovalTool } from "@/components/approval-card";
import { useJobBriefCard } from "@/components/job-brief-card";
import { useJobUpdateTool } from "@/components/job-update-card";
import { usePartsCard } from "@/components/parts-card";
import { useTesterCard } from "@/components/tester-card";
import { useWorkshopToolCards } from "@/components/workshop-tool-cards";
import { useWorkshopFrontendTools, useWorkshopSuggestions } from "./workshop-frontend-tools";

const WORKSHOP_AGENT = "workshop";

/**
 * A pick on an options card (A2UI) starts a run. A second pick while that run was still going
 * was refused ("Thread ... is locked") and the first pick's approval card never appeared.
 * So the cards' buttons take no clicks while the agent runs (globals.css dims them).
 */
function useLockOptionCards() {
  const { agent } = useAgent({ agentId: WORKSHOP_AGENT, updates: [] });
  useEffect(() => {
    const root = document.documentElement;
    let picked = 0; // isRunning turns true a moment after the click
    const busy = () => agent.isRunning || Date.now() - picked < 1500;
    const onClick = (e: MouseEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest(".a2ui-surface button")) return;
      if (busy()) {
        e.preventDefault();
        e.stopPropagation();
      } else {
        picked = Date.now();
        root.setAttribute("data-agent-busy", "");
      }
    };
    document.addEventListener("click", onClick, true);
    const t = setInterval(() => root.toggleAttribute("data-agent-busy", busy()), 250);
    return () => {
      document.removeEventListener("click", onClick, true);
      clearInterval(t);
      root.removeAttribute("data-agent-busy");
    };
  }, [agent]);
}

/** The workshop agent's tools, for mechanics and the lead mechanic. Mounted once by AgentTools. */
export function StaffTools({ role }: { role: "mechanic" | "lead" }) {
  useApprovalTool();
  useJobUpdateTool();
  // Every tool call the agent makes is shown, so people can watch it work:
  // readable lines for our tools, the default card for anything else.
  useWorkshopToolCards();
  usePartsCard();
  useJobBriefCard();
  useTesterCard();
  useDefaultRenderTool();
  useWorkshopFrontendTools(role);
  useWorkshopSuggestions(role);
  useLockOptionCards();
  return null;
}
