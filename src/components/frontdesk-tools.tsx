"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ToolCallStatus, useHumanInTheLoop, useRenderTool } from "@copilotkit/react-core/v2";
import { z } from "zod";
import { AlertTriangle, CalendarCheck, CalendarClock, Check, CheckCircle2, Loader2, Search, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { CATALOG, priceLabel } from "@/lib/catalog";
import { useWaitingCard } from "@/components/waiting-card";

// The customer-facing agent's browser tools and tool-call renderings, shared by
// /assistant and /my-car. Bookings and moves happen ONLY through the customer's
// own click in these cards.

export const FRONTDESK = "frontdesk";

type SlotOption = { day: string; start: string; end: string };
type Undo = { jobId: string; token: string; kind: "book" | "move" };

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
  onPick: (s: SlotOption) => Promise<{ ok: true; result: unknown; undo?: Undo } | { ok: false; error: string }>;
  doneLabel: string;
}) {
  const id = useId();
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  useWaitingCard(!!respond && !done);
  const [undo, setUndo] = useState<Undo | null>(null);
  const doneRef = useRef<HTMLParagraphElement>(null);
  const chosen = slots.find((s) => slotKey(s) === selected) ?? null;

  // The time buttons disappear once it's saved: move focus to the confirmation so
  // keyboard and screen reader users aren't left on nothing.
  useEffect(() => {
    if (done) doneRef.current?.focus();
  }, [done]);

  async function confirm() {
    if (!chosen || busy) return;
    setBusy(true);
    setError(null);
    const r = await onPick(chosen);
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      setFailed(slotKey(chosen));
      return;
    }
    setDone(`${fmtDay(chosen.day)}, ${chosen.start}`);
    setUndo(r.undo ?? null);
    await respond?.(r.result);
  }

  return (
    <div className="overflow-hidden rounded-xl border bg-card text-sm text-card-foreground shadow-xs">
      <div className="flex items-start gap-3 border-b bg-emerald-500/5 px-3.5 py-3 dark:bg-emerald-500/10">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
          <Icon className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <p id={`${id}-title`} className="font-medium text-pretty">
            {title}
          </p>
          <p className="text-pretty text-muted-foreground">{subtitle}</p>
        </div>
      </div>
      <div className="flex flex-col gap-3 px-3.5 py-3">
        {done ? (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-emerald-800 dark:text-emerald-300">
            <p
              ref={doneRef}
              tabIndex={-1}
              role="status"
              className="flex items-center gap-2 rounded font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <CheckCircle2 className="size-4 shrink-0" aria-hidden />
              {doneLabel} {done}
            </p>
            {undo && <UndoButton {...undo} />}
          </div>
        ) : respond ? (
          <>
            {slots.length ? (
              // Native radios: Tab reaches the group, arrow keys choose, and the choice is announced.
              <fieldset disabled={busy} className="flex flex-col gap-2">
                <legend className="mb-2 text-[0.8125rem] font-medium text-muted-foreground">
                  Pick a time<span className="sr-only"> for {title}</span>
                </legend>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {slots.map((s) => {
                    const key = slotKey(s);
                    return (
                      <label
                        key={key}
                        className={cn(
                          "relative flex cursor-pointer flex-col items-start rounded-lg border px-3 py-2 transition-colors hover:border-emerald-600/50 hover:bg-emerald-500/5 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50 has-[:disabled]:cursor-default has-[:disabled]:opacity-60",
                          selected === key &&
                            "border-emerald-600 bg-emerald-500/10 ring-1 ring-emerald-600 dark:border-emerald-400 dark:ring-emerald-400",
                        )}
                      >
                        <input
                          type="radio"
                          name={`${id}-slot`}
                          value={key}
                          checked={selected === key}
                          onChange={() => setSelected(key)}
                          className="sr-only"
                        />
                        <span
                          aria-hidden
                          className={cn(
                            "text-[0.8125rem]",
                            // Muted grey is 4.3:1 on the selected tint; darken it there.
                            selected === key ? "text-emerald-900 dark:text-emerald-200" : "text-muted-foreground",
                          )}
                        >
                          {fmtDay(s.day)}
                        </span>
                        <span aria-hidden className="flex items-center gap-1.5 font-medium tabular-nums">
                          {selected === key && <Check className="size-3.5 text-emerald-800 dark:text-emerald-300" />}
                          {s.start}
                        </span>
                        <span className="sr-only">
                          {fmtLongDay(s.day)}, {s.start}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ) : (
              <p className="text-muted-foreground">No free times in the next few days.</p>
            )}
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-red-700 dark:text-red-300"
              >
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                <p className="text-pretty">
                  {error}
                </p>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {slots.length > 0 && (
                <Button
                  size="sm"
                  disabled={!chosen || busy}
                  // Keep focus here while saving, so a keyboard user lands on "Try again" if it fails.
                  focusableWhenDisabled={busy}
                  onClick={confirm}
                  aria-describedby={`${id}-title`}
                >
                  {busy ? (
                    <>
                      <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden />
                      Saving…
                    </>
                  ) : chosen ? (
                    <>
                      {error && failed === selected ? "Try again:" : "Confirm"} {fmtDay(chosen.day)} at {chosen.start}
                    </>
                  ) : (
                    "Pick a time first"
                  )}
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                className="text-muted-foreground"
                disabled={busy}
                onClick={() => respond({ done: false, reason: "The customer wants another time" })}
              >
                None of these work
              </Button>
            </div>
          </>
        ) : (
          <p className="text-xs text-muted-foreground">Closed.</p>
        )}
      </div>
    </div>
  );
}

const slotKey = (s: SlotOption) => `${s.day} ${s.start}`;

/** "Monday 7 December": what a screen reader says for a slot. */
const fmtLongDay = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

/** How long the server accepts an undo token (src/lib/undo-token.ts). */
const UNDO_MS = 15 * 60 * 1000;

/** Undo the customer's own book, move or cancel with the token that change returned. */
export const undoChange = (jobId: string, token: string) => post(`/api/bookings/${jobId}/undo`, { token });

/** "Undo" next to a saved booking or move, for 15 minutes or until used. */
function UndoButton({ jobId, token, kind }: { jobId: string; token: string; kind: "book" | "move" }) {
  const [state, setState] = useState<"ready" | "busy" | "undone" | "expired">("ready");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setState((s) => (s === "ready" ? "expired" : s)), UNDO_MS);
    return () => clearTimeout(t);
  }, []);

  if (state === "expired") return null;
  if (state === "undone")
    return (
      <span role="status" className="font-normal text-muted-foreground">
        · {kind === "book" ? "Undone: booking withdrawn" : "Undone: back to your old time"}
      </span>
    );

  return (
    <>
      <span aria-hidden className="font-normal text-muted-foreground">
        ·
      </span>
      <button
        type="button"
        disabled={state === "busy"}
        onClick={async () => {
          setState("busy");
          setError(null);
          const r = await undoChange(jobId, token);
          if (r.ok) setState("undone");
          else {
            setError(r.error);
            setState("ready");
          }
        }}
        className="inline-flex items-center gap-1 rounded font-medium underline underline-offset-2 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
      >
        {state === "busy" && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
        Undo<span className="sr-only"> {kind === "book" ? "this booking" : "this move"}</span>
      </button>
      {error && (
        <span role="alert" className="basis-full font-normal text-pretty text-red-700 dark:text-red-300">
          {error}
        </span>
      )}
    </>
  );
}

export async function post(url: string, body: unknown) {
  try {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const json = await res.json().catch(() => ({}));
    return res.ok
      ? ({ ok: true, json } as const)
      : ({ ok: false, error: (json.error as string) ?? "Something went wrong on our side." } as const);
  } catch {
    // Offline, or the request never reached us: nothing was saved.
    return { ok: false, error: "We couldn't reach the workshop, so nothing was saved. Check your connection." } as const;
  }
}

const Skeleton = () => (
  <div role="status" className="overflow-hidden rounded-xl border bg-card" aria-busy="true">
    <span className="sr-only">Preparing your booking card…</span>
    <div aria-hidden className="flex items-center gap-3 border-b px-3.5 py-3">
      <div className="size-8 animate-pulse rounded-lg bg-muted" />
      <div className="flex-1 space-y-1.5">
        <div className="h-3.5 w-40 animate-pulse rounded bg-muted" />
        <div className="h-3 w-56 max-w-full animate-pulse rounded bg-muted" />
      </div>
    </div>
    <div aria-hidden className="grid grid-cols-2 gap-2 px-3.5 py-3 sm:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  </div>
);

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
      symptoms: z.string().describe("For a diagnostic appointment: the same symptoms as redirect_to_mechanic, in the customer's own words").optional(),
      clarifications: z
        .array(z.object({ question: z.string(), answer: z.string() }))
        .describe("For a diagnostic appointment after clarifying questions: each question you asked and the customer's answer, both word for word")
        .optional(),
    }),
    render: ({ args, status, respond }) => {
      if (status === ToolCallStatus.InProgress || !args.catalogId || !args.slots) return <Skeleton />;
      const entry = CATALOG.find((e) => e.id === args.catalogId);
      if (!entry)
        return (
          <p className="rounded-lg border bg-card px-3.5 py-3 text-sm text-muted-foreground">
            We couldn&apos;t show this booking card. Ask again, or describe the problem in other words.
          </p>
        );
      return (
        <SlotPicker
          icon={CalendarCheck}
          title={entry.name}
          subtitle={`${entry.durationMin} min · ${priceLabel(entry)}${entry.id === "CAT-DIAG" ? " · a mechanic looks at your car; you get a price before any repair" : ""}`}
          slots={args.slots as SlotOption[]}
          respond={status === ToolCallStatus.Executing ? respond : undefined}
          doneLabel="Booked for"
          onPick={async (s) => {
            // The server takes at most 2 answers of 300 characters: trim what the model sent rather than fail the booking.
            const clarifications = (args.clarifications ?? [])
              .filter((c) => c?.question?.trim() && c?.answer?.trim())
              .slice(0, 2)
              .map((c) => ({ question: c.question.trim().slice(0, 300), answer: c.answer.trim().slice(0, 300) }));
            const r = await post("/api/bookings", {
              catalogId: args.catalogId,
              vehicleId: args.vehicleId,
              day: s.day,
              start: s.start,
              symptoms: args.symptoms?.slice(0, 600),
              ...(clarifications.length && { clarifications }),
            });
            return r.ok
              ? {
                  ok: true,
                  result: { booked: true, confirmedBy: "the customer, who picked this time in the card", jobId: r.json.jobId, service: r.json.service, when: `${fmtDay(s.day)} ${s.start}` },
                  undo: r.json.undoToken ? { jobId: r.json.jobId, token: r.json.undoToken, kind: "book" } : undefined,
                }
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
              ? {
                  ok: true,
                  result: { moved: true, confirmedBy: "the customer, who picked this time in the card", jobId: args.jobId, when: `${fmtDay(s.day)} ${s.start}` },
                  undo: r.json.undoToken ? { jobId: args.jobId, token: r.json.undoToken, kind: "move" } : undefined,
                }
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
      <div className="overflow-hidden rounded-xl border border-sky-600/25 bg-card text-sm text-card-foreground shadow-xs">
        <div className="flex items-start gap-3 bg-sky-500/5 px-3.5 py-3 dark:bg-sky-500/10">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300">
            <Wrench className="size-4" aria-hidden />
          </span>
          <div className="min-w-0 space-y-1">
            <p className="font-medium">A mechanic will look at this</p>
            <p className="text-pretty text-muted-foreground">
              Problems like this can have several causes, so we don&apos;t guess online. A mechanic checks the car and you get a
              price before any repair.
            </p>
          </div>
        </div>
        {parameters?.safety && (
          <p
            role="alert"
            className="flex items-start gap-3 border-t border-destructive/30 bg-destructive/10 px-3.5 py-3 font-medium text-pretty text-red-800 dark:text-red-300"
          >
            <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden />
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
        <p className="flex items-center gap-2 py-0.5 text-[0.8125rem] text-muted-foreground">
          <Search className="size-3.5 shrink-0" aria-hidden /> {label}
        </p>
      );
    };
  useRenderTool({ name: "get_service_catalog", agentId: FRONTDESK, parameters: z.object({}), render: quiet("Checked our standard services · server") });
  useRenderTool({ name: "list_my_cars", agentId: FRONTDESK, parameters: z.object({}), render: quiet("Looked up your cars · server") });
  useRenderTool({ name: "find_slots", agentId: FRONTDESK, parameters: z.object({ catalogId: z.string() }), render: quiet("Checked the workshop's free times · server") });
  useRenderTool({ name: "my_bookings", agentId: FRONTDESK, parameters: z.object({}), render: quiet("Looked up your bookings · server") });
  useRenderTool({ name: "find_new_times", agentId: FRONTDESK, parameters: z.object({ jobId: z.string() }), render: quiet("Checked new times for your booking · server") });
}
