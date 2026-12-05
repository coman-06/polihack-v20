import { Ban, Check, CircleUserRound, Hand, Minus, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  CAPABILITIES,
  ROLES,
  type AgentLevel,
  type RoleAccess,
} from "@/lib/capabilities";

type Level = { label: string; icon: LucideIcon; className: string };

export const ROLE_ACCESS: Record<RoleAccess, Level> = {
  yes: {
    label: "Yes",
    icon: Check,
    className:
      "bg-emerald-500/10 text-emerald-800 border-emerald-600/25 dark:bg-emerald-400/10 dark:text-emerald-300 dark:border-emerald-400/20",
  },
  own: {
    label: "Own only",
    icon: CircleUserRound,
    className:
      "bg-sky-500/10 text-sky-800 border-sky-600/25 dark:bg-sky-400/10 dark:text-sky-300 dark:border-sky-400/20",
  },
  no: {
    label: "No",
    icon: Minus,
    className: "bg-transparent text-muted-foreground border-border",
  },
};

export const AGENT_LEVEL: Record<AgentLevel, Level> = {
  allowed: {
    label: "Allowed",
    icon: Check,
    className:
      "bg-emerald-500/10 text-emerald-800 border-emerald-600/25 dark:bg-emerald-400/10 dark:text-emerald-300 dark:border-emerald-400/20",
  },
  needs_approval: {
    label: "Needs approval",
    icon: Hand,
    className:
      "bg-amber-500/10 text-amber-900 border-amber-600/30 dark:bg-amber-400/10 dark:text-amber-300 dark:border-amber-400/20",
  },
  never: {
    label: "Never",
    icon: Ban,
    className:
      // red-800, not the destructive token: the token is 4.0:1 on this tint, below WCAG AA,
      // and red-700 fades under a washed-out projector.
      "bg-destructive/10 text-red-800 border-destructive/25 dark:bg-destructive/15 dark:text-red-300",
  },
};

export function LevelBadge({ level }: { level: Level }) {
  const Icon = level.icon;
  return (
    // 13px and 24px high, not the badge default 12px/20px: read from the back of a room.
    <Badge variant="outline" className={cn("h-6 px-2.5 text-[0.8125rem] [&>svg]:size-3.5!", level.className)}>
      <Icon aria-hidden data-icon="inline-start" />
      {level.label}
    </Badge>
  );
}

/** Renders `CAPABILITIES` × `ROLES` + the agent, straight from `capabilities.ts`. */
export function CapabilityTable() {
  return (
    // Our own scroll region instead of <Table>'s wrapper: on a phone the table scrolls
    // sideways, so the region takes keyboard focus (WCAG 2.1.1) and has a name.
    <div
      role="region"
      aria-label="Capabilities table"
      tabIndex={0}
      className="relative w-full overflow-x-auto outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
    >
      <table data-slot="table" className="w-full min-w-[44rem] caption-bottom text-sm">
        <TableCaption className="sr-only">
          What each role and the agent may do, one row per capability
        </TableCaption>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead scope="col" className="sticky left-0 z-10 w-[18rem] bg-card pl-4">
              Capability
            </TableHead>
            {ROLES.map((role) => (
              <TableHead scope="col" key={role.id}>{role.label}</TableHead>
            ))}
            <TableHead scope="col" className="border-l pl-4">Agent</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {CAPABILITIES.map((cap) => (
            <TableRow key={cap.id} className="group">
              <TableHead
                scope="row"
                className="sticky left-0 z-10 h-auto bg-card py-2 pl-4 whitespace-normal transition-colors group-hover:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))] max-sm:w-[11rem] max-sm:min-w-[11rem]"
              >
                {cap.label}
              </TableHead>
              {ROLES.map((role) => (
                <TableCell key={role.id}>
                  <LevelBadge level={ROLE_ACCESS[cap.access[role.id]]} />
                </TableCell>
              ))}
              <TableCell className="border-l pl-4 whitespace-normal">
                <div className="flex min-w-[12rem] flex-col items-start gap-1 py-0.5">
                  <LevelBadge level={AGENT_LEVEL[cap.agent]} />
                  {cap.agentNote && (
                    <span className="text-[0.8125rem] text-pretty text-muted-foreground">
                      {cap.agentNote}
                    </span>
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </table>
    </div>
  );
}
