"use client";

import { useRouter } from "next/navigation";
import { ToolCallStatus, useConfigureSuggestions, useFrontendTool } from "@copilotkit/react-core/v2";
import { z } from "zod";
import { ExternalLink } from "lucide-react";
import { FRONTDESK } from "@/components/frontdesk-tools";

// Called once from customer-tools.tsx. Never call these hooks from a page view.

/** Frontend tools for the front-desk agent (open_my_car): their handlers run in this browser. */
export function useCustomerFrontendTools() {
  const router = useRouter();

  useFrontendTool(
    {
      name: "open_my_car",
      agentId: FRONTDESK,
      description:
        "Open the customer's My car page in their browser. Only when the customer asks to see their bookings, messages or My car page.",
      parameters: z.object({ jobId: z.string().optional() }),
      handler: async ({ jobId }, { isReplay }) => {
        // A restored chat replays its old tool calls; don't navigate again for those.
        if (!isReplay) router.push(jobId ? `/my-car#${jobId}` : "/my-car");
        return { opened: true };
      },
      render: function OpenMyCarCall({ status }) {
        return (
          <p className="flex items-center gap-2 py-0.5 text-[0.8125rem] text-muted-foreground">
            <ExternalLink className="size-3.5 shrink-0" aria-hidden />
            {status === ToolCallStatus.Complete ? "Opened My car · in this browser" : "Opening My car…"}
          </p>
        );
      },
    },
    // The handler is captured at registration; re-register if the router ever changes.
    [router],
  );
}

const SUGGESTIONS = [
  { title: "What's the status of my car?", message: "What's the status of my car right now?" },
  { title: "My brake light is out", message: "My brake light is out and I'd like it replaced." },
  { title: "I need an oil change", message: "I need an oil change. When can you fit me in?" },
  { title: "The car shakes at 110 km/h", message: "The car shakes at around 110 km/h on the highway." },
  { title: "Move my booking", message: "I'd like to move my booking to another time." },
  { title: "Mi se aude un scârțâit când frânez", message: "Mi se aude un scârțâit când frânez. Ce pot face?" },
];

/** Prompt suggestions in the customer's chats, shown before the first message. */
export function useCustomerSuggestions() {
  useConfigureSuggestions({
    consumerAgentId: FRONTDESK,
    available: "before-first-message",
    suggestions: SUGGESTIONS,
  });
}
