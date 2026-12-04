"use client";

import { useState } from "react";
import { CalendarClock, PackageX, TriangleAlert, Wrench, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { longDay, type BoardJob, type Plan } from "@/components/board/model";

type Kind = "lift" | "late" | "parts";

const KINDS: { id: Kind; label: string; hint: string; icon: LucideIcon }[] = [
  { id: "lift", label: "Lift out of service", hint: "A lift is broken or blocked", icon: Wrench },
  { id: "late", label: "Running late", hint: "A job is taking longer", icon: CalendarClock },
  { id: "parts", label: "Parts didn't arrive", hint: "A job can't go ahead today", icon: PackageX },
];

const LATE_MINUTES = [15, 30, 45, 60, 90];

/** "2026-12-04" + n days, as YYYY-MM-DD (UTC noon, so no time zone shifts the date). */
function addDays(day: string, n: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** The message the workshop agent receives. Job ids and lift names only: no personal data. */
export function problemMessage(
  p: { kind: "lift"; liftName: string; untilDay: string } | { kind: "late"; jobId: string; minutes: number } | { kind: "parts"; jobId: string },
) {
  switch (p.kind) {
    case "lift":
      return `${p.liftName} is broken until ${longDay(p.untilDay)}. Re-plan today's jobs on it.`;
    case "late":
      return `I'm running ${p.minutes} minutes late on ${p.jobId}. Re-plan what that affects.`;
    case "parts":
      return `The parts for ${p.jobId} didn't arrive today. Re-plan it.`;
  }
}

const jobLabel = (j: BoardJob) => `${j.id} · ${j.start ?? "not placed"} · ${j.vehicle}`;

/**
 * "Report a problem": a small form that turns a disruption into one sentence and
 * hands it to the workshop agent, which starts the re-plan in the chat.
 */
export function ReportProblem({
  plan,
  jobs,
  busy,
  onSend,
}: {
  plan: Plan | null;
  /** The jobs this person may report on (their own for a mechanic, all for the lead). */
  jobs: BoardJob[];
  /** The agent is already working: wait for it. */
  busy: boolean;
  onSend: (message: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>("lift");
  const [liftId, setLiftId] = useState<string | null>(null);
  const [untilDay, setUntilDay] = useState("");
  const [jobId, setJobId] = useState<string | null>(null);
  const [minutes, setMinutes] = useState(30);

  const lifts = plan?.lifts ?? [];
  const openJobs = jobs.filter((j) => j.status !== "done");
  const day = plan?.day ?? "";

  // Fresh defaults each time the form opens.
  function onOpenChange(next: boolean) {
    if (next) {
      setKind("lift");
      setLiftId(lifts[1]?.id ?? lifts[0]?.id ?? null);
      setUntilDay(day ? addDays(day, 1) : "");
      setJobId(openJobs[0]?.id ?? null);
      setMinutes(30);
    }
    setOpen(next);
  }

  const lift = lifts.find((l) => l.id === liftId);
  const message =
    kind === "lift"
      ? lift && untilDay >= day && untilDay
        ? problemMessage({ kind, liftName: lift.name, untilDay })
        : null
      : jobId && openJobs.some((j) => j.id === jobId)
        ? kind === "late"
          ? problemMessage({ kind, jobId, minutes })
          : problemMessage({ kind, jobId })
        : null;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!message || busy) return;
    setOpen(false);
    onSend(message);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger
        render={
          <Button variant="outline" size="sm" disabled={!plan}>
            <TriangleAlert data-icon="inline-start" className="text-amber-600 dark:text-amber-400" />
            Report a problem
          </Button>
        }
      />
      {/* Above the chat sidebar (z 1200), which would otherwise cover the form. */}
      <DialogContent className="z-[1300] max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Report a problem</DialogTitle>
            <DialogDescription>
              The workshop agent re-plans the jobs it affects. The lead mechanic approves the new plan before anything moves.
            </DialogDescription>
          </DialogHeader>

          <fieldset className="grid gap-2">
            <legend className="mb-2 text-xs font-medium text-muted-foreground">What happened?</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {KINDS.map((k) => (
                <label
                  key={k.id}
                  className={cn(
                    "flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 text-left transition-colors hover:bg-muted/60 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 sm:flex-col",
                    kind === k.id && "border-primary bg-primary/5 hover:bg-primary/5",
                  )}
                >
                  <input
                    type="radio"
                    name="problem-kind"
                    value={k.id}
                    checked={kind === k.id}
                    onChange={() => setKind(k.id)}
                    className="sr-only"
                  />
                  <k.icon className={cn("mt-0.5 size-4 shrink-0", kind === k.id ? "text-primary" : "text-muted-foreground")} aria-hidden />
                  <span>
                    <span className="block text-sm leading-tight font-medium">{k.label}</span>
                    <span className="block text-xs text-muted-foreground">{k.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {kind === "lift" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Lift" htmlFor="problem-lift">
                <Select
                  items={lifts.map((l) => ({ value: l.id, label: l.name }))}
                  value={liftId}
                  onValueChange={(v) => setLiftId(v as string | null)}
                >
                  <SelectTrigger id="problem-lift" className="w-full">
                    <SelectValue placeholder="Pick a lift" />
                  </SelectTrigger>
                  <SelectContent>
                    {lifts.map((l) => (
                      <SelectItem key={l.id} value={l.id}>
                        {l.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Out of service until" htmlFor="problem-until">
                <Input
                  id="problem-until"
                  type="date"
                  min={day}
                  value={untilDay}
                  onChange={(e) => setUntilDay(e.target.value)}
                  required
                />
              </Field>
            </div>
          )}

          {kind !== "lift" &&
            (openJobs.length === 0 ? (
              <p className="rounded-lg bg-muted px-3 py-2.5 text-sm text-muted-foreground">
                You have no open jobs today, so there&apos;s nothing to report here.
              </p>
            ) : (
              <div className="grid gap-3">
                <Field label="Which job?" htmlFor="problem-job">
                  <Select
                    items={openJobs.map((j) => ({ value: j.id, label: jobLabel(j) }))}
                    value={jobId}
                    onValueChange={(v) => setJobId(v as string | null)}
                  >
                    <SelectTrigger id="problem-job" className="w-full">
                      <SelectValue placeholder="Pick a job" />
                    </SelectTrigger>
                    <SelectContent>
                      {openJobs.map((j) => (
                        <SelectItem key={j.id} value={j.id}>
                          {jobLabel(j)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                {kind === "late" && (
                  <fieldset>
                    <legend className="mb-1.5 text-xs font-medium text-muted-foreground">How late?</legend>
                    <div className="flex flex-wrap gap-1.5">
                      {LATE_MINUTES.map((m) => (
                        <Button
                          key={m}
                          type="button"
                          size="sm"
                          variant={minutes === m ? "default" : "outline"}
                          aria-pressed={minutes === m}
                          onClick={() => setMinutes(m)}
                          className="tabular-nums"
                        >
                          {m} min
                        </Button>
                      ))}
                    </div>
                  </fieldset>
                )}
              </div>
            ))}

          {message && (
            <div className="rounded-lg border border-dashed px-3 py-2 text-sm">
              <p className="text-xs font-medium text-muted-foreground">The agent will get</p>
              <p className="mt-0.5">&ldquo;{message}&rdquo;</p>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!message || busy}>
              {busy ? "The agent is busy…" : "Send to the agent"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={htmlFor} className="text-xs font-medium text-muted-foreground">
        {label}
      </label>
      {children}
    </div>
  );
}
