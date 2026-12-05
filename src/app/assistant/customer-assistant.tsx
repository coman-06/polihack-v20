"use client";

import { CopilotChat, useAgent } from "@copilotkit/react-core/v2";
import { useEffect, useRef } from "react";
import { EyeOff, Stethoscope, Tag } from "lucide-react";
import { FRONTDESK } from "@/components/frontdesk-tools";

// The one-click starters are CopilotKit suggestions, registered once in
// src/components/agent-tools/customer-frontend-tools.tsx; the chat shows them before the first message.

const PROMISES = [
  { icon: Tag, text: "Jobs from our price list get a price and a slot" },
  { icon: Stethoscope, text: "Anything else goes to a mechanic, no guessing" },
  { icon: EyeOff, text: "The assistant never sees your name, phone or plate" },
];

/** The customer Assistant tab: the front desk, full page. The same conversation as the chat panel on My car. */
export function CustomerAssistant({ firstName }: { firstName: string }) {
  const { agent } = useAgent({ agentId: FRONTDESK });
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
    // Projector: the muted grey is 4.7:1 on white but 3.4:1 washed out; this page uses a darker one (7.6:1, 4.9:1).
    // The chat sets the grey again on each of its parts (unlayered CSS, hence the !), so they get it too, in light mode.
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 pt-8 pb-6 sm:px-6 sm:pt-12 [--muted-foreground:oklch(0.44_0_0)] dark:[--muted-foreground:oklch(0.708_0_0)] [html:not(.dark)_&_[data-copilotkit]]:[--muted-foreground:oklch(0.44_0_0)]!">
      <header className="flex flex-col gap-3">
        <p className="text-sm font-medium text-muted-foreground">Assistant</p>
        <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
          What&apos;s wrong with your car, {name}?
        </h1>
        <p className="max-w-[56ch] text-pretty text-muted-foreground">
          Describe it in your own words, in Romanian or English. Simple jobs get a price and a slot right away; anything
          else goes to a mechanic. We never guess a diagnosis online.
        </p>
        <ul className="mt-1 hidden flex-wrap gap-x-5 gap-y-2 text-sm sm:flex">
          {PROMISES.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-2 text-muted-foreground">
              <Icon className="size-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden />
              {text}
            </li>
          ))}
        </ul>
      </header>

      <div ref={chatRef} className="flex min-h-[32rem] flex-1 flex-col overflow-hidden rounded-xl border bg-card shadow-xs">
        <CopilotChat
          agentId={FRONTDESK}
          className="h-full min-h-0 flex-1"
          labels={{
            welcomeMessageText: "Tell us what your car is doing",
            chatInputPlaceholder: "e.g. the brake light is out, or a noise when braking…",
          }}
        />
      </div>
    </main>
  );
}
