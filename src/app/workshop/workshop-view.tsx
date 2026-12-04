"use client";

import { CopilotSidebar, useDefaultRenderTool } from "@copilotkit/react-core/v2";
import { Board } from "@/components/board";
import { useApprovalTool } from "@/components/approval-card";
import { AgentModeToggle } from "@/components/agent-mode-toggle";
import { DemoResetButton } from "@/components/demo-reset-button";
import { MechanicPanel, type MechanicPanelProps } from "@/components/mechanic-panel";
import { useWorkshopToolCards } from "@/components/workshop-tool-cards";

export function WorkshopView({ user }: { user: MechanicPanelProps }) {
  useApprovalTool();
  // Every tool call the agent makes is shown, so people can watch it work:
  // readable lines for our tools, the default card for anything else.
  useWorkshopToolCards();
  useDefaultRenderTool();
  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Workshop</h1>
          <p className="text-sm text-muted-foreground">Today&apos;s plan, by lift</p>
        </div>
        {user.role === "lead" && (
          <div className="flex items-center gap-2">
            <AgentModeToggle />
            <DemoResetButton />
          </div>
        )}
      </header>
      <MechanicPanel {...user} />
      <Board />
      <CopilotSidebar agentId="workshop" defaultOpen />
    </main>
  );
}
