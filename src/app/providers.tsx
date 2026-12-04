"use client";

import { CopilotKit } from "@copilotkit/react-core/v2";
import { toast } from "sonner";
import { workshopCatalog } from "@/components/a2ui-catalog";
import { Toaster } from "@/components/ui/sonner";

// One friendly message when an agent run fails, instead of a silent chat.
// CopilotKit calls this for every traced event; only "error" ones matter here.
type TraceEvent = { type: string; error?: unknown };

function onAgentError(event: TraceEvent) {
  if (event.type !== "error") return;
  toast.error("The assistant couldn't answer just now. Please try again in a moment.", {
    id: "copilot-error",
    description: "Nothing was booked or changed.",
  });
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <CopilotKit runtimeUrl="/api/copilotkit" a2ui={{ catalog: workshopCatalog }} onError={onAgentError}>
      {children}
      <Toaster position="top-center" />
    </CopilotKit>
  );
}
