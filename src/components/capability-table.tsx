import { Ban, Check, CircleUserRound, Hand, Minus, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Table,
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
      "bg-emerald-500/10 text-emerald-700 border-emerald-600/20 dark:bg-emerald-400/10 dark:text-emerald-300 dark:border-emerald-400/20",
  },
  own: {
    label: "Own only",
    icon: CircleUserRound,
    className:
      "bg-sky-500/10 text-sky-700 border-sky-600/20 dark:bg-sky-400/10 dark:text-sky-300 dark:border-sky-400/20",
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
      "bg-emerald-500/10 text-emerald-700 border-emerald-600/20 dark:bg-emerald-400/10 dark:text-emerald-300 dark:border-emerald-400/20",
  },
  needs_approval: {
    label: "Needs approval",
    icon: Hand,
    className:
      "bg-amber-500/10 text-amber-800 border-amber-600/25 dark:bg-amber-400/10 dark:text-amber-300 dark:border-amber-400/20",
  },
  never: {
    label: "Never",
    icon: Ban,
    className:
      "bg-destructive/10 text-destructive border-destructive/20 dark:bg-destructive/15",
  },
};

export function LevelBadge({ level }: { level: Level }) {
  const Icon = level.icon;
  return (
    <Badge variant="outline" className={level.className}>
      <Icon aria-hidden data-icon="inline-start" />
      {level.label}
    </Badge>
  );
}

/** Renders `CAPABILITIES` × `ROLES` + the agent, straight from `capabilities.ts`. */
export function CapabilityTable() {
  return (
    <Table className="min-w-[44rem]">
      <TableCaption className="sr-only">
        What each role and the agent may do, one row per capability
      </TableCaption>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="sticky left-0 z-10 w-[18rem] bg-card pl-4">
            Capability
          </TableHead>
          {ROLES.map((role) => (
            <TableHead key={role.id}>{role.label}</TableHead>
          ))}
          <TableHead className="border-l pl-4">Agent</TableHead>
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
                  <span className="text-xs text-pretty text-muted-foreground">
                    {cap.agentNote}
                  </span>
                )}
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
