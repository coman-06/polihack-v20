import type { Metadata } from "next";
import { ServerCog, ShieldCheck } from "lucide-react";
import {
  AGENT_LEVEL,
  CapabilityTable,
  LevelBadge,
  ROLE_ACCESS,
} from "@/components/capability-table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CAPABILITIES, type AgentLevel } from "@/lib/capabilities";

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
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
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
              It&apos;s rendered from the same file the server checks on every request, so
              what you see here is exactly what runs.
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
    </main>
  );
}
