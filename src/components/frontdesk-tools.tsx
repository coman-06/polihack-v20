"use client";

import { useState } from "react";
import { ToolCallStatus, useHumanInTheLoop, useRenderTool } from "@copilotkit/react-core/v2";
import { z } from "zod";
import { AlertTriangle, CalendarCheck, CalendarClock, Search, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CATALOG, priceLabel } from "@/lib/catalog";

// The customer-facing agent's browser tools and tool-call renderings, shared by
// /request and /my-car. Bookings and moves happen ONLY through the customer's
// own click in these cards.

export const FRONTDESK = "frontdesk";

type SlotOption = { day: string; start: string; end: string };

export const fmtDay = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

function SlotPicker({
  title,
  subtitle,
  icon: Icon,
  slots,
  respond,
  onPick,
  doneLabel,
}: {
  title: string;
  subtitle: string;
  icon: typeof CalendarCheck;
  slots: SlotOption[];
  respond?: (r: unknown) => Promise<void>;
  onPick: (s: SlotOption) => Promise<{ ok: true; result: unknown } | { ok: false; error: string }>;
  doneLabel: string;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function pick(s: SlotOption) {
    setBusy(`${s.day} ${s.start}`);
    setError(null);
    const r = await onPick(s);
    setBusy(null);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setDone(`${fmtDay(s.day)} at ${s.start}`);
    await respond?.(r.result);
  }

  return (
    <div className="space-y-3 rounded-lg border p-3 text-sm">
      <div className="flex items-start gap-2">
        <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
        <div>
          <p className="font-medium">{title}</p>
          <p className="text-muted-foreground">{subtitle}</p>
        </div>
      </div>
      {done ? (
        <p className="font-medium">
          {doneLabel} {done}.
        </p>
      ) : respond ? (
        <>
          {slots.length ? (
            <>
              <p className="text-muted-foreground">Pick a time:</p>
              <div className="flex flex-wrap gap-2">
                {slots.map((s) => (
                  <Button key={`${s.day}${s.start}`} size="sm" variant="outline" disabled={busy !== null} onClick={() => pick(s)}>
                    {busy === `${s.day} ${s.start}` ? "Saving…" : `${fmtDay(s.day)} ${s.start}`}
                  </Button>
                ))}
              </div>
            </>
          ) : (
            <p className="text-muted-foreground">No free times in the next few days.</p>
          )}
          <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => respond({ done: false, reason: "The customer wants another time" })}>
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

async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  return res.ok ? ({ ok: true, json } as const) : ({ ok: false, error: (json.error as string) ?? "Something went wrong, try again." } as const);
}

const Skeleton = () => <div className="h-16 animate-pulse rounded-lg border bg-muted/40" />;

export function useFrontDeskTools() {
  useHumanInTheLoop({
    name: "confirm_booking",
    agentId: FRONTDESK,
    description:
      "Show the customer a booking card for one catalog service with the slots from find_slots, and wait. The customer picks a time and confirms; only then is the booking made.",
    parameters: z.object({
      catalogId: z.string(),
      vehicleId: z.string(),
      slots: z.array(z.object({ day: z.string(), start: z.string(), end: z.string() })),
      symptoms: z.string().describe("For a diagnostic appointment: the customer's description").optional(),
    }),
    render: ({ args, status, respond }) => {
      if (status === ToolCallStatus.InProgress || !args.catalogId || !args.slots) return <Skeleton />;
      const entry = CATALOG.find((e) => e.id === args.catalogId);
      if (!entry) return <p className="text-sm text-destructive">Unknown service.</p>;
      return (
        <SlotPicker
          icon={CalendarCheck}
          title={entry.name}
          subtitle={`${entry.durationMin} min · ${priceLabel(entry)}${entry.id === "CAT-DIAG" ? " · a mechanic looks at your car; you get a price before any repair" : ""}`}
          slots={args.slots as SlotOption[]}
          respond={status === ToolCallStatus.Executing ? respond : undefined}
          doneLabel="Booked for"
          onPick={async (s) => {
            const r = await post("/api/bookings", { catalogId: args.catalogId, vehicleId: args.vehicleId, day: s.day, start: s.start, symptoms: args.symptoms });
            return r.ok
              ? { ok: true, result: { booked: true, confirmedBy: "the customer, who picked this time in the card", jobId: r.json.jobId, service: r.json.service, when: `${fmtDay(s.day)} ${s.start}` } }
              : { ok: false, error: r.error };
          }}
        />
      );
    },
  });

  useHumanInTheLoop({
    name: "confirm_move",
    agentId: FRONTDESK,
    description:
      "Show the customer a card to move one of their own bookings to one of the times from find_new_times, and wait. Only the customer's click moves it.",
    parameters: z.object({
      jobId: z.string(),
      service: z.string().describe("What the booking is for, e.g. 'Clutch replacement, Ford Focus 2015'"),
      slots: z.array(z.object({ day: z.string(), start: z.string(), end: z.string() })),
    }),
    render: ({ args, status, respond }) => {
      if (status === ToolCallStatus.InProgress || !args.jobId || !args.slots) return <Skeleton />;
      return (
        <SlotPicker
          icon={CalendarClock}
          title={`Move booking ${args.jobId}`}
          subtitle={args.service ?? ""}
          slots={args.slots as SlotOption[]}
          respond={status === ToolCallStatus.Executing ? respond : undefined}
          doneLabel="Moved to"
          onPick={async (s) => {
            const r = await post(`/api/bookings/${args.jobId}/move`, { day: s.day, start: s.start });
            return r.ok
              ? { ok: true, result: { moved: true, confirmedBy: "the customer, who picked this time in the card", jobId: args.jobId, when: `${fmtDay(s.day)} ${s.start}` } }
              : { ok: false, error: r.error };
          }}
        />
      );
    },
  });

  // Fixed text, never model-written: what happens when the agent hands over to a mechanic.
  useRenderTool({
    name: "redirect_to_mechanic",
    agentId: FRONTDESK,
    parameters: z.object({ symptoms: z.string(), safety: z.boolean() }),
    render: ({ parameters }) => (
      <div className="space-y-2 rounded-lg border p-3 text-sm">
        <p className="flex items-center gap-2 font-medium">
          <Wrench className="size-4" aria-hidden /> A mechanic will look at this
        </p>
        <p className="text-muted-foreground">
          Problems like this can have several causes, so we don&apos;t guess online. A mechanic checks the car and you get a
          price before any repair.
        </p>
        {parameters?.safety && (
          <p className="flex items-start gap-2 rounded-md bg-destructive/10 p-2 text-destructive">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            For your safety, don&apos;t drive the car if braking, steering or visibility feel wrong, or if you notice smoke or a
            smell of fuel. Call roadside assistance (112 in an emergency).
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
  useRenderTool({ name: "get_service_catalog", agentId: FRONTDESK, parameters: z.object({}), render: quiet("Checked our standard services") });
  useRenderTool({ name: "list_my_cars", agentId: FRONTDESK, parameters: z.object({}), render: quiet("Looked up your cars") });
  useRenderTool({ name: "find_slots", agentId: FRONTDESK, parameters: z.object({ catalogId: z.string() }), render: quiet("Checked the workshop's free times") });
  useRenderTool({ name: "my_bookings", agentId: FRONTDESK, parameters: z.object({}), render: quiet("Looked up your bookings") });
  useRenderTool({ name: "find_new_times", agentId: FRONTDESK, parameters: z.object({ jobId: z.string() }), render: quiet("Checked new times for your booking") });
}
