"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ToolCallStatus,
  useConfigureSuggestions,
  useFrontendTool,
  useFrontendTools,
  type ReactFrontendTool,
} from "@copilotkit/react-core/v2";
import { z } from "zod";
import { Bot, Loader2, MonitorCheck } from "lucide-react";
import { boardView } from "@/components/board/board-view-store";

// The workshop agent's frontend tools: their handlers run here, in this browser, and
// move the board through the shared board store (#89). Registered once, by StaffTools.

const AGENT = "workshop";
const BOARD = "/workshop";

type Role = "mechanic" | "lead";

/** "2026-12-07" -> "Mon 7 Dec"; anything else as it came. */
function dayLabel(day: string | undefined) {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return "today";
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${day}T12:00:00Z`),
  );
}

/** One line in the chat, like the backend tool lines, ending in "· in this browser" (not the server). */
function Line({ busy, children }: { busy: boolean; children: React.ReactNode }) {
  const Icon = busy ? Loader2 : MonitorCheck;
  return (
    <div className={`flex items-start gap-2 py-0.5 text-sm leading-snug ${busy ? "text-foreground/75" : "text-foreground"}`}>
      <Icon className={`mt-0.5 size-4 shrink-0 ${busy ? "animate-spin motion-reduce:animate-none" : ""}`} aria-hidden />
      <div>
        {children}
        {!busy && <span className="text-foreground/60"> · in this browser</span>}
      </div>
    </div>
  );
}

const showOnBoardParams = z.object({
  day: z.string().describe("YYYY-MM-DD").optional(),
  jobIds: z.array(z.string()).optional(),
  liftId: z.string().optional(),
});

const agentViewParams = z.object({ on: z.boolean() });

/** Frontend tools for the workshop agent (show_on_board, set_agent_view for the lead): handlers run in this browser. */
export function useWorkshopFrontendTools(role: Role) {
  const router = useRouter();
  const pathname = usePathname();
  // Read by the handlers when they run, so the tools never re-register on navigation.
  const nav = useRef({ router, pathname });
  useEffect(() => {
    nav.current = { router, pathname };
  });

  /** Go to the board if this browser is somewhere else. The store outlives the page, so order doesn't matter. */
  const toBoard = () => {
    if (nav.current.pathname !== BOARD) nav.current.router.push(BOARD);
  };

  useFrontendTool({
    name: "show_on_board",
    description:
      "Show something on the workshop board in this browser: switch the board to a day and/or ring jobs or a lift for 15 seconds. " +
      "Opens the board if the user is on another page. Use it when staff ask to see a day, a job or a lift.",
    agentId: AGENT,
    parameters: showOnBoardParams,
    handler: async ({ day, jobIds, liftId }) => {
      toBoard();
      boardView.setDay(day ?? null);
      if (jobIds?.length || liftId) boardView.focus({ jobIds, liftId });
      return { shown: true, day: day ?? "today" };
    },
    render: ({ status, args }) => {
      if (status !== ToolCallStatus.Complete) return <Line busy>Showing it on the board…</Line>;
      const what = [dayLabel(args.day), ...(args.jobIds ?? []), ...(args.liftId ? [args.liftId] : [])].join(", ");
      return <Line busy={false}>Showed it on the board: {what}</Line>;
    },
  });

  // The whole day as the agent sees it is a lead-only view (capability "board.view"),
  // so a mechanic's agent never gets this tool. A list, so the hook count never changes.
  const leadTools: ReactFrontendTool<z.infer<typeof agentViewParams>>[] =
    role === "lead"
      ? [
          {
            name: "set_agent_view",
            description:
              "Turn the board's \"Agent's view\" on or off in this browser: the day exactly as the agent's tools receive it " +
              "(references, make, model, year; no names, phone numbers or plates). Opens the board if needed.",
            agentId: AGENT,
            parameters: agentViewParams,
            handler: async ({ on }) => {
              toBoard();
              boardView.setAgentView(on);
              return { agentView: on };
            },
            render: ({ status, args }) => {
              if (status !== ToolCallStatus.Complete) return <Line busy>Switching the board&apos;s view…</Line>;
              return (
                <Line busy={false}>
                  <Bot className="mr-1 inline size-3.5 align-[-2px]" aria-hidden />
                  Agent&apos;s view {args.on ? "on" : "off"}
                </Line>
              );
            },
          },
        ]
      : [];
  useFrontendTools(leadTools, [role]);
}

type Suggestion = { title: string; message: string };

const LEAD_SUGGESTIONS: Suggestion[] = [
  { title: "Lift 2 is down until Thursday", message: "Lift 2 is broken until Thursday. Re-plan today's jobs on it." },
  { title: "Andrei is off sick this afternoon", message: "Andrei is off sick this afternoon. Re-plan his jobs." },
  { title: "Lift 2 is fixed", message: "Lift 2 is fixed and back in service." },
  { title: "Find front shocks for J-110", message: "Find front shock absorbers for J-110." },
  { title: "Read the tester for J-110", message: "Read the tester for J-110." },
  { title: "Show me Monday on the board", message: "Show me Monday on the board." },
];

const MECHANIC_SUGGESTIONS: Suggestion[] = [
  { title: "I started my next job", message: "I started my next job." },
  { title: "Lift 3 is out of service today", message: "Lift 3 is out of service today. Re-plan the jobs on it." },
  { title: "Read the tester for my current job", message: "Read the tester for my current job." },
  { title: "Find a second-hand part for my next job", message: "Find a second-hand part for my next job." },
  { title: "Show me tomorrow", message: "Show me tomorrow on the board." },
];

/** The staff's one-click starters, for the lead or a mechanic. Also shown on the Assistant tab. */
export function workshopSuggestions(role: Role): Suggestion[] {
  return role === "lead" ? LEAD_SUGGESTIONS : MECHANIC_SUGGESTIONS;
}

/** Prompt suggestions in the staff chats, shown before the first message. */
export function useWorkshopSuggestions(role: Role) {
  useConfigureSuggestions(
    { consumerAgentId: AGENT, available: "before-first-message", suggestions: workshopSuggestions(role) },
    [role],
  );
}
