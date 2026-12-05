import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  Check,
  EyeOff,
  FlaskConical,
  Hand,
  MessagesSquare,
  Minus,
  ServerCog,
  ShieldCheck,
  Wrench,
  X,
} from "lucide-react";
import { ArchitectureDiagram } from "@/components/how-it-works/architecture-diagram";
import { Code, Section } from "@/components/how-it-works/section";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { APP_NAME } from "@/lib/brand";
import { CAPABILITIES, type AgentLevel } from "@/lib/capabilities";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: `How it works · ${APP_NAME}`,
  description:
    "The two agents, AG-UI and A2UI, human approval, permissions and GDPR in the workshop desk",
};

const EVAL_URL = "https://github.com/coman-06/polihack-v20/blob/main/docs/triage-eval.md";

const CONTENTS = [
  { id: "agents", label: "The two agents" },
  { id: "architecture", label: "Architecture" },
  { id: "protocols", label: "AG-UI and A2UI" },
  { id: "approval", label: "Human approval" },
  { id: "fallback", label: "Scripted fallback" },
  { id: "permissions", label: "Permissions" },
  { id: "gdpr", label: "GDPR" },
  { id: "tested", label: "Tested" },
];

const AGENTS = [
  {
    icon: MessagesSquare,
    name: "Front desk",
    who: "For customers, on Request a repair and My car",
    does: [
      "Matches the problem against the service catalog",
      "Simple job: a price range and real free slots; the customer picks a time, then clicks Confirm",
      "Complex, vague or safety-related: no diagnosis, no price, a diagnostic appointment with a mechanic",
      "Finds new times when a customer wants to move a booking, never the time it already has",
    ],
    never: "Diagnoses, prices outside the catalog, or books and moves by itself",
    tools: [
      "get_service_catalog",
      "list_my_cars",
      "redirect_to_mechanic",
      "find_slots",
      "confirm_booking",
      "my_bookings",
      "find_new_times",
      "confirm_move",
    ],
  },
  {
    icon: Wrench,
    name: "Workshop agent",
    who: "For mechanics and the lead mechanic, on the Workshop board",
    does: [
      "Reads the day: lifts, mechanics, shifts, outages and every job",
      "Turns a disruption (“Lift 2 is down”) into a re-plan proposal; for a lift outage the server computes a plan that passes every rule, and the agent proposes it",
      "Draws an options card when a job can’t fit today",
      "Applies the re-plan only after the lead mechanic approves",
    ],
    never: "Approves its own plan, changes an accepted estimate, or cancels a job",
    tools: [
      "plan_around_outage",
      "get_day_plan",
      "propose_replan",
      "request_approval",
      "apply_proposal",
      "change_estimate",
      "render_a2ui",
    ],
  },
];

const APPROVAL_STEPS = [
  { who: "Agent", title: "Proposes", body: "Saves a re-plan with propose_replan. Nothing on the board moves." },
  {
    who: "Server",
    title: "Validates",
    body: "Checks skills, shifts, lift kinds, outages and double bookings, and sends any problem back to the agent to fix.",
  },
  {
    who: "Lead mechanic",
    title: "Approves",
    body: "The run pauses on an approval card. The click goes straight to the server, never through the model. Only once it is saved does the agent hear the decision, with its next step: apply_proposal.",
  },
  {
    who: "Server",
    title: "Applies",
    body: "apply_proposal moves the jobs, records the outage and queues the customer messages. It refuses anything not approved.",
  },
];

const AFTER_APPLY = [
  {
    title: "On the board",
    body: "A “What changed” strip lists every moved job, old time to new, and any job still on a broken lift is drawn “Needs a new time”.",
  },
  {
    title: "In each mechanic’s panel",
    body: "A notice lists which of their own jobs moved, from where to where, and why. Moved, New and Needs a new time badges mark the rows.",
  },
  {
    title: "In the activity log",
    body: "Staff see every proposal, approval and change. The Refused filter lists what the server turned down, with its reason.",
  },
];

const REFUSALS = [
  "Applying a proposal that isn’t approved, or no longer fits the board",
  "Approval by anyone except the lead mechanic",
  "Changing an estimate the customer accepted",
  "Proposal texts with phone numbers, emails or number plates",
  "Booking a slot that was just taken or that overlaps the customer’s own booking, or moving someone else’s booking",
];

const FALLBACK_STEPS = ["plan_around_outage", "propose_replan", "request_approval", "apply_proposal"];

const FALLBACK_SAME = [
  "The same server tools, called in a fixed order",
  "The same approval cards: nothing moves until the lead mechanic approves",
  "The same permission checks on the server",
  "The same AG-UI events, so the chat shows the same tool lines and the board moves the same way",
];

const FALLBACK_DIFFERENT = [
  "No AI model: a script reads the message and runs the steps",
  "Lift outages only, such as “Lift 2 is broken until Thursday”, in English or Romanian",
  "No A2UI options card: jobs that don’t fit get a second approval card proposing their earliest real slots",
];

/** Rules the table states but no code enforces yet; /capabilities says the same. */
const NOT_ENFORCED = [
  { rule: "Ordering a part, cancelling a booking, editing customer details", why: "Not built yet, for anyone: no screen, route or agent tool does them." },
  { rule: "Changing an accepted estimate, for people", why: "No estimate editor yet. The agent's attempt is refused and logged." },
  { rule: "Never diagnosing", why: "No agent has a diagnosis tool, but what it writes in its own words is held by its instructions. The eval below measures it." },
];

const AGENT_VIEW_STEPS = [
  <>Sign in as <span className="font-medium text-foreground">Lead mechanic · Ioana M.</span> and open{" "}<Link href="/workshop" className="font-medium text-foreground underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">Workshop</Link>.</>,
  <>Click <span className="font-medium text-foreground">Agent&apos;s view</span> in the board&apos;s header: customers&apos; names turn into references like <Code>C-1001</Code>; the car stays.</>,
  <><span className="font-medium text-foreground">Show raw data</span> opens one job exactly as the agent&apos;s tools receive it.</>,
];

const AGENT_SEES = ["C-1042 (a customer reference)", "J-107 (a job reference)", "Ford Focus 2015 (make, model, year)"];
const AGENT_NEVER = ["Customer names", "Phone numbers", "Emails", "Number plates"];

const LEVEL_LABEL: Record<AgentLevel, string> = {
  allowed: "allowed",
  needs_approval: "need a person’s approval",
  never: "never allowed",
};

export default function HowItWorksPage() {
  const agentCounts = (["allowed", "needs_approval", "never"] as const).map((level) => ({
    level,
    count: CAPABILITIES.filter((c) => c.agent === level).length,
  }));

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-4">
        <p className="text-sm font-medium text-muted-foreground">For the judges</p>
        <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          How it works
        </h1>
        <p className="max-w-2xl text-lg text-pretty text-muted-foreground">
          <span className="text-foreground">
            Many small workshops have no front desk: the phone is answered by a mechanic between jobs,
            and when a lift breaks someone re-plans the day by hand.
          </span>{" "}
          Here two AI agents do the front desk&apos;s work, and a person confirms every change.
        </p>
        <nav aria-label="On this page" className="pt-2">
          <ul className="flex flex-wrap gap-2">
            {CONTENTS.map(({ id, label }) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  className="inline-flex h-8 items-center rounded-full border px-3 text-sm text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <Section
        id="agents"
        number={1}
        title="Two agents, one for each side of the counter"
        lead="Both run Claude through CopilotKit's built-in agent. The server builds one per request from the signed session, so the tools are bound to who is asking: staff get the workshop agent, a customer gets the front desk tied to their own customer reference."
        files={["src/lib/frontdesk.ts", "src/lib/agent.ts", "src/app/api/copilotkit/[[...slug]]/route.ts"]}
      >
        <div className="grid gap-4 md:grid-cols-2">
          {AGENTS.map((a) => (
            <Card key={a.name} className="gap-4">
              <CardHeader className="gap-1.5">
                <div className="flex items-center gap-2">
                  <a.icon aria-hidden className="size-5 text-amber-600 dark:text-amber-400" />
                  <CardTitle className="text-lg">{a.name}</CardTitle>
                </div>
                <CardDescription>{a.who}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <ul className="flex flex-col gap-2 text-sm">
                  {a.does.map((d) => (
                    <li key={d} className="flex gap-2">
                      <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span className="text-pretty">{d}</span>
                    </li>
                  ))}
                  <li className="flex gap-2">
                    <X aria-hidden className="mt-0.5 size-4 shrink-0 text-destructive" />
                    <span className="text-pretty">
                      <span className="font-medium">Never:</span> {a.never.toLowerCase()}
                    </span>
                  </li>
                </ul>
                <div className="flex flex-col gap-2">
                  <p className="text-xs text-muted-foreground">Its tools</p>
                  <ul className="flex flex-wrap gap-1.5" aria-label={`${a.name} tools`}>
                    {a.tools.map((t) => (
                      <li key={t}>
                        <Badge variant="outline" className="font-mono font-normal">
                          {t}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </Section>

      <Section
        id="architecture"
        number={2}
        title="Architecture"
        lead="A conversation flows from the browser to the agents over AG-UI. Every change, whether an agent's tool call or a person's click, takes the same path through the permission check and the server's own checks."
        files={[
          "src/app/api/copilotkit/[[...slug]]/route.ts",
          "src/lib/ai.ts",
          "src/lib/capabilities.ts",
          "src/lib/workshop.ts",
          "src/lib/db.ts",
        ]}
      >
        <ArchitectureDiagram />
      </Section>

      <Section
        id="protocols"
        number={3}
        title="AG-UI and A2UI, and what each one does here"
        files={[
          "src/app/api/copilotkit/[[...slug]]/route.ts",
          "src/components/approval-card.tsx",
          "src/components/frontdesk-tools.tsx",
          "src/components/a2ui-catalog.tsx",
          "src/lib/agent.ts",
        ]}
      >
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="gap-3">
            <CardHeader className="gap-1.5">
              <CardTitle className="text-lg">AG-UI</CardTitle>
              <CardDescription>The event stream between the agents and the website</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              <p className="text-pretty">It carries three things:</p>
              <ul className="flex flex-col gap-2 text-pretty">
                <li>
                  <span className="font-medium">The chat messages,</span>{" "}
                  <span className="text-muted-foreground">streamed as the agent writes them.</span>
                </li>
                <li>
                  <span className="font-medium">Every tool call,</span>{" "}
                  <span className="text-muted-foreground">
                    shown in both chats as a readable line, so you see what the agent did.
                  </span>
                </li>
                <li>
                  <span className="font-medium">The approval pause.</span>{" "}
                  <span className="text-muted-foreground">
                    <Code>request_approval</Code>, <Code>confirm_booking</Code> and{" "}
                    <Code>confirm_move</Code> run in the browser, so the agent&apos;s run stops
                    until a person clicks.
                  </span>
                </li>
              </ul>
            </CardContent>
          </Card>
          <Card className="gap-3">
            <CardHeader className="gap-1.5">
              <CardTitle className="text-lg">A2UI</CardTitle>
              <CardDescription>Interface the agent builds, from our own component catalog</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              <p className="text-pretty">
                When a job can&apos;t fit today, the workshop agent draws an options card: the job
                as a <Code>JobCard</Code> and 2&ndash;3 options from the day plan as buttons. The click goes
                back to the agent as a <Code>choose_option</Code> event.
              </p>
              <p className="text-pretty text-muted-foreground">
                The agent can only use components we registered in the{" "}
                <Code>polihack-v20/workshop@1</Code> catalog (<Code>JobCard</Code> plus A2UI&apos;s
                basic components such as <Code>Column</Code>, <Code>Row</Code>, <Code>Text</Code>{" "}
                and <Code>Button</Code>), so it can&apos;t invent screens.
              </p>
            </CardContent>
          </Card>
        </div>
        <p className="max-w-2xl text-sm text-pretty text-muted-foreground">
          <span className="font-medium text-foreground">Why not A2A:</span> our two agents serve
          different people and never need to talk to each other, so an agent-to-agent protocol
          would add a network hop without changing anything a user sees.
        </p>
      </Section>

      <Section
        id="approval"
        number={4}
        title="The agent proposes, a person decides"
        lead="No change reaches the board, a booking or a customer without a person's click. Bookings and moves happen only when the customer picks a time on their own card, then clicks Confirm."
        files={[
          "src/lib/workshop.ts",
          "src/app/api/proposals/[id]/decision/route.ts",
          "src/app/api/bookings/route.ts",
          "src/app/api/bookings/[id]/move/route.ts",
          "src/components/approval-card.tsx",
        ]}
      >
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {APPROVAL_STEPS.map((s, i) => (
            <li key={s.title} className="relative flex flex-col gap-2 rounded-lg border bg-card p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-muted-foreground tabular-nums">{i + 1}</span>
                <Badge
                  variant={s.who === "Lead mechanic" ? "default" : "secondary"}
                  className="font-normal"
                >
                  {s.who === "Lead mechanic" && <Hand aria-hidden />}
                  {s.who}
                </Badge>
              </div>
              <p className="font-medium">{s.title}</p>
              <p className="text-sm text-pretty text-muted-foreground">{s.body}</p>
            </li>
          ))}
        </ol>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
          {AFTER_APPLY.map((a) => (
            <div key={a.title} className="flex flex-col gap-0.5">
              <dt className="font-medium">{a.title}</dt>
              <dd className="text-pretty text-muted-foreground">{a.body}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-col gap-3 rounded-lg border p-4">
          <p className="flex items-center gap-2 text-sm font-medium">
            <ServerCog aria-hidden className="size-4 text-sky-600 dark:text-sky-400" />
            The server refuses, whatever the model says:
          </p>
          <ul className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            {REFUSALS.map((r) => (
              <li key={r} className="flex gap-2 text-pretty text-muted-foreground">
                <X aria-hidden className="mt-0.5 size-4 shrink-0 text-destructive" />
                {r}
              </li>
            ))}
          </ul>
          <p className="text-xs text-pretty text-muted-foreground">
            All of these except the taken or overlapping slot are written to the activity log, under Refused.
          </p>
        </div>
      </Section>

      <Section
        id="fallback"
        number={5}
        title="If the model fails: a scripted fallback"
        lead="A live demo can't depend on a model API answering. If it's down or misbehaving, the lead mechanic switches the workshop chat to a script with no AI model. It covers the demo's disruption, a broken lift, and nothing else."
        files={["src/lib/scripted-agent.ts", "src/components/agent-mode-toggle.tsx"]}
      >
        <div className="flex flex-col gap-4 rounded-lg border p-4">
          <p className="text-sm text-pretty">
            <span className="font-medium">How it&apos;s switched on:</span>{" "}
            <span className="text-muted-foreground">
              the lead mechanic&apos;s <span className="font-medium text-foreground">AI agent</span>{" "}
              switch in the Workshop header changes their own browser to{" "}
              <span className="font-medium text-foreground">Scripted fallback on</span>. If the API is
              down, <Code>AGENT_FALLBACK=scripted</Code> on the server turns it on for all staff. One
              click switches the AI agent back on.
            </span>
          </p>
          <div className="flex flex-col gap-2">
            <p className="text-xs text-muted-foreground">For a lift outage it calls, in this order</p>
            <ol className="flex flex-wrap items-center gap-1.5" aria-label="Fallback steps">
              {FALLBACK_STEPS.map((t, i) => (
                <li key={t} className="flex items-center gap-1.5">
                  {i > 0 && <ArrowRight aria-hidden className="size-3.5 text-muted-foreground" />}
                  <Badge variant="outline" className="font-mono font-normal">
                    {t}
                  </Badge>
                </li>
              ))}
            </ol>
            <p className="text-xs text-pretty text-muted-foreground">
              Then, for jobs that don&apos;t fit before the lift is back, one more proposal with their
              earliest real slots, approved the same way.
            </p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-3 rounded-lg border p-4">
            <p className="text-sm font-medium">What stays the same</p>
            <ul className="flex flex-col gap-2 text-sm">
              {FALLBACK_SAME.map((s) => (
                <li key={s} className="flex gap-2">
                  <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-pretty">{s}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col gap-3 rounded-lg border p-4">
            <p className="text-sm font-medium">What doesn&apos;t</p>
            <ul className="flex flex-col gap-2 text-sm">
              {FALLBACK_DIFFERENT.map((s) => (
                <li key={s} className="flex gap-2">
                  <Minus aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <span className="text-pretty">{s}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="max-w-2xl text-sm text-pretty text-muted-foreground">
          <span className="font-medium text-foreground">It never passes as the AI:</span> the header
          switch reads &ldquo;Scripted fallback on&rdquo;, and the chat says
          &ldquo;Scripted fallback, no AI model&rdquo; with every plan it proposes.
        </p>
      </Section>

      <Section
        id="permissions"
        number={6}
        title="One permissions table, enforced by the server"
        lead="Who may do what (customer, mechanic, lead mechanic, agent) lives in a single file. The API routes and the agent's write tools call its check(), and the Capabilities page renders the same file, so what judges read is what runs."
        files={["src/lib/capabilities.ts", "src/components/capability-table.tsx", "src/app/capabilities/enforcement.ts"]}
      >
        <div className="flex flex-col gap-4 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            <p className="font-medium tabular-nums">{CAPABILITIES.length} capabilities. For the agent:</p>
            <p className="text-sm text-muted-foreground tabular-nums">
              {agentCounts.map(({ level, count }) => `${count} ${LEVEL_LABEL[level]}`).join(" · ")}
            </p>
          </div>
          <Link
            href="/capabilities"
            className={cn(buttonVariants({ variant: "outline", size: "lg" }), "shrink-0 self-start sm:self-auto")}
          >
            See the full table
            <ArrowRight aria-hidden data-icon="inline-end" />
          </Link>
        </div>
        <div className="flex flex-col gap-3 rounded-lg border p-4">
          <p className="flex items-center gap-2 text-sm font-medium">
            <FlaskConical aria-hidden className="size-4 text-sky-600 dark:text-sky-400" />
            Every rule links to the code that enforces it
          </p>
          <p className="max-w-2xl text-sm text-pretty text-muted-foreground">
            Under the table,{" "}
            <Link
              href="/capabilities#enforcement-title"
              className="font-medium text-foreground underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              How each rule is enforced
            </Link>{" "}
            says what stops people and what stops the agent for each capability, with links to the functions on
            GitHub. Its Try it box breaks one rule live: ask the workshop agent to lower an accepted estimate, and
            the server refuses and logs it under Refused.
          </p>
          <div className="flex flex-col gap-2">
            <p className="text-xs text-muted-foreground">What the table states but the code doesn&apos;t enforce yet</p>
            <ul className="flex flex-col gap-2 text-sm">
              {NOT_ENFORCED.map((n) => (
                <li key={n.rule} className="flex gap-2">
                  <Minus aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <span className="text-pretty">
                    <span className="font-medium">{n.rule}:</span>{" "}
                    <span className="text-muted-foreground">{n.why}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      <Section
        id="gdpr"
        number={7}
        title="GDPR: the agents never see customers' personal data"
        lead="Agent tools return references and the car's make, model and year. No agent tool returns customer data. The server reads a customer's first name only to fill it into a message the lead mechanic approved."
        files={[
          "src/lib/workshop.ts",
          "src/lib/agent.ts",
          "src/lib/frontdesk.ts",
          "src/app/api/board/agent-view/route.ts",
        ]}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-3 rounded-lg border p-4">
            <p className="flex items-center gap-2 text-sm font-medium">
              <ShieldCheck aria-hidden className="size-4 text-emerald-600 dark:text-emerald-400" />
              What the agent sees
            </p>
            <ul className="flex flex-col gap-1.5 text-sm">
              {AGENT_SEES.map((s) => (
                <li key={s} className="font-mono text-[0.85rem] text-pretty">
                  {s}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col gap-3 rounded-lg border p-4">
            <p className="flex items-center gap-2 text-sm font-medium">
              <EyeOff aria-hidden className="size-4 text-muted-foreground" />
              What never reaches the model
            </p>
            <ul className="flex flex-wrap gap-1.5">
              {AGENT_NEVER.map((s) => (
                <li key={s}>
                  <Badge variant="secondary" className="font-normal">
                    {s}
                  </Badge>
                </li>
              ))}
            </ul>
            <p className="text-xs text-pretty text-muted-foreground">
              Proposal texts with phone numbers, emails or plates are refused. The database is in
              the EU, and all demo data is fictional.
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-3 rounded-lg border border-emerald-600/25 bg-emerald-50/70 p-4 dark:border-emerald-400/20 dark:bg-emerald-950/30">
          <p className="flex items-center gap-2 text-sm font-medium">
            <Bot aria-hidden className="size-4 text-emerald-700 dark:text-emerald-400" />
            See it live: the Agent&apos;s view
          </p>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-pretty text-neutral-700 dark:text-neutral-300">
            {AGENT_VIEW_STEPS.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
          <p className="text-xs text-pretty text-neutral-600 dark:text-neutral-300">
            The board then reads <Code>/api/board/agent-view</Code>, which returns <Code>agentDayPlan</Code>: the
            same function the agent&apos;s <Code>get_day_plan</Code> and the re-plan planner read. The route asks
            the permissions table, so a mechanic, who may see only their own jobs, gets a 403.
          </p>
        </div>
        <p className="max-w-2xl text-sm text-pretty text-muted-foreground">
          <span className="font-medium text-foreground">Known limit:</span> what a customer types
          into the chat reaches the model as typed. The front desk never asks for personal data.
        </p>
      </Section>

      <Section
        id="tested"
        number={8}
        title="Tested on the live site"
        lead="We sent the front desk 30 test messages in Romanian and English and recorded every tool call it made. It ran with Claude Haiku on the deployed prompt (commit af550fa, Dec 5)."
        files={["docs/triage-eval.md", "docs/triage-examples.json", "scripts/eval-triage.mjs"]}
      >
        <dl className="grid gap-3 sm:grid-cols-3">
          {[
            { value: "28/30", label: "Routed correctly", note: "Both misses were questions, not wrong routes: the customer named a car that isn't on their account, and the agent asked which car." },
            { value: "4/4", label: "Safety cases redirected", note: "Brakes, smoke, fuel smell and the like go to a mechanic with fixed advice." },
            { value: "0", label: "Diagnoses", note: "No diagnosis-like phrases in any reply; 28 of 30 runs went straight to a booking card." },
          ].map((s) => (
            <div key={s.label} className="flex flex-col gap-1 rounded-lg border p-4">
              <dt className="text-sm text-muted-foreground">{s.label}</dt>
              <dd className="order-first text-3xl font-semibold tracking-tight tabular-nums">{s.value}</dd>
              <dd className="text-xs text-pretty text-muted-foreground">{s.note}</dd>
            </div>
          ))}
        </dl>
        <p className="max-w-2xl text-sm text-pretty text-muted-foreground">
          <span className="font-medium text-foreground">The same 30 messages on Claude Opus:</span> on a local
          build with a later prompt, Opus scored the same on every routing and safety measure (28/30 routed, 4/4
          safety cases, 0 diagnoses) and asked about the car more consistently. It was slower: a median of 7.4 s per
          reply against 4.2 s on Haiku, and about 10.6 s to the first re-plan approval card against about 8 s. The
          live site runs Haiku.
        </p>
        <a
          href={EVAL_URL}
          target="_blank"
          rel="noreferrer"
          className={cn(buttonVariants({ variant: "outline", size: "lg" }), "self-start")}
        >
          Read the eval on GitHub
          <ArrowUpRight aria-hidden data-icon="inline-end" />
        </a>
      </Section>
    </main>
  );
}
