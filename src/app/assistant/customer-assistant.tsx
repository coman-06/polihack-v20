"use client";

import { CopilotChat } from "@copilotkit/react-core/v2";
import { EyeOff, Stethoscope, Tag } from "lucide-react";
import { FRONTDESK } from "@/components/frontdesk-tools";
import { cn } from "@/lib/utils";
import { CHAT_FRAME, ChatWelcome, ConnectionNotice, PAGE, TITLE, useKeepInputFocus } from "./staff-assistant";
import { CHAT_INPUT, CHAT_MESSAGE_VIEW } from "./chat-slots";

// The one-click starters are CopilotKit suggestions, registered once in
// src/components/agent-tools/customer-frontend-tools.tsx; the chat shows them before the first message.

/**
 * CopilotKit draws the composer's send and attach buttons at 36 px and the suggestion pills at 28 px:
 * 44 px on a phone. Also used by My car's chat panel.
 */
export const CHAT_TOUCH =
  "max-sm:[&_button[aria-label='Send_message']]:size-11 max-sm:[&_button[aria-label='Stop_generating']]:size-11 max-sm:[&_[data-slot=suggestion-pill]]:min-h-11 max-sm:[&_[data-slot=suggestion-pill]]:px-3.5";

const PROMISES = [
  { icon: Tag, text: "Jobs from our price list get a price and a slot" },
  { icon: Stethoscope, text: "Anything else goes to a mechanic, no guessing" },
  { icon: EyeOff, text: "No assistant sees your name, email or plate; your phone only for WhatsApp updates you confirm" },
];

/** The customer Assistant tab: the front desk, full page. The same conversation as the chat panel on My car. */
export function CustomerAssistant({ firstName }: { firstName: string }) {
  const { chatRef, empty } = useKeepInputFocus(FRONTDESK);
  const name = firstName.split(" ")[0];

  return (
    <main className={PAGE}>
      <header className="flex flex-col gap-1.5">
        <h1 className={TITLE}>What&apos;s wrong with your car, {name}?</h1>
        <p className="max-w-[62ch] text-pretty text-muted-foreground">
          Describe the problem in your own words, in Romanian or English, book a slot, or ask how your car is doing.
        </p>
        {/* Three short promises before the first message. On a phone, and once the conversation runs, the
            line above says enough and the chat needs the room. */}
        <ul className={cn("mt-1 hidden flex-wrap gap-x-5 gap-y-1.5 text-sm", empty && "sm:flex")}>
          {PROMISES.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-2 text-muted-foreground">
              <Icon className="size-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden />
              {text}
            </li>
          ))}
        </ul>
      </header>

      <div ref={chatRef} className={cn(CHAT_FRAME, CHAT_TOUCH)}>
        <ConnectionNotice fallback="You can still see your bookings on My car; try again in a moment." />
        <CopilotChat
          agentId={FRONTDESK}
          messageView={CHAT_MESSAGE_VIEW}
          input={CHAT_INPUT}
          className="h-full min-h-0 flex-1"
          welcomeScreen={ChatWelcome}
          labels={{ chatInputPlaceholder: "e.g. the brake light is out, or a noise when braking…" }}
        />
      </div>
    </main>
  );
}
