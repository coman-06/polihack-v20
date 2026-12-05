"use client";

import { useLayoutEffect, useState } from "react";
import { CopilotSidebar, useCopilotChatConfiguration, useDefaultRenderTool } from "@copilotkit/react-core/v2";
import { cn } from "@/lib/utils";
import { Board } from "@/components/board";
import { useApprovalTool } from "@/components/approval-card";
import { AgentModeToggle } from "@/components/agent-mode-toggle";
import { DemoResetButton } from "@/components/demo-reset-button";
import { MechanicPanel, type MechanicPanelProps } from "@/components/mechanic-panel";
import { useWorkshopToolCards } from "@/components/workshop-tool-cards";

/** Below 768 px CopilotKit lays the chat over the whole page (its own breakpoint, and Tailwind's md). */
const PHONE = "(max-width: 767px)";

export function WorkshopView({ user }: { user: MechanicPanelProps }) {
  useApprovalTool();
  // Every tool call the agent makes is shown, so people can watch it work:
  // readable lines for our tools, the default card for anything else.
  useWorkshopToolCards();
  useDefaultRenderTool();

  // The chat starts open on a laptop, where the demo needs it, and closed on a phone, where it
  // would cover the board. Its open state is CopilotKit's chat state, the one "Report a problem"
  // opens. The server can't know the width, so it renders the chat open (no hydration mismatch);
  // on a phone the chat stays hidden until it has been closed, so it never flashes over the board.
  const chat = useCopilotChatConfiguration();
  const setChatOpen = chat?.setModalOpen;
  const [chatReady, setChatReady] = useState(false);
  useLayoutEffect(() => {
    setChatOpen?.(!window.matchMedia(PHONE).matches);
    // From the next frame, when it's already closed: no slide-out on load.
    const frame = requestAnimationFrame(() => setChatReady(true));
    return () => cancelAnimationFrame(frame);
  }, [setChatOpen]);

  return (
    // Compact: at the demo zoom (1152x720, chat open) the whole day must fit on screen.
    // On short laptop screens the gaps tighten a little more, so the last lift still shows
    // with the "What changed" strip and the Agent's view banner both open.
    // A darker --ring here: the default focus ring (light grey at 50%) is hard to see when
    // tabbing through the board; this makes it about 3:1 on white, light on dark in dark mode.
    <main
      className={cn(
        "flex flex-1 flex-col gap-3 px-4 py-3 [--ring:oklch(0.269_0_0)] sm:px-5 dark:[--ring:oklch(0.922_0_0)] [@media(max-height:820px)_and_(min-width:640px)]:gap-2 [@media(max-height:820px)_and_(min-width:640px)]:pt-2",
        !chatReady && "max-md:[&_[data-copilot-sidebar]]:hidden!",
      )}
    >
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
      <CopilotSidebar agentId="workshop" open={chat?.isModalOpen ?? true} onOpenChange={setChatOpen} />
    </main>
  );
}
