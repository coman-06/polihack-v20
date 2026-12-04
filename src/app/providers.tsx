"use client";

import { CopilotKit } from "@copilotkit/react-core/v2";
import { workshopCatalog } from "@/components/a2ui-catalog";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <CopilotKit runtimeUrl="/api/copilotkit" a2ui={{ catalog: workshopCatalog }}>
      {children}
    </CopilotKit>
  );
}
