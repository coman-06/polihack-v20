"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { CopilotChat, CopilotKitCoreRuntimeConnectionStatus as Status, useAgent, useCopilotKit } from "@copilotkit/react-core/v2";
import { ArrowRight, LoaderCircle, RotateCw, WifiOff } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CHAT_INPUT, CHAT_MESSAGE_VIEW, CHAT_TOUCH } from "./chat-slots";

// Shared by both Assistant pages (customer and staff): the page frame, the chat's welcome
// layout and the connection notice. Tools and suggestions are registered in src/components/agent-tools/.

/**
 * The page fills the window under the 57 px site header, so the chat scrolls inside its frame and its
 * input stays at the bottom, also above a phone's keyboard (dvh). Below 34rem the page scrolls instead.
 * Projector: the muted grey is 4.7:1 on white but 3.4:1 washed out; these pages use a darker one (7.6:1,
 * 4.9:1). The chat sets the grey again on each of its parts (unlayered CSS, hence the !), so they get it too.
 */
export const PAGE =
  "mx-auto flex h-[calc(100dvh-3.5625rem)] min-h-[34rem] w-full max-w-3xl flex-col gap-4 px-4 pt-5 pb-4 sm:gap-5 sm:px-6 sm:pt-8 " +
  "[--muted-foreground:oklch(0.44_0_0)] dark:[--muted-foreground:oklch(0.708_0_0)] [html:not(.dark)_&_[data-copilotkit]]:[--muted-foreground:oklch(0.44_0_0)]!";

export const TITLE = "text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-3xl";

/** The chat's frame: its own scroll area, so long cards never scroll the page. */
export const CHAT_FRAME = "relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card shadow-xs";

/**
 * Before the first message: the suggestions right above the input, at the bottom where the
 * conversation's input will be, so nothing jumps when it starts. The page's heading already
 * says what to do, so the chat repeats no heading of its own.
 */
export function ChatWelcome({ input, suggestionView }: { input: React.ReactElement; suggestionView: React.ReactElement }) {
  return (
    <div className="flex h-full min-h-0 flex-col justify-end gap-2 overflow-y-auto pt-4 pb-1">
      {/* The label shows only with its suggestions: not while the chat connects, nor when the runtime is down. */}
      <div className="flex flex-col gap-2 not-has-[button]:hidden">
        <p className="px-4 text-sm font-medium text-muted-foreground max-sm:px-3">Start with one of these, or write your own:</p>
        {/* On a phone the chat drops its side padding: keep the pills off the frame, in line with the label,
            and make them thumb-sized (44 px). */}
        <div className="max-sm:px-3 max-sm:[&_button]:min-h-11 max-sm:[&_button]:px-3.5">{suggestionView}</div>
      </div>
      {input}
    </div>
  );
}

/** The chat's connection to the agent runtime, so the page can say when it isn't there yet. */
export function useRuntimeStatus() {
  const { copilotkit } = useCopilotKit();
  const subscribe = useCallback(
    (onChange: () => void) => {
      const sub = copilotkit.subscribe({ onRuntimeConnectionStatusChanged: onChange });
      return () => sub.unsubscribe();
    },
    [copilotkit],
  );
  return useSyncExternalStore(
    subscribe,
    () => copilotkit.runtimeConnectionStatus,
    () => Status.Disconnected,
  );
}

/**
 * "Connecting…" while the runtime answers, or a friendly error with Try again. It sits over the
 * top of the chat, so the layout doesn't move when it comes and goes.
 */
export function ConnectionNotice({ fallback }: { fallback: string }) {
  const status = useRuntimeStatus();
  if (status === Status.Connected) return null;
  if (status === Status.Error) {
    return (
      <div
        role="alert"
        className="absolute inset-x-3 top-3 z-10 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-amber-500/40 bg-amber-50 px-4 py-3 text-sm text-amber-950 shadow-sm dark:bg-amber-950 dark:text-amber-100"
      >
        <WifiOff className="size-4 shrink-0" aria-hidden />
        <p className="min-w-0 flex-1">The assistant isn&apos;t reachable right now. {fallback}</p>
        <Button variant="outline" size="sm" className="max-sm:h-11" onClick={() => window.location.reload()}>
          <RotateCw data-icon="inline-start" aria-hidden />
          Try again
        </Button>
      </div>
    );
  }
  return (
    <p
      role="status"
      className="absolute top-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-sm whitespace-nowrap text-muted-foreground shadow-sm"
    >
      <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
      Connecting to the assistant…
    </p>
  );
}

/**
 * The chat swaps its input for a new one when the first message moves it out of the
 * welcome view, and keyboard focus falls to the page. Put it back in the new input.
 */
export function useKeepInputFocus(agentId: string) {
  const { agent } = useAgent({ agentId });
  const empty = agent.messages.length === 0;
  const chatRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (empty || document.activeElement !== document.body) return;
    const id = requestAnimationFrame(() => chatRef.current?.querySelector("textarea")?.focus());
    return () => cancelAnimationFrame(id);
  }, [empty]);
  return { chatRef, empty };
}

/** The staff Assistant tab: the workshop agent, full page. The same conversation as the chat panel on the board. */
export function StaffAssistant({ firstName, role }: { firstName: string; role: "mechanic" | "lead" }) {
  const { chatRef } = useKeepInputFocus("workshop");
  const name = firstName.split(" ")[0];

  return (
    <main className={PAGE}>
      <header className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          {/* flex-1: a long name wraps the heading instead of pushing "Open the board" onto its own line. */}
          <h1 className={cn(TITLE, "min-w-0 flex-1")}>What&apos;s happening in the workshop, {name}?</h1>
          <Link
            href="/workshop"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5 max-sm:hidden sm:mt-1")}
          >
            Open the board
            <ArrowRight data-icon="inline-end" aria-hidden />
          </Link>
        </div>
        <p className="max-w-[62ch] text-pretty text-muted-foreground">
          {role === "lead"
            ? "Report a broken lift or a mechanic who's off, find a part, or ask what to check on a job. Nothing changes until you approve it."
            : "Tell it how your job is going, report a broken lift, find a part, or ask what to check on a job. You confirm your own job updates; a new plan needs the lead mechanic's approval."}
        </p>
      </header>

      <div ref={chatRef} className={cn(CHAT_FRAME, CHAT_TOUCH)}>
        <ConnectionNotice fallback="The board still works; try again in a moment." />
        <CopilotChat
          agentId="workshop"
          messageView={CHAT_MESSAGE_VIEW}
          input={CHAT_INPUT}
          className="h-full min-h-0 flex-1"
          welcomeScreen={ChatWelcome}
          labels={{ chatInputPlaceholder: role === "lead" ? "e.g. Lift 2 is down until Thursday" : "e.g. I started J-107" }}
        />
      </div>
    </main>
  );
}
