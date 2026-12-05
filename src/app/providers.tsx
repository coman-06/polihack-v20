"use client";

import { useEffect } from "react";
import { CopilotKit, useCopilotKit } from "@copilotkit/react-core/v2";
import { toast } from "sonner";
import { workshopCatalog } from "@/components/a2ui-catalog";
import { AgentTools } from "@/components/agent-tools/agent-tools";
import { Toaster } from "@/components/ui/sonner";
import type { Role } from "@/lib/capabilities";

const RUN_FAILURES = new Set(["agent_run_failed", "agent_run_failed_event", "agent_run_error_event", "agent_connect_failed"]);

// One friendly message when an agent run fails, instead of a silent chat.
// Errors replayed from an old thread's history are skipped.
function AgentErrorToasts() {
  const { copilotkit } = useCopilotKit();
  useEffect(() => {
    const sub = copilotkit.subscribe({
      onError: ({ code, context }) => {
        if (context?.phase === "replay") return;
        if (code === "agent_thread_locked") {
          toast.info("The assistant is still working on your last message.", { id: "copilot-error" });
        } else if (RUN_FAILURES.has(code)) {
          toast.error("The assistant couldn't answer just now. Please try again in a moment.", {
            id: "copilot-error",
            description: "Nothing was booked or changed.",
          });
        }
      },
    });
    return () => sub.unsubscribe();
  }, [copilotkit]);
  return null;
}

export function Providers({ children, role }: { children: React.ReactNode; role: Role | null }) {
  return (
    <CopilotKit runtimeUrl="/api/copilotkit" a2ui={{ catalog: workshopCatalog }}>
      <AgentErrorToasts />
      <AgentTools role={role} />
      {children}
      <Toaster position="top-center" />
    </CopilotKit>
  );
}
