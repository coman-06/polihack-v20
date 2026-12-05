"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { CopilotChat, CopilotKitCoreRuntimeConnectionStatus as Status, useAgent, useCopilotKit } from "@copilotkit/react-core/v2";
import { ArrowRight, LoaderCircle, RotateCw, Sparkles, WifiOff } from "lucide-react";
import { workshopSuggestions } from "@/components/agent-tools/workshop-frontend-tools";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** The chat's connection to the agent runtime, so the page can say when it isn't there yet. */
function useRuntimeStatus() {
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

/** The staff Assistant tab: the workshop agent, full page. The same conversation as the chat panel on the board. */
export function StaffAssistant({ firstName, role }: { firstName: string; role: "mechanic" | "lead" }) {
  const { agent } = useAgent({ agentId: "workshop" });
  const empty = agent.messages.length === 0;
  const status = useRuntimeStatus();
  const chatRef = useRef<HTMLDivElement>(null);

  // The chat swaps its input for a new one when the first message moves it out of the
  // welcome view, and keyboard focus falls to the page. Put it back in the new input.
  useEffect(() => {
    if (empty || document.activeElement !== document.body) return;
    const id = requestAnimationFrame(() => chatRef.current?.querySelector("textarea")?.focus());
    return () => cancelAnimationFrame(id);
  }, [empty]);

  const name = firstName.split(" ")[0];
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 pt-8 pb-6 sm:px-6 sm:pt-12">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium text-muted-foreground">Assistant</p>
          <Link href="/workshop" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}>
            Open the board
            <ArrowRight data-icon="inline-end" aria-hidden />
          </Link>
        </div>
        <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
          What&apos;s happening in the workshop, {name}?
        </h1>
        <p className="max-w-[60ch] text-pretty text-muted-foreground">
          {role === "lead"
            ? "Tell the assistant about a broken lift or a mechanic who is off, and it works out a new plan for the day. Nothing changes until you approve it."
            : "Tell the assistant about a broken lift or a problem with a job, and it works out a new plan. The lead mechanic approves it before anything changes."}
        </p>
      </header>

      {status === Status.Error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-amber-500/40 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:bg-amber-950/40 dark:text-amber-100"
        >
          <WifiOff className="size-4 shrink-0" aria-hidden />
          <p className="min-w-0 flex-1">
            The assistant isn&apos;t reachable right now. The board still works; try again in a moment.
          </p>
          <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
            <RotateCw data-icon="inline-start" aria-hidden />
            Try again
          </Button>
        </div>
      ) : status !== Status.Connected ? (
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
          Connecting to the assistant…
        </p>
      ) : (
        empty && (
          // The chat shows these as buttons too; this says what they are for, for a first-time user.
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <Sparkles className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              Start with one of the suggestions in the chat, such as &ldquo;{workshopSuggestions(role)[0].title}&rdquo;, or
              write your own.
            </span>
          </p>
        )
      )}

      <div ref={chatRef} className="flex min-h-[32rem] flex-1 flex-col overflow-hidden rounded-xl border bg-card shadow-xs">
        <CopilotChat
          agentId="workshop"
          className="h-full min-h-0 flex-1"
          labels={{
            welcomeMessageText: "Report a problem or ask about today's plan",
            chatInputPlaceholder: "e.g. Lift 2 is down until Thursday",
          }}
        />
      </div>
    </main>
  );
}
