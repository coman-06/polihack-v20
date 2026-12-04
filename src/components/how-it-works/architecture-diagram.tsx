import { ArrowDown, ArrowRight, ArrowLeftRight, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "plain" | "agent" | "guard" | "data";

type Node = { title: string; detail: string; tone?: Tone };

const TONE: Record<Tone, string> = {
  plain: "bg-card",
  agent: "border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10",
  guard: "border-emerald-300 bg-emerald-50 dark:border-emerald-500/40 dark:bg-emerald-500/10",
  data: "border-sky-300 bg-sky-50 dark:border-sky-500/40 dark:bg-sky-500/10",
};

function Box({ node, className }: { node: Node; className?: string }) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-1 rounded-lg border px-3 py-2.5",
        TONE[node.tone ?? "plain"],
        className,
      )}
    >
      <p className="text-sm font-medium text-pretty">{node.title}</p>
      <p className="text-xs text-pretty text-neutral-600 dark:text-neutral-300">{node.detail}</p>
    </div>
  );
}

/** An arrow between two boxes: down on narrow screens, right on wide ones. */
function Arrow({ label, both }: { label?: string; both?: boolean }) {
  const Down = both ? ArrowUpDown : ArrowDown;
  const Right = both ? ArrowLeftRight : ArrowRight;
  return (
    <div
      aria-hidden
      className="flex shrink-0 items-center justify-center gap-2 py-1 text-muted-foreground lg:w-20 lg:flex-col lg:gap-1 lg:py-0"
    >
      <Down className="size-4 lg:hidden" />
      <Right className="hidden size-4 lg:block" />
      {label && (
        <span className="font-mono text-[0.68rem] leading-tight lg:text-center">
          {label}
        </span>
      )}
    </div>
  );
}

function Lane({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{title}</p>
      <div className="flex flex-col lg:flex-row lg:items-center">{children}</div>
    </div>
  );
}

/**
 * The architecture in two lanes: how a conversation flows, and the one path every change
 * takes to the database. Boxes and arrows only, so it reads in light and dark and at any width.
 */
export function ArchitectureDiagram() {
  return (
    <figure className="flex flex-col gap-4">
      <div className="flex flex-col gap-8 rounded-xl border bg-muted/30 p-4 sm:p-6">
        <Lane title="A conversation">
          <Box
            className="lg:flex-1"
            node={{ title: "Customer or staff", detail: "In the browser, signed in with a session cookie" }}
          />
          <Arrow />
          <Box
            className="lg:flex-1"
            node={{ title: "Website", detail: "Next.js pages with CopilotKit's chat and tool cards" }}
          />
          <Arrow label="AG-UI events" both />
          <Box
            className="lg:flex-[1.3]"
            node={{
              tone: "agent",
              title: "Agents on Vercel",
              detail: "CopilotKit runtime at /api/copilotkit: the front desk or the workshop agent, picked from the session",
            }}
          />
          <Arrow label="tool calls" both />
          <Box
            className="lg:flex-1"
            node={{ tone: "agent", title: "Claude", detail: "Anthropic API, through the shared AI module" }}
          />
        </Lane>

        <Lane title="Every change">
          <div className="flex flex-col gap-2 lg:flex-1">
            <Box node={{ title: "An agent's tool call", detail: "Propose a re-plan, apply an approved one" }} />
            <Box node={{ title: "A person's click", detail: "Approve, Confirm a booking or a new time" }} />
          </div>
          <Arrow />
          <Box
            className="lg:flex-1"
            node={{
              tone: "guard",
              title: "Permission check",
              detail: "check() against the one table in capabilities.ts",
            }}
          />
          <Arrow />
          <Box
            className="lg:flex-1"
            node={{
              tone: "guard",
              title: "Server checks",
              detail: "Skills, shifts, lift kinds, outages, double bookings, personal data",
            }}
          />
          <Arrow />
          <Box
            className="lg:flex-1"
            node={{ tone: "data", title: "Database", detail: "Supabase Postgres in the EU (Ireland)" }}
          />
        </Lane>
      </div>
      <figcaption className="text-sm text-pretty text-muted-foreground">
        Only our server talks to Claude and to the database. The browser never holds a model key
        or a database key.
      </figcaption>
    </figure>
  );
}
