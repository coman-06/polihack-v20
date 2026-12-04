"use client";

import { CopilotSidebar, useDefaultRenderTool } from "@copilotkit/react-core/v2";
import { Board } from "@/components/board";
import { useApprovalTool } from "@/components/approval-card";

export function WorkshopView() {
  useApprovalTool();
  // Show every tool call the agent makes, so people can watch it work.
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
