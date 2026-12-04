"use client";

import { CopilotSidebar, useDefaultRenderTool } from "@copilotkit/react-core/v2";
import { Board } from "@/components/board";
import { useApprovalTool } from "@/components/approval-card";
import { useWorkshopToolCards } from "@/components/workshop-tool-cards";

export function WorkshopView() {
  useApprovalTool();
  // Every tool call the agent makes is shown, so people can watch it work:
  // readable lines for our tools, the default card for anything else.
  useWorkshopToolCards();
  useDefaultRenderTool();
  return (
    <main className="flex flex-1 flex-col gap-6 p-6 pr-[26rem]">
      <header>
        <h1 className="text-2xl font-semibold">Workshop</h1>
        <p className="text-sm text-muted-foreground">Today&apos;s plan, by lift</p>
      </header>
      <Board />
      <CopilotSidebar agentId="workshop" defaultOpen />
    </main>
  );
}
