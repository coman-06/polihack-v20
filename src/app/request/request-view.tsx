"use client";

import { CopilotChat } from "@copilotkit/react-core/v2";
import { FRONTDESK, useFrontDeskTools } from "@/components/frontdesk-tools";

export function RequestView({ firstName }: { firstName: string }) {
  useFrontDeskTools();
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-6 sm:px-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">What&apos;s wrong with your car, {firstName}?</h1>
        <p className="text-sm text-muted-foreground">
          Describe it in your own words, in Romanian or English. Simple jobs get a price and a slot right away; anything else
          goes to a mechanic. We never guess a diagnosis online.
        </p>
      </header>
      <div className="min-h-[60vh] flex-1 overflow-hidden rounded-xl border">
        <CopilotChat agentId={FRONTDESK} className="h-full" />
      </div>
    </main>
  );
}
