"use client";

import { useState } from "react";
import { ToolCallStatus, useHumanInTheLoop } from "@copilotkit/react-core/v2";
import { z } from "zod";
import { CircleAlert, CircleCheck, CircleSlash, Loader2, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useWaitingCard } from "@/components/waiting-card";

// A mechanic tells the workshop agent what happened ("J-107 is waiting for front shocks",
// "started the Focus", "J-107 done, found the pads worn too") and the agent turns it into this
// card. Nothing changes until the mechanic presses Confirm: the click calls the same routes as
// the buttons in My jobs, with the mechanic's own session, so the server's rules apply exactly
// as for a button (own jobs only, one step at a time, no names or phone numbers in the text).
// The agent never gets a tool that changes a job by itself.

const AGENT = "workshop";
const STATUSES = ["scheduled", "in_progress", "waiting_parts", "done"] as const;
type Status = (typeof STATUSES)[number];

const STATUS_LABEL: Record<Status, string> = {
  scheduled: "Not started",
  in_progress: "In progress",
  waiting_parts: "Waiting for parts",
  done: "Done",
};

const LIMITS = { car: 60, part: 80, note: 200 } as const;

const Args = z.object({
  jobId: z.string().regex(/^J-\d{2,5}$/),
  car: z.string().max(LIMITS.car).optional(),
  status: z.enum(STATUSES).optional(),
  part: z.string().max(LIMITS.part).optional(),
  note: z.string().max(LIMITS.note).optional(),
});
type UpdateArgs = z.infer<typeof Args>;

/** "J107" or "j-107" from the model becomes "J-107"; anything else is left for the check below. */
function normalize(args: Record<string, unknown>) {
  const jobId = typeof args.jobId === "string" ? args.jobId.trim().toUpperCase().replace(/^J-?(\d{2,5})$/, "J-$1") : args.jobId;
  return { ...args, jobId };
}

/** Says which argument is wrong, so the agent can fix exactly that one. */
function argsProblem(error: z.ZodError): string {
  const field = String(error.issues[0]?.path[0] ?? "");
  if (field === "jobId") return "the job must look like J-107";
  if (field === "status") return `the status must be one of ${STATUSES.join(", ")}`;
  if (field === "car" || field === "part" || field === "note") return `${field} is longer than ${LIMITS[field]} characters; shorten it`;
  return "the update is not in the expected shape";
}

/** What the customer's My car timeline shows after the update (the server writes the messages). */
function customerSees(a: UpdateArgs, { withNote = true } = {}): string[] {
  const part = a.part?.trim();
  const lines: string[] = [];
  if (a.status === "in_progress") lines.push("Work in progress on their car");
  if (a.status === "waiting_parts") lines.push(`Waiting for a part${part ? `: ${part}` : ""}, and a message that we carry on when it arrives`);
  if (a.status === "done") lines.push("Ready for pickup, and a message that the car is ready");
  if (a.status === "scheduled") lines.push("The last step is taken back");
  if (withNote && a.note?.trim()) lines.push(`Update from the workshop: ${a.note.trim()}`);
  return lines;
}

async function send(url: string, method: "PATCH" | "POST", body: unknown): Promise<string | null> {
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    if (res.ok) return null;
    const data = (await res.json().catch(() => null)) as { error?: unknown } | null;
    return typeof data?.error === "string" ? data.error : `The server answered ${res.status}.`;
  } catch {
    return "Couldn't reach the server.";
  }
}

type Outcome =
  | {
      updated: true;
      confirmedBy: string;
      jobId: string;
      status?: Status;
      part?: string;
      note?: string;
      customerSees: string[];
      /** Set when the status was saved but the note wasn't: the note can be sent again on its own. */
      noteNotSaved?: { note: string; error: string };
    }
  | { updated: false; declined: true; jobId: string }
  | { updated: false; error: string; jobId: string };

/** Applies the update with the mechanic's session: the status first, then the note. */
async function apply(a: UpdateArgs): Promise<Outcome> {
  const job = encodeURIComponent(a.jobId);
  if (a.status) {
    const err = await send(`/api/jobs/${job}/status`, "PATCH", {
      status: a.status,
      note: a.status === "waiting_parts" && a.part?.trim() ? a.part.trim() : undefined,
    });
    if (err) return { updated: false, error: err, jobId: a.jobId };
  }
  const note = a.note?.trim();
  let noteNotSaved: { note: string; error: string } | undefined;
  if (note) {
    const err = await send(`/api/jobs/${job}/note`, "POST", { text: note });
    if (err && !a.status) return { updated: false, error: err, jobId: a.jobId };
    if (err) noteNotSaved = { note, error: err };
  }
  return {
    updated: true,
    confirmedBy: "the mechanic, who pressed Confirm on the card",
    jobId: a.jobId,
    status: a.status,
    part: a.part?.trim() || undefined,
    note: noteNotSaved ? undefined : note || undefined,
    customerSees: customerSees(a, { withNote: !noteNotSaved }),
    ...(noteNotSaved ? { noteNotSaved } : {}),
  };
}

function parseOutcome(result: unknown): Outcome | null {
  const v = typeof result === "string" ? (() => { try { return JSON.parse(result); } catch { return null; } })() : result;
  return v && typeof v === "object" && "updated" in v ? (v as Outcome) : null;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5 px-3.5 py-2.5 sm:grid-cols-[9.5rem_1fr] sm:gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-pretty">{children}</dd>
    </div>
  );
}

function OutcomeLine({ outcome }: { outcome: Outcome }) {
  if (outcome.updated && outcome.noteNotSaved)
    return (
      <p role="alert" className="flex items-start gap-2 text-amber-800 dark:text-amber-300">
        <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span className="min-w-0">
          Status saved. The update for the customer wasn&apos;t: {outcome.noteNotSaved.error.replace(/[.\s]+$/, "")}.
        </span>
      </p>
    );
  if (outcome.updated)
    return (
      <p role="status" className="flex items-start gap-2 font-medium text-emerald-800 dark:text-emerald-300">
        <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        Saved. The customer sees it on My car.
      </p>
    );
  if ("declined" in outcome)
    return (
      <p role="status" className="flex items-start gap-2 text-muted-foreground">
        <CircleSlash className="mt-0.5 size-4 shrink-0" aria-hidden />
        Not changed.
      </p>
    );
  return (
    <p role="alert" className="flex items-start gap-2 text-red-700 dark:text-red-400">
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span className="min-w-0">Not saved: {outcome.error.replace(/[.\s]+$/, "")}.</span>
    </p>
  );
}

function JobUpdateCard({
  args,
  respond,
  done,
}: {
  args: UpdateArgs;
  respond?: (result: Outcome) => void;
  done: Outcome | null;
}) {
  const [busy, setBusy] = useState(false);
  const [local, setLocal] = useState<Outcome | null>(null);
  const outcome = local ?? done;
  useWaitingCard(!!respond && !outcome);
  const finish = (o: Outcome) => {
    setLocal(o);
    respond?.(o);
  };
  const confirm = async () => {
    if (busy || !respond) return;
    setBusy(true);
    finish(await apply(args));
    setBusy(false);
  };
  const sees = customerSees(args);

  return (
    <div className="overflow-hidden rounded-xl border bg-card text-sm text-card-foreground shadow-xs">
      <div className="flex items-start gap-3 border-b px-3.5 py-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-sky-500/10 text-sky-700 dark:text-sky-300">
          <Wrench className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="font-medium">
            Update {args.jobId}
            {args.car ? <span className="font-normal text-muted-foreground"> · {args.car}</span> : null}
          </p>
          {!outcome && respond && <p className="text-muted-foreground">Nothing changes until you confirm.</p>}
        </div>
      </div>
      <dl className="divide-y">
        {args.status && (
          <Row label="New status">
            <span className="font-medium">{STATUS_LABEL[args.status]}</span>
            {args.status === "waiting_parts" && args.part?.trim() ? `: ${args.part.trim()}` : ""}
          </Row>
        )}
        {args.note?.trim() && <Row label="Update for the customer">&ldquo;{args.note.trim()}&rdquo;</Row>}
        <Row label="On the customer's My car">
          <ul className="list-disc space-y-0.5 pl-4 marker:text-muted-foreground">
            {sees.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </Row>
      </dl>
      <div className="border-t px-3.5 py-3">
        {outcome ? (
          <OutcomeLine outcome={outcome} />
        ) : respond ? (
          <div className="flex flex-wrap gap-2">
            <Button onClick={confirm} disabled={busy} className="max-sm:h-11 max-sm:px-4">
              {busy ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : <CircleCheck aria-hidden />}
              {busy ? "Saving…" : "Confirm"}
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => finish({ updated: false, declined: true, jobId: args.jobId })} className="max-sm:h-11 max-sm:px-4">
              Not now
            </Button>
          </div>
        ) : (
          <p className="text-muted-foreground">This card is no longer waiting for an answer.</p>
        )}
      </div>
    </div>
  );
}

function UpdateSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border bg-card" aria-busy="true" aria-label="Preparing the update">
      <div className="flex items-center gap-3 border-b px-3.5 py-3">
        <Skeleton className="size-8 rounded-lg" />
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3.5 w-52" />
        </div>
      </div>
      <div className="space-y-2 px-3.5 py-3">
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-3/4" />
      </div>
    </div>
  );
}

/** Registers confirm_job_update: the agent's run waits until the mechanic confirms or declines. */
export function useJobUpdateTool() {
  useHumanInTheLoop({
    name: "confirm_job_update",
    agentId: AGENT,
    description:
      "Show the mechanic a card with a live update on one of their jobs and wait. Only their click saves it: the new status (one step at a time) and/or a short update for the customer in the mechanic's own words. Use it when a mechanic tells you a job started, is waiting for a part, is done, or something the customer should know.",
    parameters: z.object({
      jobId: z.string().describe("e.g. J-107"),
      car: z.string().max(LIMITS.car).describe("The car's make, model and year from get_day_plan, e.g. 'Ford Focus 2015'").optional(),
      status: z
        .enum(STATUSES)
        .describe("The new status: in_progress (started or resumed), waiting_parts, done, or scheduled (take the last step back)")
        .optional(),
      part: z.string().max(LIMITS.part).describe("With waiting_parts: which part, in a few words, e.g. 'front shock absorbers'").optional(),
      note: z
        .string()
        .max(LIMITS.note)
        .describe("An update for the customer in the mechanic's own words, up to 200 characters, no names or phone numbers")
        .optional(),
    }),
    render: ({ args, status, respond, result }) => {
      if (status === ToolCallStatus.InProgress) return <UpdateSkeleton />;
      const parsed = Args.safeParse(normalize(args as Record<string, unknown>));
      const problem = !parsed.success
        ? argsProblem(parsed.error)
        : !parsed.data.status && !parsed.data.note?.trim()
          ? "it needs a new status or a short update for the customer"
          : null;
      if (!parsed.success || problem) {
        return (
          <div className="rounded-xl border bg-card px-3.5 py-3 text-sm">
            <p className="text-muted-foreground">This update can&apos;t be shown: {problem}.</p>
            {status === ToolCallStatus.Executing && (
              <Button
                variant="outline"
                className="mt-2 max-sm:h-11"
                onClick={() => respond({ updated: false, error: `Not shown: ${problem}. Fix that and call confirm_job_update again.`, jobId: String(args.jobId ?? "") })}
              >
                Close
              </Button>
            )}
          </div>
        );
      }
      return (
        <JobUpdateCard
          args={parsed.data}
          respond={status === ToolCallStatus.Executing ? respond : undefined}
          done={status === ToolCallStatus.Complete ? parseOutcome(result) : null}
        />
      );
    },
  });
}
