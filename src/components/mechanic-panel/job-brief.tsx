"use client";

import { useEffect, useState } from "react";
import {
  CircleCheck,
  CircleX,
  EyeOff,
  ListChecks,
  Loader2,
  MessageSquareText,
  Package,
  RotateCw,
  Search,
  TriangleAlert,
  UserRound,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

// The agent's suggestions for the mechanic on a job (GET /api/jobs/{id}/brief, or the workshop
// agent's job_brief tool): likely causes, what to check first, parts to have ready. Shown in
// My jobs and as a card in the chat, with the same layout. Staff only: the customer never sees it.
// Explicit colours: inside the chat sidebar CopilotKit redefines --destructive.

export interface MechanicBrief {
  jobId: string;
  vehicle: string;
  symptoms: string;
  generatedAt: string;
  possibleCauses: { cause: string; why: string; likelihood: string }[];
  checks: { step: string; minutes: number }[];
  partsToHaveReady: { partId: string; name: string; stock: number }[];
  suggestedSkill: string;
  suggestedMechanic: { id: string; name: string } | null;
  safety: string | null;
  /** The front desk's questions to the customer and their answers. Older briefs don't have it. */
  customerAnswers?: { question: string; answer: string }[];
}

/** A diagnostic appointment: the front desk sent the customer's problem to a mechanic. */
export const isDiagnostic = (work: string) => /^diagnostic:/i.test(work.trim());

/** The brief, the server's own error sentence, or null when the result can't be read. */
export function parseBrief(raw: unknown): MechanicBrief | { error: string } | null {
  const r = typeof raw === "string" ? safeJson(raw) : raw;
  if (!r || typeof r !== "object") return null;
  const o = r as Record<string, unknown>;
  if (typeof o.error === "string") return { error: o.error };
  if (!Array.isArray(o.possibleCauses) || !Array.isArray(o.checks) || !Array.isArray(o.partsToHaveReady)) return null;
  return o as unknown as MechanicBrief;
}

function safeJson(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

/** Only well-formed pairs: a brief saved before the field existed, or a bad row, shows nothing. */
const answersOf = (b: MechanicBrief) =>
  Array.isArray(b.customerAnswers)
    ? b.customerAnswers.filter((a) => a && typeof a.question === "string" && typeof a.answer === "string" && a.question.trim())
    : [];

const isEmpty = (b: MechanicBrief) => !b.possibleCauses.length && !b.checks.length && !b.partsToHaveReady.length && !b.safety;

/** "14:05", in the workshop's time zone. */
const clock = (iso: string) =>
  Number.isNaN(Date.parse(iso))
    ? null
    : new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bucharest" }).format(new Date(iso));

const LIKELIHOOD: Record<string, string> = {
  common: "bg-sky-100 text-sky-900 dark:bg-sky-500/20 dark:text-sky-200",
  possible: "bg-muted text-foreground/80",
  "less likely": "bg-transparent text-foreground/70 ring-1 ring-border",
};

function Section({ icon: Icon, title, children }: { icon: typeof Search; title: string; children: React.ReactNode }) {
  return (
    <section>
      <h4 className="mb-1 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-foreground/70 uppercase">
        <Icon className="size-3.5" aria-hidden />
        {title}
      </h4>
      {children}
    </section>
  );
}

/** The suggestions themselves: safety first, then causes, checks, parts and who is best suited. */
export function BriefView({ brief }: { brief: MechanicBrief }) {
  const written = clock(brief.generatedAt);
  const answers = answersOf(brief);
  return (
    <div className="space-y-3 text-sm">
      <p className="flex items-start gap-1.5 text-xs text-foreground/70">
        <EyeOff className="mt-px size-3.5 shrink-0" aria-hidden />
        <span>Suggestions for the mechanic. The customer doesn&apos;t see these.</span>
      </p>

      {brief.safety && (
        <p
          role="note"
          className="flex items-start gap-2 rounded-md border border-red-600/30 bg-red-50 px-2.5 py-2 font-medium text-red-900 dark:bg-red-950/50 dark:text-red-200"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            <span className="font-semibold">Safety first:</span> {brief.safety}
          </span>
        </p>
      )}

      {answers.length > 0 && (
        <Section icon={MessageSquareText} title="What the customer told the agent">
          <div className="space-y-1.5 rounded-md bg-background/60 px-2.5 py-2 ring-1 ring-border">
            {brief.symptoms.trim() && <p className="text-pretty">&ldquo;{brief.symptoms.trim()}&rdquo;</p>}
            <dl className="space-y-1.5">
              {answers.map((a, i) => (
                <div key={`${i}-${a.question}`}>
                  <dt className="text-xs font-medium text-foreground/70">{a.question}</dt>
                  <dd className="text-pretty">{a.answer.trim() || <span className="text-foreground/60">No answer</span>}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Section>
      )}

      {isEmpty(brief) ? (
        <p className="text-foreground/70">No suggestions for this job.</p>
      ) : (
        <>
          {brief.possibleCauses.length > 0 && (
            <Section icon={Search} title="Likely causes">
              <ul className="space-y-1.5">
                {brief.possibleCauses.map((c) => (
                  <li key={c.cause}>
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-medium">{c.cause}</span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-px text-xs font-medium",
                          LIKELIHOOD[c.likelihood] ?? LIKELIHOOD.possible,
                        )}
                      >
                        {c.likelihood}
                      </span>
                    </p>
                    <p className="text-pretty text-foreground/70">{c.why}</p>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {brief.checks.length > 0 && (
            <Section icon={ListChecks} title="Checks, in order">
              <ol className="space-y-1">
                {brief.checks.map((c, i) => (
                  <li key={`${i}-${c.step}`} className="flex items-baseline gap-2">
                    <span className="w-4 shrink-0 text-right font-medium text-foreground/60 tabular-nums">{i + 1}.</span>
                    <span className="min-w-0 flex-1 text-pretty">{c.step}</span>
                    <span className="shrink-0 text-xs text-foreground/70 tabular-nums">{c.minutes} min</span>
                  </li>
                ))}
              </ol>
            </Section>
          )}

          {brief.partsToHaveReady.length > 0 && (
            <Section icon={Package} title="Parts to have ready">
              <ul className="space-y-1">
                {brief.partsToHaveReady.map((p) => {
                  const out = p.stock <= 0;
                  return (
                    <li key={p.partId} className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate" title={p.name}>
                        {p.name} <span className="text-xs text-foreground/60">{p.partId}</span>
                      </span>
                      <span
                        className={cn(
                          "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-px text-xs font-semibold",
                          out
                            ? "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300"
                            : "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
                        )}
                      >
                        {out ? <CircleX className="size-3.5" aria-hidden /> : <CircleCheck className="size-3.5" aria-hidden />}
                        {out ? "Out of stock" : `${p.stock} in stock`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Section>
          )}
        </>
      )}

      {(brief.suggestedMechanic || written) && (
        <p className="flex flex-wrap items-center gap-x-1.5 border-t pt-2 text-xs text-foreground/70">
          {brief.suggestedMechanic && (
            <>
              <UserRound className="size-3.5" aria-hidden />
              <span>
                Best suited: <span className="font-medium text-foreground">{brief.suggestedMechanic.name}</span> (
                {brief.suggestedSkill})
              </span>
            </>
          )}
          {brief.suggestedMechanic && written && <span aria-hidden>·</span>}
          {written && <span>Written at {written} from the customer&apos;s description</span>}
        </p>
      )}
    </div>
  );
}

export function BriefSkeleton({ label = "Writing suggestions…" }: { label?: string }) {
  return (
    <div role="status" aria-busy="true" className="space-y-2">
      <p className="flex items-center gap-2 text-sm text-foreground/75">
        <Loader2 className="size-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden />
        {label}
      </p>
      <Skeleton className="h-3.5 w-3/4" />
      <Skeleton className="h-3.5 w-full" />
      <Skeleton className="h-3.5 w-2/3" />
    </div>
  );
}

type State = { kind: "loading" } | { kind: "ok"; brief: MechanicBrief } | { kind: "none"; why: string } | { kind: "error"; message: string };

/**
 * The suggestions for one job in My jobs, loaded when the block is opened. The first time the
 * server writes them (a few seconds); after that they come back at once.
 */
export function JobBriefBlock({ jobId }: { jobId: string }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    fetch(`/api/jobs/${encodeURIComponent(jobId)}/brief`, { cache: "no-store" })
      .then(async (r) => {
        const body = parseBrief(await r.json().catch(() => null));
        if (!alive) return;
        if (r.status === 401) return setState({ kind: "error", message: "You've been signed out. Sign in again to see the suggestions." });
        // 422: the customer's description can't be read (empty, or it had personal data): nothing to suggest from.
        if (r.status === 422) return setState({ kind: "none", why: "The customer's description can't be used, so there's nothing to go on." });
        if (r.ok && body && !("error" in body)) return setState({ kind: "ok", brief: body });
        // The server's refusals are whole sentences ("No job J-999.", "Couldn't write suggestions right now.").
        setState({
          kind: "error",
          message: body && "error" in body ? `${body.error.replace(/[.\s]+$/, "")}.` : "Couldn't load the suggestions right now.",
        });
      })
      .catch(() => alive && setState({ kind: "error", message: "Couldn't reach the workshop server." }));
    return () => {
      alive = false;
    };
  }, [jobId, attempt]);

  if (state.kind === "loading") return <BriefSkeleton label="Writing suggestions… (a few seconds the first time)" />;
  if (state.kind === "none") {
    return (
      <p className="text-sm text-foreground/70">
        <span className="font-medium text-foreground">No suggestions for this job.</span> {state.why}
      </p>
    );
  }
  if (state.kind === "error") {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        <p className="flex min-w-0 flex-1 items-start gap-1.5 text-red-700 dark:text-red-400">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{state.message}</span>
        </p>
        <Button
          size="xs"
          variant="outline"
          className="max-sm:h-11 max-sm:px-3"
          onClick={() => {
            setState({ kind: "loading" });
            setAttempt((n) => n + 1);
          }}
        >
          <RotateCw data-icon="inline-start" aria-hidden />
          Try again
        </Button>
      </div>
    );
  }
  return <BriefView brief={state.brief} />;
}
