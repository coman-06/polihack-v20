"use client";

import { CopilotSidebar } from "@copilotkit/react-core/v2";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col gap-4 p-8">
      <h1 className="text-2xl font-semibold">Workshop desk</h1>
      <p className="text-muted-foreground">
        Skeleton: the workshop board comes next. Ask the agent something in the
        side panel.
      </p>
      <CopilotSidebar />
    </main>
  );
}
