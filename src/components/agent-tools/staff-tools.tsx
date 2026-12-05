"use client";

import { useDefaultRenderTool } from "@copilotkit/react-core/v2";
import { useApprovalTool } from "@/components/approval-card";
import { useJobBriefCard } from "@/components/job-brief-card";
import { useJobUpdateTool } from "@/components/job-update-card";
import { usePartsCard } from "@/components/parts-card";
import { useTesterCard } from "@/components/tester-card";
import { useWorkshopToolCards } from "@/components/workshop-tool-cards";
import { useWorkshopFrontendTools, useWorkshopSuggestions } from "./workshop-frontend-tools";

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
  return null;
}
