"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { randomUUID, ToolCallStatus, useAgent, useCopilotKit, useRenderTool } from "@copilotkit/react-core/v2";
import { z } from "zod";
import { toast } from "sonner";
import { AlertTriangle, ArrowRight, Bell, CalendarClock, CalendarPlus, Car, Check, ChevronDown, Loader2, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FRONTDESK, fmtDay, post, undoChange } from "@/components/frontdesk-tools";
import { BookingTimeline, type LiveStatus, type TimelineEvent } from "@/components/booking-timeline";

// The front desk's car_status tool, drawn as a status card (generative UI): the
// times, prices and progress come from the tool's result, never retyped by the
// model. Each booking keeps a live timeline (#110), so the tracker moves when the
// mechanic starts the job. Also the Cancel button with its Undo, shared with /my-car.

type StatusBooking = {
  jobId: string;
  car: string;
  service: string;
  day: string;
  weekday: string;
  start: string | null;
  end: string | null;
  status: string;
  stage: 1 | 2 | 3 | 4;
  priceRon: number | null;
  priceAccepted: boolean;
  canMove: boolean;
  canCancel: boolean;
  /** The newest steps, oldest first (#106). */
  timeline?: TimelineEvent[];
  updatedAt?: string | null;
};

type CarStatus = {
  asOf: string;
  bookings: StatusBooking[];
  latestMessage: { jobId: string | null; text: string; at: string } | null;
};

const STAGES = ["Booked", "In the workshop", "Waiting for parts", "Ready"] as const;

function parse(result: string | undefined): CarStatus | null {
  if (!result) return null;
  try {
    const r = JSON.parse(result) as Partial<CarStatus>;
    return Array.isArray(r.bookings) ? (r as CarStatus) : null;
  } catch {
    return null;
  }
}

/** Renders the front desk's car_status tool as a status card. Called once from customer-tools.tsx. */
export function useCarStatusCard() {
  useRenderTool({
    name: "car_status",
    agentId: FRONTDESK,
    parameters: z.object({}),
    render: ({ status, result }) => {
      if (status !== ToolCallStatus.Complete) return <StatusSkeleton />;
      const data = parse(result);
      if (!data) return <StatusError />;
      if (data.bookings.length === 0) return <NoBookings />;
      return <StatusCard data={data} />;
    },
  });
}

/**
 * Whether the front desk is answering. Checked on a timer: this card appears in the
 * middle of the run that called car_status, and a listener added during a run isn't
 * told when that run ends, so useAgent's isRunning stayed true and "Ask for another
 * time" stayed disabled.
 */
function useIsRunning(agent: { isRunning: boolean }) {
  const [running, setRunning] = useState(agent.isRunning);
  useEffect(() => {
    const t = setInterval(() => setRunning(agent.isRunning), 300);
    return () => clearInterval(t);
  }, [agent]);
  return running;
}

function StatusCard({ data }: { data: CarStatus }) {
  const { agent } = useAgent({ agentId: FRONTDESK, updates: [] });
  const running = useIsRunning(agent);
  const { copilotkit } = useCopilotKit();
  const [cancelled, setCancelled] = useState<Record<string, boolean>>({});
  // The live status per booking, from its timeline: newer than the tool result.
  const [live, setLive] = useState<Record<string, LiveStatus>>({});

  // With two or more bookings, one is open at a time (first the nearest) and the others
  // are one row each, so the card fits a 720 px window with the chat box (#154).
  // Bookings come sorted by day.
  const many = data.bookings.length > 1;
  const [openId, setOpenId] = useState<string | null>(
    () => (data.bookings.find((b) => b.status !== "cancelled") ?? data.bookings[0]).jobId,
  );

  async function askForAnotherTime(jobId: string) {
    if (agent.isRunning) return;
    agent.addMessage({ id: randomUUID(), role: "user", content: `I'd like another time for ${jobId}` });
    try {
      await copilotkit.runAgent({ agent });
    } catch {
      // The chat shows its own friendly error.
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border bg-card text-sm text-card-foreground shadow-xs">
      <div className="flex items-center gap-3 border-b bg-sky-500/5 px-3.5 py-3 dark:bg-sky-500/10">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300">
          <Car className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="font-medium">{data.bookings.length === 1 ? "Your booking" : "Your bookings"}</p>
          <p className="text-[0.8125rem] text-muted-foreground">
            As of {new Date(data.asOf).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
          </p>
        </div>
      </div>
      <ul className="divide-y">
        {data.bookings.map((b) => {
          const message = data.latestMessage?.jobId === b.jobId ? data.latestMessage : null;
          const now = live[b.jobId];
          // A click here (Cancel, Undo) is newest until the next poll agrees with it.
          const isCancelled = b.jobId in cancelled ? cancelled[b.jobId] : now?.status === "cancelled";
          const stage = now?.stage ?? b.stage;
          // Move and Cancel were decided for the status the tool saw; once the job has
          // moved on (started, ready), they no longer apply.
          const movedOn = !!now?.status && now.status !== b.status && now.status !== "cancelled" && now.status !== "scheduled";
          const canMove = b.canMove && !movedOn;
          const canCancel = b.canCancel && !movedOn;
          const when = b.start ? `${fmtDay(b.day)}, ${b.start}${b.end ? `–${b.end}` : ""}` : "Time to be confirmed";
          const expanded = !many || openId === b.jobId;
          const bodyId = `status-${b.jobId}`;
          const details = (
            // Spans, not paragraphs: with several bookings this sits inside the row's button.
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="font-medium text-pretty">{b.service}</span>
              <span className="text-[0.8125rem] text-muted-foreground">
                {b.car} · Ref. {b.jobId}
              </span>
              <span className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
                <span className={cn("font-medium", isCancelled && "text-muted-foreground line-through")}>{when}</span>
                {b.priceRon !== null && (
                  <span className="text-[0.8125rem] text-muted-foreground">
                    {b.priceAccepted ? "Price" : "Up to"} {b.priceRon} RON
                  </span>
                )}
              </span>
            </span>
          );
          return (
            <li key={b.jobId} className={cn("flex flex-col", expanded ? "gap-3 px-3.5 py-3" : "px-1.5 py-1")}>
              {many ? (
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={bodyId}
                  onClick={() => setOpenId(expanded ? null : b.jobId)}
                  className={cn(
                    "flex w-full min-w-0 gap-2 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    expanded ? "-m-1 items-start p-1" : "min-h-11 items-center px-2 py-1.5 hover:bg-muted/60",
                  )}
                >
                  {expanded ? (
                    <span className="min-w-0 flex-1">{details}</span>
                  ) : (
                    // Collapsed: one row with the service, the car, the time and the status.
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-medium">
                        {b.service} <span className="font-normal text-muted-foreground">· {b.car}</span>
                      </span>
                      <span className="truncate text-[0.8125rem] text-muted-foreground tabular-nums">
                        <span className={cn(isCancelled && "line-through")}>{when}</span> ·{" "}
                        <span className="font-medium text-foreground">{isCancelled ? "Cancelled" : STAGES[stage - 1]}</span>
                        {message && !isCancelled && " · New message"}
                      </span>
                    </span>
                  )}
                  <ChevronDown
                    aria-hidden
                    className={cn("size-4 shrink-0 text-muted-foreground transition-transform", expanded && "mt-0.5 rotate-180")}
                  />
                  <span className="sr-only">{expanded ? "Hide details" : "Show details"}</span>
                </button>
              ) : (
                details
              )}

              {/* Collapsed bookings stay mounted (hidden), so their timeline keeps the row's status live. */}
              <div id={bodyId} hidden={!expanded} className="flex flex-col gap-3">
              {isCancelled ? (
                <p className="text-[0.8125rem] font-medium text-muted-foreground">Cancelled</p>
              ) : (
                <StageTracker stage={stage} />
              )}

              <BookingTimeline
                jobId={b.jobId}
                initial={{ events: b.timeline ?? [], updatedAt: b.updatedAt ?? null }}
                limit={3}
                onChange={(l) => {
                  setLive((m) => ({ ...m, [b.jobId]: l }));
                  // The server has caught up with the click: follow it from now on.
                  setCancelled((c) => {
                    if (!(b.jobId in c) || c[b.jobId] !== (l.status === "cancelled")) return c;
                    const rest = { ...c };
                    delete rest[b.jobId];
                    return rest;
                  });
                }}
                // A click on Cancel or Undo: show it in the timeline now, and resume after an Undo.
                wake={cancelled[b.jobId]}
                className="border-t pt-3"
              />

              {message && !isCancelled && (
                <p className="flex items-start gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-[0.8125rem] text-pretty">
                  <Bell className="mt-0.5 size-3.5 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden />
                  <span>
                    <span className="font-medium">From the workshop:</span> {message.text}
                  </span>
                </p>
              )}

              {(canMove || canCancel) && (
                <div className="flex flex-wrap items-center gap-2">
                  {canMove && !isCancelled && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="max-sm:min-h-11"
                      disabled={running}
                      onClick={() => askForAnotherTime(b.jobId)}
                    >
                      <CalendarClock data-icon="inline-start" aria-hidden />
                      Ask for another time
                    </Button>
                  )}
                  {canCancel && (
                    <CancelBooking
                      jobId={b.jobId}
                      what={`${b.service}, ${b.car}`}
                      onChange={(state) => setCancelled((c) => ({ ...c, [b.jobId]: state === "cancelled" }))}
                    />
                  )}
                </div>
              )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Booked → In the workshop → Waiting for parts → Ready, with icons and text, not colour alone. */
function StageTracker({ stage }: { stage: number }) {
  return (
    <ol className="grid grid-cols-4 gap-1.5" aria-label="Progress">
      {STAGES.map((label, i) => {
        const n = i + 1;
        const done = n < stage;
        const current = n === stage;
        return (
          <li key={label} aria-current={current ? "step" : undefined} className="flex min-w-0 flex-col gap-1">
            <span
              aria-hidden
              className={cn(
                "h-1.5 rounded-full",
                done || current ? "bg-sky-600 dark:bg-sky-400" : "bg-muted",
              )}
            />
            <span
              className={cn(
                "flex items-start gap-1 text-[0.75rem] leading-tight text-pretty",
                current ? "font-semibold text-foreground" : done ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {done ? (
                <Check className="mt-px size-3 shrink-0" aria-hidden />
              ) : current ? (
                <span aria-hidden className="mt-[3px] size-2 shrink-0 rounded-full bg-current" />
              ) : (
                <span aria-hidden className="mt-[3px] size-2 shrink-0 rounded-full border border-current" />
              )}
              {label}
              <span className="sr-only">{done ? " (done)" : current ? " (now)" : ""}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Cancel one of the customer's own bookings: "Cancel booking?" → "Yes, cancel", then a
 * toast with Undo. The agent has no cancel tool; only this click cancels.
 */
export function CancelBooking({
  jobId,
  what,
  onChange,
}: {
  jobId: string;
  /** What the booking is, for screen readers: "Oil change, Ford Focus 2015". */
  what: string;
  onChange?: (state: "cancelled" | "restored") => void;
}) {
  const [step, setStep] = useState<"idle" | "confirm" | "busy" | "cancelled">("idle");
  const [error, setError] = useState<string | null>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  /** Set by "Keep it" and Esc: focus goes back to "Cancel booking", which replaced the question. */
  const backToCancel = useRef(false);

  // The Cancel button disappears when the question opens: land keyboard focus on the safe answer.
  useEffect(() => {
    if (step === "confirm" && !error) keepRef.current?.focus();
    if (step === "idle" && backToCancel.current) {
      backToCancel.current = false;
      cancelRef.current?.focus();
    }
  }, [step, error]);

  const keep = () => {
    backToCancel.current = true;
    setStep("idle");
    setError(null);
  };

  async function cancel() {
    setStep("busy");
    setError(null);
    const r = await post(`/api/bookings/${jobId}/cancel`, {});
    if (!r.ok) {
      setError(r.error);
      setStep("confirm");
      return;
    }
    setStep("cancelled");
    onChange?.("cancelled");
    const token = r.json.undoToken as string | undefined;
    toast("Booking cancelled", {
      id: `cancel-${jobId}`,
      description: `${what} · Ref. ${jobId}`,
      duration: 15_000,
      action: token
        ? {
            label: "Undo",
            onClick: async () => {
              const u = await undoChange(jobId, token);
              if (u.ok) {
                setStep("idle");
                onChange?.("restored");
                toast.success("Booking brought back", { id: `cancel-${jobId}`, description: `Ref. ${jobId}` });
              } else {
                toast.error("Couldn't undo", { id: `cancel-${jobId}`, description: u.error });
              }
            },
          }
        : undefined,
    });
  }

  if (step === "cancelled") return null;

  if (step === "idle")
    return (
      <Button ref={cancelRef} size="sm" variant="ghost" className="text-muted-foreground max-sm:min-h-11" onClick={() => setStep("confirm")}>
        <X data-icon="inline-start" aria-hidden />
        Cancel booking<span className="sr-only">: {what}</span>
      </Button>
    );

  return (
    <div
      className="flex flex-wrap items-center gap-2"
      role="group"
      aria-label={`Cancel ${what}?`}
      // Esc answers "Keep it" (not while cancelling). preventDefault: My car then leaves its chat panel as it is.
      onKeyDown={(e) => {
        if (e.key !== "Escape" || step === "busy") return;
        e.preventDefault();
        keep();
      }}
    >
      <span className="text-[0.8125rem] font-medium">Cancel booking?</span>
      <Button size="sm" variant="destructive" className="max-sm:min-h-11" disabled={step === "busy"} onClick={cancel}>
        {step === "busy" ? (
          <>
            <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden />
            Cancelling…
          </>
        ) : (
          "Yes, cancel"
        )}
      </Button>
      <Button ref={keepRef} size="sm" variant="ghost" className="max-sm:min-h-11" disabled={step === "busy"} onClick={keep}>
        Keep it
      </Button>
      {error && (
        <p role="alert" className="flex w-full items-start gap-1.5 text-[0.8125rem] text-pretty text-red-700 dark:text-red-300">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      )}
    </div>
  );
}

function StatusSkeleton() {
  return (
    <div role="status" aria-busy="true" className="overflow-hidden rounded-xl border bg-card">
      <span className="sr-only">Checking your bookings…</span>
      <div aria-hidden className="flex items-center gap-3 border-b px-3.5 py-3">
        <div className="size-8 animate-pulse rounded-lg bg-muted" />
        <div className="h-3.5 w-32 animate-pulse rounded bg-muted" />
      </div>
      <div aria-hidden className="flex flex-col gap-3 px-3.5 py-3">
        <div className="flex justify-between gap-3">
          <div className="h-3.5 w-40 animate-pulse rounded bg-muted" />
          <div className="h-3.5 w-24 animate-pulse rounded bg-muted" />
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-1.5 animate-pulse rounded-full bg-muted" />
          ))}
        </div>
      </div>
    </div>
  );
}

function NoBookings() {
  return (
    <div className="flex flex-col items-start gap-2 rounded-xl border border-dashed bg-card px-3.5 py-3 text-sm">
      <p className="flex items-center gap-2 font-medium">
        <CalendarPlus className="size-4 text-muted-foreground" aria-hidden />
        No bookings yet
      </p>
      <p className="text-pretty text-muted-foreground">Tell us what your car is doing and we&apos;ll find you a time.</p>
      <Link href="/assistant" className={cn(buttonVariants({ size: "sm", variant: "outline" }), "gap-1.5")}>
        Book a repair
        <ArrowRight data-icon="inline-end" aria-hidden />
      </Link>
    </div>
  );
}

function StatusError() {
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3.5 py-3 text-sm text-pretty"
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-red-700 dark:text-red-300" aria-hidden />
      We couldn&apos;t load your bookings just now. Ask again in a moment, or open My car.
    </p>
  );
}
