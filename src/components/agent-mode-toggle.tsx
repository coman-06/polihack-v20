"use client";

import { useSyncExternalStore } from "react";
import { Bot, ListChecks } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

// Lead mechanic only: the demo's safety net. When the AI agent misbehaves or the
// model API is down, this switches this browser's workshop chat to a scripted
// agent with no AI model (same server tools, same approvals, same permissions).
// The chat says so on every step; switch back with one click.
const COOKIE = "agent_mode";

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};
const readOn = () => document.cookie.split(";").some((c) => c.trim() === `${COOKIE}=scripted`);

export function AgentModeToggle() {
  // The cookie is the source of truth (the server reads it); the server render shows "off".
  const on = useSyncExternalStore(subscribe, readOn, () => false);

  function toggle() {
    const next = !on;
    document.cookie = next
      ? `${COOKIE}=scripted; path=/; max-age=${60 * 60 * 24}; samesite=lax`
      : `${COOKIE}=; path=/; max-age=0; samesite=lax`;
    listeners.forEach((l) => l());
    // Writing a cookie can't hang, but a browser that blocks cookies drops it silently:
    // then the switch hasn't moved, so say why instead of pretending it worked.
    if (readOn() !== next) {
      toast.error("The switch didn't change", {
        id: "agent-mode",
        description: "This browser blocks cookies for the site, so the chat stays as it was. Allow cookies and try again.",
      });
      return;
    }
    toast(next ? "Scripted fallback on" : "AI agent back on", {
      id: "agent-mode",
      description: next
        ? "The chat now runs the server's re-plan in a fixed order, with no AI model. It handles lift outages and job updates only."
        : "Your next message goes to the AI agent.",
    });
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant={on ? "secondary" : "ghost"}
            size="sm"
            onClick={toggle}
            aria-pressed={on}
            className={on ? "border border-amber-500/60 text-amber-700 dark:text-amber-300" : "text-muted-foreground"}
          />
        }
      >
        {on ? <ListChecks data-icon="inline-start" /> : <Bot data-icon="inline-start" />}
        {on ? "Scripted fallback on" : "AI agent"}
      </TooltipTrigger>
      <TooltipContent>
        {on
          ? "No AI model: lift outages and job updates run as a fixed script. Click to switch the AI agent back on."
          : "Switch to the scripted fallback (no AI model) if the agent misbehaves during the demo."}
      </TooltipContent>
    </Tooltip>
  );
}
