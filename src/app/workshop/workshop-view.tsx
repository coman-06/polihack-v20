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
    // Compact: at the demo zoom (1152x720, chat open) the whole day must fit on screen.
    // A darker --ring here: the default focus ring (light grey at 50%) is hard to see when
    // tabbing through the board; this makes it about 3:1 on white, light on dark in dark mode.
    <main className="flex flex-1 flex-col gap-3 px-4 py-3 [--ring:oklch(0.269_0_0)] sm:px-5 dark:[--ring:oklch(0.922_0_0)]">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <h1 className="text-xl font-semibold">Workshop</h1>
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
