"use client";

import { useState } from "react";
import { CopilotChat, ToolCallStatus, useHumanInTheLoop, useRenderTool } from "@copilotkit/react-core/v2";
import { z } from "zod";
import { AlertTriangle, CalendarCheck, Search, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CATALOG, priceLabel } from "@/lib/catalog";

const AGENT = "frontdesk";

const fmtDay = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** The booking card: the customer's click is the only way a booking is made. */
function ConfirmBookingCard({
  args,
  respond,
}: {
  args: { catalogId: string; vehicleId: string; slots: { day: string; start: string; end: string }[]; symptoms?: string };
  respond?: (r: unknown) => Promise<void>;
}) {
  const entry = CATALOG.find((e) => e.id === args.catalogId);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [booked, setBooked] = useState<string | null>(null);

  async function book(day: string, start: string) {
    setBusy(`${day} ${start}`);
    setError(null);
    const res = await fetch("/api/bookings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ catalogId: args.catalogId, vehicleId: args.vehicleId, day, start, symptoms: args.symptoms }),
    });
    const body = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) {
      setError(body.error ?? "Could not book, try again.");
      return;
    }
    setBooked(`${fmtDay(day)} at ${start}`);
    await respond?.({
      booked: true,
      confirmedBy: "the customer, who picked this time in the card",
      jobId: body.jobId,
      service: body.service,
      when: `${fmtDay(day)} ${start}`,
    });
  }

  if (!entry) return <p className="text-sm text-destructive">Unknown service.</p>;
  return (
    <div className="space-y-3 rounded-lg border p-3 text-sm">
      <div className="flex items-start gap-2">
        <CalendarCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        <div>
          <p className="font-medium">{entry.name}</p>
          <p className="text-muted-foreground">
            {entry.durationMin} min · {priceLabel(entry)}
            {entry.id === "CAT-DIAG" ? " · a mechanic looks at your car; you get a price before any repair" : ""}
          </p>
        </div>
      </div>
      {booked ? (
        <p className="font-medium">Booked for {booked}.</p>
      ) : respond ? (
        <>
          <p className="text-muted-foreground">Pick a time:</p>
          <div className="flex flex-wrap gap-2">
            {args.slots.map((s) => (
              <Button key={`${s.day}${s.start}`} size="sm" variant="outline" disabled={busy !== null} onClick={() => book(s.day, s.start)}>
                {busy === `${s.day} ${s.start}` ? "Booking…" : `${fmtDay(s.day)} ${s.start}`}
              </Button>
            ))}
          </div>
          <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => respond({ booked: false, reason: "The customer wants another time" })}>
            None of these work
          </Button>
          {error && <p className="text-destructive">{error}</p>}
        </>
      ) : (
        <p className="text-xs text-muted-foreground">Closed.</p>
      )}
    </div>
  );
}

function useFrontDeskTools() {
  useHumanInTheLoop({
    name: "confirm_booking",
    agentId: AGENT,
    description:
      "Show the customer a booking card for one catalog service with the slots from find_slots, and wait. The customer picks a time and confirms; only then is the booking made.",
    parameters: z.object({
      catalogId: z.string(),
      vehicleId: z.string(),
      slots: z.array(z.object({ day: z.string(), start: z.string(), end: z.string() })),
      symptoms: z.string().describe("For a diagnostic appointment: the customer's description").optional(),
    }),
    render: ({ args, status, respond }) => {
      if (status === ToolCallStatus.InProgress || !args.catalogId || !args.slots) {
        return <div className="h-16 animate-pulse rounded-lg border bg-muted/40" />;
      }
      return (
        <ConfirmBookingCard
          args={args as Parameters<typeof ConfirmBookingCard>[0]["args"]}
          respond={status === ToolCallStatus.Executing ? respond : undefined}
        />
      );
    },
  });

  // Fixed text, never model-written: what happens when the agent hands over to a mechanic.
  useRenderTool({
    name: "redirect_to_mechanic",
    agentId: AGENT,
    parameters: z.object({ symptoms: z.string(), safety: z.boolean() }),
    render: ({ parameters }) => (
      <div className="space-y-2 rounded-lg border p-3 text-sm">
        <p className="flex items-center gap-2 font-medium">
          <Wrench className="size-4" aria-hidden /> A mechanic will look at this
        </p>
        <p className="text-muted-foreground">
          Problems like this can have several causes, so we don&apos;t guess online. A mechanic checks the car
          and you get a price before any repair.
        </p>
        {parameters?.safety && (
          <p className="flex items-start gap-2 rounded-md bg-destructive/10 p-2 text-destructive">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            For your safety, don&apos;t drive the car if braking, steering or visibility feel wrong, or if you
            notice smoke or a smell of fuel. Call roadside assistance (112 in an emergency).
          </p>
        )}
      </div>
    ),
  });

  const quiet = (label: string) =>
    function QuietToolCall() {
      return (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Search className="size-3" aria-hidden /> {label}
        </p>
      );
    };
  useRenderTool({ name: "get_service_catalog", agentId: AGENT, parameters: z.object({}), render: quiet("Checked our standard services") });
  useRenderTool({ name: "list_my_cars", agentId: AGENT, parameters: z.object({}), render: quiet("Looked up your cars") });
  useRenderTool({ name: "find_slots", agentId: AGENT, parameters: z.object({ catalogId: z.string() }), render: quiet("Checked the workshop's free times") });
}

export function RequestView({ firstName }: { firstName: string }) {
  useFrontDeskTools();
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-6 sm:px-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">What&apos;s wrong with your car, {firstName}?</h1>
        <p className="text-sm text-muted-foreground">
          Describe it in your own words, in Romanian or English. Simple jobs get a price and a slot right away;
          anything else goes to a mechanic. We never guess a diagnosis online.
        </p>
      </header>
      <div className="min-h-[60vh] flex-1 overflow-hidden rounded-xl border">
        <CopilotChat agentId={AGENT} className="h-full" />
      </div>
    </main>
  );
}
