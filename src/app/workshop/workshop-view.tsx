"use client";

import { useLayoutEffect, useState } from "react";
import { CopilotSidebar, useCopilotChatConfiguration } from "@copilotkit/react-core/v2";
import { cn } from "@/lib/utils";
import { Board } from "@/components/board";
import { MechanicPanel, type MechanicPanelProps } from "@/components/mechanic-panel";
import { CHAT_INPUT, CHAT_MESSAGE_VIEW, CHAT_TOUCH } from "@/app/assistant/chat-slots";

/** Below 768 px CopilotKit lays the chat over the whole page (its own breakpoint, and Tailwind's md). */
const PHONE = "(max-width: 767px)";

export function WorkshopView({ user }: { user: MechanicPanelProps }) {
  // The chat's tools are registered once at the root (src/components/agent-tools/), not here.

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
    // The chat panel starts below the site header (57 px), so Sign out and who's signed in stay
    // in reach with the chat open; the header reads data-chat-below-header to span the page.
    <main
      data-chat-below-header
      className={cn(
        "flex flex-1 flex-col gap-3 px-4 py-3 [--ring:oklch(0.269_0_0)] sm:px-5 dark:[--ring:oklch(0.922_0_0)] [@media(max-height:820px)_and_(min-width:640px)]:gap-2 [@media(max-height:820px)_and_(min-width:640px)]:pt-2",
        "[&_[data-copilot-sidebar]]:top-[3.5625rem]! [&_[data-copilot-sidebar]]:h-[calc(100dvh-3.5625rem)]! [&_[data-copilot-sidebar]]:max-h-[calc(100dvh-3.5625rem)]!",
        !chatReady && "max-md:[&_[data-copilot-sidebar]]:hidden!",
        // On a phone the panel's Close, send and suggestions are 44 px, as in the customer's chats.
        "max-sm:[&_aside_button[aria-label='Close']]:size-11",
        CHAT_TOUCH,
      )}
    >
      {/* On short laptop screens (the 1152x720 demo) the title is for screen readers only: the active
          "Workshop" tab and the board's own day title already say where you are, and its 36 px let the
          last lift and the legend fit with the "What changed" strip open. */}
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 [@media(max-height:820px)_and_(min-width:640px)]:sr-only">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <h1 className="text-xl font-semibold">Workshop</h1>
          <p className="text-sm text-muted-foreground">Today&apos;s plan, by lift</p>
        </div>
      </header>
      <MechanicPanel {...user} />
      <Board />
      <CopilotSidebar
        agentId="workshop"
        open={chat?.isModalOpen ?? true}
        onOpenChange={setChatOpen}
        messageView={CHAT_MESSAGE_VIEW}
        input={CHAT_INPUT}
        // Not CopilotKit's "CopilotKit Chat" / "Copilot chat sidebar", which screen readers read too.
        labels={{ modalHeaderTitle: "Workshop assistant", sidebarLabel: "Workshop assistant" }}
      />
    </main>
  );
}
