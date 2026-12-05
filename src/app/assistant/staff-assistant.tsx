"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { CopilotChat, useAgent } from "@copilotkit/react-core/v2";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** The staff Assistant tab: the workshop agent, full page. The same conversation as the chat panel on the board. */
export function StaffAssistant({ firstName, role }: { firstName: string; role: "mechanic" | "lead" }) {
  const { agent } = useAgent({ agentId: "workshop" });
  const empty = agent.messages.length === 0;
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
