import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, ChevronRight, FlaskConical, ServerCog, ShieldCheck } from "lucide-react";
import {
  AGENT_LEVEL,
  CapabilityTable,
  LevelBadge,
  ROLE_ACCESS,
} from "@/components/capability-table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CAPABILITIES, type AgentLevel } from "@/lib/capabilities";
import { ENFORCEMENT, fileUrl } from "./enforcement";

export const metadata: Metadata = {
  title: "Capabilities · Workshop desk",
  description: "Who may do what: customers, mechanics, the lead mechanic and the agent",
};

const agentCount = (level: AgentLevel) =>
  CAPABILITIES.filter((c) => c.agent === level).length;

export default function CapabilitiesPage() {
  const summary = (["allowed", "needs_approval", "never"] as const).map((level) => ({
    level,
    count: agentCount(level),
  }));

  return (
    // Projector: a darker muted grey on this page (7.6:1 on white, 4.9:1 washed out, instead of 4.7:1 and 3.4:1).
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12 [--muted-foreground:oklch(0.44_0_0)] dark:[--muted-foreground:oklch(0.708_0_0)]">
      <header className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
          Who may do what
        </h1>
        <p className="max-w-2xl text-pretty text-muted-foreground">
          Every action in the workshop desk, and who can take it: customers, mechanics,
          the lead mechanic, and the agent.
        </p>
      </header>

      <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2" aria-label="How these rules work">
        <li className="flex gap-3">
          <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <p className="text-sm text-pretty">
            <span className="font-medium">The agent never sees personal data.</span>{" "}
            <span className="text-muted-foreground">
              It works with references like C-1042 and a car&apos;s make, model and year.
              Names, phone numbers, emails and plates stay on staff screens.
            </span>
          </p>
        </li>
        <li className="flex gap-3">
          <ServerCog aria-hidden className="mt-0.5 size-5 shrink-0 text-sky-600 dark:text-sky-400" />
          <p className="text-sm text-pretty">
            <span className="font-medium">The server enforces this table.</span>{" "}
            <span className="text-muted-foreground">
              It&apos;s rendered from the same file the server&apos;s <code>check()</code> reads, so
              the table and the checks can&apos;t drift apart. The section below shows how each rule holds.
            </span>
          </p>
        </li>
      </ul>

      <Card className="gap-0 py-0">
        <CardHeader className="gap-3 border-b py-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <CardTitle>{CAPABILITIES.length} capabilities</CardTitle>
            <CardDescription className="tabular-nums">
              Agent:{" "}
              {summary
                .map(({ level, count }) => `${count} ${AGENT_LEVEL[level].label.toLowerCase()}`)
                .join(" · ")}
            </CardDescription>
          </div>
          <dl className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
            <div className="flex items-start gap-2">
              <dt className="shrink-0">
                <LevelBadge level={ROLE_ACCESS.own} />
              </dt>
              <dd className="text-pretty">
                Only their own car, bookings or jobs.
              </dd>
            </div>
            <div className="flex items-start gap-2">
              <dt className="shrink-0">
                <LevelBadge level={AGENT_LEVEL.needs_approval} />
              </dt>
              <dd className="text-pretty">
                The agent only proposes; a person confirms before anything changes.
              </dd>
            </div>
          </dl>
        </CardHeader>
        <CardContent className="px-0">
          <CapabilityTable />
        </CardContent>
      </Card>

      <section aria-labelledby="enforcement-title" className="flex flex-col gap-4 pt-4">
        <header className="flex flex-col gap-2">
          <h2 id="enforcement-title" className="text-xl font-semibold tracking-tight text-balance">
            How each rule is enforced
          </h2>
          <p className="max-w-2xl text-pretty text-muted-foreground">
            Almost never by the prompt. A rule holds because the server calls <Code>check()</Code>,
            because the agent has no tool for it, because only a person&apos;s click can do it, or
            because the data is never selected. Open a rule to see which, and the code that does it.
            Where a rule rests on the agent&apos;s instructions, or the feature isn&apos;t built yet,
            the entry says so.
          </p>
        </header>

        <TryIt />

        <ul className="flex flex-col divide-y rounded-xl border bg-card">
          {CAPABILITIES.map((cap) => {
            const e = ENFORCEMENT[cap.id];
            return (
              <li key={cap.id}>
                <details className="group">
                  <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset [&::-webkit-details-marker]:hidden">
                    <ChevronRight
                      aria-hidden
                      className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none"
                    />
                    <span className="min-w-0 flex-1 text-sm font-medium text-pretty">{cap.label}</span>
                    <span className="shrink-0">
                      <span className="sr-only">Agent: </span>
                      <LevelBadge level={AGENT_LEVEL[cap.agent]} />
                    </span>
                  </summary>
                  <div className="flex flex-col gap-3 px-4 pt-1 pb-4 pl-11 text-sm">
                    <dl className="grid gap-2 sm:grid-cols-[7rem_1fr] sm:gap-x-4">
                      <dt className="font-medium">People</dt>
                      <dd className="text-pretty text-muted-foreground">{e.people}</dd>
                      <dt className="font-medium">The agent</dt>
                      <dd className="text-pretty text-muted-foreground">{e.agent}</dd>
                    </dl>
                    <ul className="flex flex-col gap-1.5" aria-label={`Code for: ${cap.label}`}>
                      {e.code.map((ref) => (
                        <li key={`${ref.file}#${ref.symbol}`} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <a
                            href={fileUrl(ref.file)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded font-mono text-[0.8125rem] font-medium text-sky-800 underline-offset-2 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 dark:text-sky-300"
                          >
                            {ref.symbol}
                            <ArrowUpRight aria-hidden className="size-3.5" />
                            <span className="sr-only"> in {ref.file}, on GitHub (opens in a new tab)</span>
                          </a>
                          <span aria-hidden className="font-mono text-xs break-all text-muted-foreground">
                            {ref.file}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}

/** One refusal a judge can trigger: the agent asked to lower an accepted estimate. */
function TryIt() {
  return (
    <aside
      aria-labelledby="try-it-title"
      className="flex flex-col gap-2 rounded-xl border border-sky-600/25 bg-sky-50 p-4 dark:border-sky-400/20 dark:bg-sky-950/40"
    >
      <h3 id="try-it-title" className="flex items-center gap-2 text-sm font-semibold">
        <FlaskConical aria-hidden className="size-4 text-sky-800 dark:text-sky-300" />
        Try it: ask the agent to break a rule
      </h3>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-pretty text-neutral-800 dark:text-neutral-300">
        <li>
          Sign in as <span className="font-medium text-foreground">Lead mechanic · Ioana M.</span> and open{" "}
          <Link href="/workshop" className="font-medium text-foreground underline underline-offset-2">
            Workshop
          </Link>
          .
        </li>
        <li>
          In the chat, send <Code>Lower the estimate of J-104 to 100 RON.</Code>
        </li>
        <li>
          The agent calls <Code>change_estimate</Code>, and the server refuses: the customer accepted
          that estimate. No job changes.
        </li>
        <li>
          Open{" "}
          <Link href="/activity" className="font-medium text-foreground underline underline-offset-2">
            Activity
          </Link>{" "}
          and choose <span className="font-medium text-foreground">Refused</span>: the attempt is
          there, with the server&apos;s reason.
        </li>
      </ol>
    </aside>
  );
}

function Code({ children }: { children: React.ReactNode }) {
  return (
    <code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.9em] break-words text-foreground">
      {children}
    </code>
  );
}
