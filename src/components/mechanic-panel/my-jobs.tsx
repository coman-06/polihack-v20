"use client";

import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ArrowRightLeft,
  CalendarX2,
  Check,
  ChevronDown,
  Clock,
  Lightbulb,
  Loader2,
  MessageSquareText,
  Package,
  PackageOpen,
  PackageSearch,
  Play,
  Send,
  Sparkles,
  Undo2,
  Wrench,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { statusLabel, type BoardJob } from "@/components/board/model";
import { JobBriefBlock, isDiagnostic } from "./job-brief";
import { JobPartsBlock } from "./job-parts";
import { NOTE_MAX, PART_MAX, STEP_BACK, sendJobNote, type JobStatus } from "./use-my-jobs";

const STATUS_TONE: Record<string, string> = {
  scheduled: "bg-muted text-muted-foreground",
  in_progress: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  waiting_parts: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  done: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
};

type OnStatus = (jobId: string, status: JobStatus, note?: string) => Promise<string | null>;

/** A mechanic's jobs for today, in start-time order, with Start, Done, Waiting for parts and customer updates. */
export function MyJobsList({
  jobs,
  onStatus,
  movedIds,
  newIds,
  stuckIds,
}: {
  jobs: BoardJob[];
  onStatus: OnStatus;
  /** Moved by the last re-plan: marked "Moved" while its notice shows. */
  movedIds?: Set<string>;
  /** Came from another mechanic in the last re-plan: marked "New" while its notice shows. */
  newIds?: Set<string>;
  /** On a lift that's out of service today. */
  stuckIds?: Set<string>;
}) {
  if (jobs.length === 0) {
    return (
      <div className="flex items-center gap-3 px-4 py-5 text-sm text-muted-foreground">
        <PackageOpen className="size-5 shrink-0" aria-hidden />
        <p>
          <span className="font-medium text-foreground">No jobs for you today.</span> New work shows up here as soon as
          it&apos;s booked on your name.
        </p>
      </div>
    );
  }
  return (
    <ul className="@container max-h-64 divide-y overflow-y-auto overscroll-contain" aria-label="My jobs today">
      {jobs.map((j) => (
        <JobRow
          key={j.id}
          job={j}
          onStatus={onStatus}
          moved={movedIds?.has(j.id)}
          isNew={newIds?.has(j.id)}
          stuck={stuckIds?.has(j.id)}
        />
      ))}
    </ul>
  );
}

/**
 * The list scrolls (256 px high), so a form, its error sentence or the suggestions could open
 * below its fold: bring them into view when they appear.
 */
function useInView<T extends HTMLElement>(trigger: unknown) {
  const ref = useRef<T>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "nearest" });
  }, [trigger]);
  return ref;
}

/** The small actions under a job: compact on desktop, thumb-sized on phones. */
const SUB_ACTION =
  "h-6 px-2 text-xs text-foreground/75 max-sm:h-auto max-sm:min-h-11 max-sm:justify-start max-sm:px-2 max-sm:text-left max-sm:text-sm max-sm:leading-tight max-sm:whitespace-normal";

function JobRow({
  job,
  onStatus,
  moved,
  isNew,
  stuck,
}: {
  job: BoardJob;
  onStatus: OnStatus;
  moved?: boolean;
  isNew?: boolean;
  stuck?: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const action: { next: JobStatus; label: string; icon: typeof Play } | null =
    job.status === "scheduled"
      ? { next: "in_progress", label: "Start", icon: Play }
      : job.status === "in_progress"
        ? { next: "done", label: "Done", icon: Check }
        : job.status === "waiting_parts"
          ? { next: "in_progress", label: "Resume", icon: Play }
          : null;

  // One step back, for a Start or a Done pressed by mistake.
  const back = STEP_BACK[job.status];
  const [stepping, setStepping] = useState(false);

  /** One small form open at a time under the job: which part, or a word for the customer. */
  const [panel, setPanel] = useState<null | "parts" | "note">(null);
  /** The info block under the job: the agent's suggestions for a diagnostic, the parts report for any other job. */
  const [briefOpen, setBriefOpen] = useState(false);
  const briefRef = useInView<HTMLDivElement>(briefOpen);
  const ids = useId();
  const active = job.status !== "done";
  const diagnostic = isDiagnostic(job.work);

  // Keyboard focus. A button is disabled while it saves, which drops focus, and Done or a
  // closed form removes the button that had it. So after each step focus goes to the button
  // that was used, or to the row's next useful one: Start/Done/Resume, then Undo.
  const actionRef = useRef<HTMLButtonElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const partsRef = useRef<HTMLButtonElement>(null);
  const noteRef = useRef<HTMLButtonElement>(null);
  const focusTo = useRef<React.RefObject<HTMLButtonElement | null>[] | null>(null);
  const rowRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (!focusTo.current) return;
    // Only if focus was lost or is still in this row: someone who clicked into the chat while
    // Start saved keeps their focus there (a Space typed into the chat must not press Done).
    const a = document.activeElement;
    if (a && a !== document.body && !rowRef.current?.contains(a)) {
      focusTo.current = null;
      return;
    }
    const el = focusTo.current.map((r) => r.current).find((b) => b && !b.disabled);
    if (!el) return;
    focusTo.current = null;
    el.focus();
  });
  /** Close the open form; Cancel and Esc go back to the button that opened it. */
  const closePanel = (to: React.RefObject<HTMLButtonElement | null>) => {
    focusTo.current = [to, actionRef, backRef];
    setPanel(null);
  };

  async function run() {
    if (!action) return;
    setPending(true);
    setRefusal(null);
    const reason = await onStatus(job.id, action.next);
    focusTo.current = [actionRef, backRef];
    setPending(false);
    setRefusal(reason);
    if (!reason && action.label === "Resume") toast.success(`${job.id}: back at work`, { description: `${job.vehicle}: the part is in.` });
  }

  async function stepBack() {
    if (!back) return;
    setStepping(true);
    setRefusal(null);
    const reason = await onStatus(job.id, back.to);
    // The main action first: the back button may now step back once more (Not started yet), so a
    // second Enter on it would undo too far.
    focusTo.current = [actionRef, backRef];
    setStepping(false);
    setRefusal(reason);
    if (reason) toast.error(`${job.id} didn't change`, { description: reason });
    else toast.success(`${job.id}: ${back.label.toLowerCase()}`, { description: `${job.vehicle} is back to ${statusLabel(back.to)}.` });
  }

  const toggle = (p: "parts" | "note") => setPanel((cur) => (cur === p ? null : p));

  const Icon = action?.icon;
  const busy = pending || stepping;
  return (
    <li ref={rowRef} className={cn("px-4 py-2.5", job.status === "done" && "opacity-70")}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 @xl:flex-nowrap @xl:gap-x-4">
        <div className="flex shrink-0 items-center gap-1.5 font-mono text-sm whitespace-nowrap tabular-nums @xl:w-28">
          <Clock className="hidden size-3.5 text-muted-foreground @sm:block" aria-hidden />
          {job.start ? (
            <span>
              {job.start}
              <span className="text-muted-foreground">–{job.end}</span>
            </span>
          ) : (
            <span className="text-muted-foreground">Not placed</span>
          )}
        </div>
        <div className="order-last min-w-0 basis-full @xl:order-none @xl:flex-1 @xl:basis-auto">
          <p className="truncate text-sm font-medium" title={`${job.vehicle} · ${job.id}`}>
            {job.vehicle} <span className="font-normal text-muted-foreground">· {job.id}</span>
          </p>
          <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
            <Wrench className="size-3 shrink-0" aria-hidden />
            <span className="truncate" title={job.work}>
              {job.work}
            </span>
          </p>
        </div>
        <span
          className={cn(
            "inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-medium",
            STATUS_TONE[job.status] ?? STATUS_TONE.scheduled,
            // On a phone, "Scheduled" (the plain default) makes way for a Moved, New or new-time badge.
            (moved || isNew || stuck) && job.status === "scheduled" && "@max-sm:hidden",
          )}
        >
          {statusLabel(job.status)}
        </span>
        {/* Icon and word, like the board's job blocks: not colour alone. On a phone the word
            goes to screen readers only (like the board's narrow blocks), so time, status, badge
            and the button still share one line; the notice above says it in words. */}
        {moved && (
          <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-amber-700 px-2.5 text-xs font-semibold text-white @max-sm:px-1.5 dark:bg-amber-400 dark:text-amber-950">
            <ArrowRightLeft className="size-3.5" aria-hidden />
            <span className="@max-sm:sr-only">Moved</span>
          </span>
        )}
        {isNew && (
          <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-amber-700 px-2.5 text-xs font-semibold text-white @max-sm:px-1.5 dark:bg-amber-400 dark:text-amber-950">
            <Sparkles className="size-3.5" aria-hidden />
            <span className="@max-sm:sr-only">New</span>
          </span>
        )}
        {stuck && (
          <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-red-700 px-2.5 text-xs font-semibold text-white @max-sm:px-1.5 dark:bg-red-400 dark:text-red-950">
            <CalendarX2 className="size-3.5" aria-hidden />
            <span className="@max-sm:sr-only">Needs a new time</span>
          </span>
        )}
        {back && (
          <Button
            ref={backRef}
            size="xs"
            variant="ghost"
            onClick={stepBack}
            disabled={busy}
            aria-label={`Undo: put ${job.id} back to ${statusLabel(back.to).toLowerCase()}`}
            title={`${back.label}: back to ${statusLabel(back.to)}`}
            className="shrink-0 text-muted-foreground max-sm:h-11 max-sm:px-3 max-sm:text-sm @max-sm:order-last"
          >
            {stepping ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Undo2 data-icon="inline-start" />}
            {stepping ? "Saving" : "Undo"}
          </Button>
        )}
        {/* On a phone the time line has no room for the button: Undo and the main action go under
            the car instead, with the main action at the right edge, under the thumb. */}
        <div className="ml-auto shrink-0 text-right @xl:w-24 @max-sm:order-last">
          {action && Icon && (
            <Button
              ref={actionRef}
              size="sm"
              variant={action.next === "done" ? "default" : "outline"}
              onClick={run}
              disabled={busy}
              aria-label={`${action.label} ${job.id}, ${job.vehicle}`}
              // Thumb-sized on phones (44 px), compact on desktop.
              className="@xl:w-full max-sm:h-11 max-sm:min-w-24 max-sm:px-4 max-sm:text-sm"
            >
              {pending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Icon data-icon="inline-start" />}
              {pending ? "Saving" : action.label}
            </Button>
          )}
        </div>
      </div>

      {refusal && (
        <p role="alert" className="mt-1.5 text-xs text-destructive @xl:pl-32">
          {refusal}
        </p>
      )}

      {/* Every job has its info toggle (suggestions or parts), so this row always shows. */}
      <div className="mt-0.5 -ml-2 flex flex-wrap items-center gap-x-1 @xl:ml-30 @max-sm:grid @max-sm:grid-cols-2">
        {job.status === "in_progress" && (
          <Button
            ref={partsRef}
            size="xs"
            variant="ghost"
            className={cn(SUB_ACTION, panel === "parts" && "bg-muted text-foreground")}
            aria-expanded={panel === "parts"}
            aria-controls={`${ids}-parts`}
            // One per job in the list: the job id keeps the names apart.
            aria-label={`Waiting for parts: ${job.id}`}
            onClick={() => toggle("parts")}
            disabled={busy}
          >
            <PackageSearch data-icon="inline-start" aria-hidden />
            Waiting for parts
          </Button>
        )}
        {active && (
          <Button
            ref={noteRef}
            size="xs"
            variant="ghost"
            className={cn(SUB_ACTION, panel === "note" && "bg-muted text-foreground")}
            aria-expanded={panel === "note"}
            aria-controls={`${ids}-note`}
            aria-label={`Update the customer about ${job.id}`}
            onClick={() => toggle("note")}
          >
            <MessageSquareText data-icon="inline-start" aria-hidden />
            Update the customer
          </Button>
        )}
        <Button
          size="xs"
          variant="ghost"
          className={cn(SUB_ACTION, briefOpen && "bg-muted text-foreground")}
          aria-expanded={briefOpen}
          aria-controls={`${ids}-brief`}
          aria-label={diagnostic ? `Agent's suggestions for ${job.id}` : `Parts for ${job.id}`}
          onClick={() => setBriefOpen((o) => !o)}
        >
          {diagnostic ? <Lightbulb data-icon="inline-start" aria-hidden /> : <Package data-icon="inline-start" aria-hidden />}
          {diagnostic ? <>Agent&apos;s suggestions</> : "Parts"}
          <ChevronDown
            data-icon="inline-end"
            aria-hidden
            className={cn("transition-transform motion-reduce:transition-none", briefOpen && "rotate-180")}
          />
        </Button>
      </div>

      {panel === "parts" && job.status === "in_progress" && (
        <PartsForm id={`${ids}-parts`} job={job} onStatus={onStatus} onClose={() => closePanel(partsRef)} />
      )}
      {panel === "note" && active && <NoteForm id={`${ids}-note`} job={job} onClose={() => closePanel(noteRef)} />}
      {briefOpen && (
        <div ref={briefRef} id={`${ids}-brief`} className="mt-2 rounded-lg border bg-muted/30 px-3 py-2.5 @xl:ml-32">
          {diagnostic ? <JobBriefBlock jobId={job.id} /> : <JobPartsBlock jobId={job.id} />}
        </div>
      )}
    </li>
  );
}

/** Esc closes a small form, like Cancel, unless it is saving. */
const escapeCloses = (busy: boolean, onClose: () => void) => (e: React.KeyboardEvent) => {
  if (e.key !== "Escape" || busy) return;
  e.preventDefault();
  e.stopPropagation();
  onClose();
};

/** "Waiting for parts": which part, optional. The customer sees it in their timeline. */
function PartsForm({ id, job, onStatus, onClose }: { id: string; job: BoardJob; onStatus: OnStatus; onClose: () => void }) {
  const [part, setPart] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ref = useInView<HTMLFormElement>(error);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const name = part.trim();
    const reason = await onStatus(job.id, "waiting_parts", name || undefined);
    setSaving(false);
    if (reason) return setError(reason);
    toast.success(`${job.id}: waiting for parts`, {
      description: name ? `Waiting for: ${name}. The customer sees it on My car.` : "The customer sees it on My car.",
    });
    onClose();
  }

  return (
    <form ref={ref} id={id} onSubmit={submit} onKeyDown={escapeCloses(saving, onClose)} className="mt-2 space-y-2 rounded-lg border bg-muted/30 px-3 py-2.5 @xl:ml-32">
      <label htmlFor={`${id}-input`} className="block text-xs font-medium">
        Which part are you waiting for? <span className="font-normal text-foreground/70">(optional)</span>
      </label>
      <div className="flex flex-wrap gap-2">
        <Input
          id={`${id}-input`}
          value={part}
          onChange={(e) => setPart(e.target.value)}
          maxLength={PART_MAX}
          placeholder="e.g. front shock absorber"
          autoComplete="off"
          autoFocus
          disabled={saving}
          aria-invalid={!!error || undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="min-w-0 flex-1 basis-48 max-sm:h-11"
        />
        <div className="flex gap-2">
          <Button type="submit" size="sm" disabled={saving} className="max-sm:h-11 max-sm:px-4">
            {saving ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <PackageSearch data-icon="inline-start" />}
            {saving ? "Saving" : "Mark waiting"}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={onClose} disabled={saving} className="max-sm:h-11 max-sm:px-4">
            Cancel
          </Button>
        </div>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}

/** A short word for the customer about their car. It shows in their timeline on My car. */
function NoteForm({ id, job, onClose }: { id: string; job: BoardJob; onClose: () => void }) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ref = useInView<HTMLFormElement>(error);
  const left = NOTE_MAX - text.length;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const msg = text.trim();
    if (!msg) return;
    setSending(true);
    setError(null);
    const reason = await sendJobNote(job.id, msg);
    setSending(false);
    if (reason) return setError(reason);
    toast.success("Sent to the customer", { description: `${job.id} · ${job.vehicle}. It shows in their timeline.` });
    onClose();
  }

  return (
    <form ref={ref} id={id} onSubmit={submit} onKeyDown={escapeCloses(sending, onClose)} className="mt-2 space-y-2 rounded-lg border bg-muted/30 px-3 py-2.5 @xl:ml-32">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={`${id}-text`} className="text-xs font-medium">
          Update for the customer
        </label>
        <span
          id={`${id}-count`}
          // Read out only near the limit, not on every key.
          aria-live={left <= 20 ? "polite" : "off"}
          className={cn("text-xs tabular-nums", left <= 20 ? "font-medium text-amber-800 dark:text-amber-300" : "text-foreground/70")}
        >
          {text.length}/{NOTE_MAX}
        </span>
      </div>
      <Textarea
        id={`${id}-text`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={NOTE_MAX}
        rows={2}
        placeholder="e.g. The new pads are on; we're testing the brakes now."
        autoFocus
        disabled={sending}
        aria-invalid={!!error || undefined}
        aria-describedby={`${id}-help ${id}-count${error ? ` ${id}-error` : ""}`}
        className="min-h-14 resize-none bg-background"
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) e.currentTarget.form?.requestSubmit();
        }}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p id={`${id}-help`} className="text-xs text-foreground/70">
          They see it on My car. No names or phone numbers.
        </p>
        <div className="flex gap-2">
          <Button type="button" size="sm" variant="ghost" onClick={onClose} disabled={sending} className="max-sm:h-11 max-sm:px-4">
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={sending || !text.trim()} className="max-sm:h-11 max-sm:px-4">
            {sending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Send data-icon="inline-start" />}
            {sending ? "Sending" : "Send"}
          </Button>
        </div>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}

export function MyJobsSkeleton() {
  return (
    <div role="status" className="divide-y" aria-busy="true">
      <span className="sr-only">Loading your jobs…</span>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-3">
          <Skeleton className="h-4 w-24" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-4 w-48 max-w-full" />
            <Skeleton className="h-3 w-64 max-w-full" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="h-7 w-24" />
        </div>
      ))}
    </div>
  );
}
