import { Bot, HardHat, ServerCog, UserRound, UserStar, type LucideIcon } from "lucide-react";

export type Actor = "agent" | "lead" | "mechanic" | "customer" | "system";

/** One row of GET /api/activity. References only, never personal data. */
export interface ActivityEntry {
  id: number;
  at: string;
  actor: Actor | (string & {});
  action: string;
  target?: string | null;
  allowed: boolean;
  detail?: string | null;
}

export interface ActorMeta {
  label: string;
  icon: LucideIcon;
  /** Classes for the round icon chip. The agent is tinted; people stay neutral. */
  chip: string;
}

const ACTORS: Record<Actor, ActorMeta> = {
  agent: {
    label: "Agent",
    icon: Bot,
    chip: "bg-violet-100 text-violet-700 ring-1 ring-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/30",
  },
  lead: { label: "Lead mechanic", icon: UserStar, chip: "bg-muted text-foreground" },
  mechanic: { label: "Mechanic", icon: HardHat, chip: "bg-muted text-foreground" },
  customer: { label: "Customer", icon: UserRound, chip: "bg-muted text-foreground" },
  system: { label: "System", icon: ServerCog, chip: "bg-muted text-muted-foreground" },
};

export function actorMeta(actor: string): ActorMeta {
  return (
    ACTORS[actor as Actor] ?? {
      label: humanize(actor) || "Someone",
      icon: UserRound,
      chip: "bg-muted text-foreground",
    }
  );
}

/** A sentence after the actor's name: "moved" + J-107 + "". */
export interface Sentence {
  verb: string;
  ref?: string;
  tail?: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Proposal ids are UUIDs: show the first block, keep the rest for the tooltip. */
export const shortRef = (ref: string) => (UUID.test(ref) ? ref.slice(0, 8) : ref);

const humanize = (s: string) => s.replace(/[_-]+/g, " ").trim().toLowerCase();

// [allowed, refused]
const SENTENCES: Record<string, [Sentence, Sentence]> = {
  seed: [{ verb: "loaded the demo workshop" }, { verb: "couldn't load the demo workshop" }],
  propose_replan: [{ verb: "proposed re‑plan" }, { verb: "tried to propose a re‑plan" }],
  approved_proposal: [{ verb: "approved re‑plan" }, { verb: "tried to approve re‑plan" }],
  rejected_proposal: [{ verb: "rejected re‑plan" }, { verb: "tried to reject re‑plan" }],
  decide_proposal: [{ verb: "decided on re‑plan" }, { verb: "tried to decide on re‑plan" }],
  apply_proposal: [{ verb: "applied re‑plan" }, { verb: "tried to apply re‑plan" }],
  undo_proposal: [{ verb: "undid re‑plan", tail: "and put the board back" }, { verb: "tried to undo re‑plan" }],
  reschedule_job: [{ verb: "moved" }, { verb: "tried to move" }],
  change_estimate: [{ verb: "changed the estimate on" }, { verb: "tried to change the estimate on" }],
  redirect_to_mechanic: [
    { verb: "referred", tail: "to a mechanic" },
    { verb: "tried to refer", tail: "to a mechanic" },
  ],
  book_job: [{ verb: "booked" }, { verb: "tried to book" }],
  move_booking: [{ verb: "moved booking" }, { verb: "tried to move booking" }],
  migration_check: [{ verb: "checked the database setup" }, { verb: "tried to check the database setup" }],
  register: [{ verb: "signed up as" }, { verb: "tried to sign up as" }],
  report_outage: [{ verb: "reported an outage on" }, { verb: "tried to report an outage on" }],
  update_job_status: [{ verb: "updated the status of" }, { verb: "tried to update the status of" }],
  demo_reset: [{ verb: "reset the demo workshop" }, { verb: "tried to reset the demo workshop" }],
};

/** Status steps that go backwards ("in_progress -> scheduled"): a mechanic undoing a Start or a Done. */
const STEP_BACK: Record<string, string> = {
  "in_progress -> scheduled": "not started yet",
  "done -> in_progress": "not done yet",
};

export function describe(entry: ActivityEntry): Sentence {
  const known = SENTENCES[entry.action];
  const ref = entry.target ?? undefined;
  const detail = entry.detail?.trim() ?? "";
  // A job the undo of a re-plan put back where it was: the server marks its row " (undo)".
  if (entry.action === "reschedule_job" && entry.allowed && detail.endsWith("(undo)")) {
    return { verb: "moved back", ref, tail: "to its time before the re‑plan" };
  }
  if (entry.action === "update_job_status" && entry.allowed && STEP_BACK[detail]) {
    return { verb: "stepped back", ref, tail: `to “${STEP_BACK[detail]}”` };
  }
  if (known) return { ...known[entry.allowed ? 0 : 1], ref };
  // Unknown actions still read as text: "ran “send message” on J-107".
  const name = `“${humanize(entry.action) || "an action"}”`;
  return { verb: `${entry.allowed ? "ran" : "tried"} ${name}${ref ? " on" : ""}`, ref };
}

/** "just now", "2 min ago", "3 h ago", "yesterday", "4 Dec". */
export function relativeTime(iso: string, now: number): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  if (h < 48) return "yesterday";
  return new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export const exactTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

/** The server's reason for a refusal, without a leading "Refused:" (the row already says so). */
export const refusalReason = (detail?: string | null) => detail?.replace(/^\s*refused\s*:\s*/i, "").trim() || null;
