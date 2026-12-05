// What a re-plan changed in one mechanic's own day, for the notice above their jobs.
// The diff itself is the board's changeReport(); this only says it in the mechanic's terms.
import { changeReport, liftShort, needsNewTime, shortDay, type ChangeReport, type ViewJob, type ViewPlan } from "@/components/board/model";

/** Where the activity log says a job went: "2026-12-07 10:30 on L1 with M3 (approved)". */
export interface Destination {
  day: string;
  start: string;
  liftId: string;
  mechanicId: string;
}

export type MyChangeLine =
  /** Still mine, another lift or time today. */
  | { kind: "moved"; job: ViewJob; was: string; now: string }
  /**
   * Gone from my list. `to` only when it's still mine on another day: where another
   * mechanic's job went isn't mine to see (board.view is "own"), so that says no more.
   */
  | { kind: "gone"; job: ViewJob; to: Destination | null }
  /** Came to me from another mechanic. */
  | { kind: "yours"; job: ViewJob }
  /** Still on a lift that just went out of service. */
  | { kind: "stuck"; job: ViewJob };

export interface MyChanges {
  /** When the change landed (ms): a newer change replaces the notice. */
  at: number;
  lines: MyChangeLine[];
  /** "Lift 2 out until Thu 10 Dec", for the outages this change started. */
  why: string[];
  /** Rows that get the "Moved" badge. */
  movedIds: Set<string>;
  /** Rows that get the "New" badge: they came to me from another mechanic. */
  newIds: Set<string>;
  /** One paragraph for screen readers. */
  summary: string;
}

/** "Dacia Sandero 2018" -> "Dacia Sandero", as on the board's strip. */
export const car = (j: ViewJob) => j.vehicle.replace(/\s+\d{4}$/, "");

const RESCHEDULE = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}) on (\S+) with (\S+)/;

/**
 * The newest destination per job from /api/activity (newest first, references only).
 * Null when the log couldn't be read.
 */
export async function fetchDestinations(): Promise<Map<string, Destination> | null> {
  try {
    const r = await fetch("/api/activity", { cache: "no-store" });
    if (!r.ok) return null;
    const rows = await r.json();
    if (!Array.isArray(rows)) return null;
    const out = new Map<string, Destination>();
    for (const row of rows) {
      if (row?.action !== "reschedule_job" || !row.allowed || typeof row.target !== "string" || out.has(row.target)) continue;
      const m = RESCHEDULE.exec(String(row.detail ?? ""));
      if (m) out.set(row.target, { day: m[1], start: m[2], liftId: m[3], mechanicId: m[4] });
    }
    return out;
  } catch {
    return null;
  }
}

/**
 * The board's report narrowed to what matters to this mechanic, or null when none of
 * their own jobs changed. Both plans are already only this mechanic's jobs (the server
 * narrows /api/board), so every job in the report is theirs.
 */
export function myReport(prev: ViewPlan, next: ViewPlan): ChangeReport | null {
  const report = changeReport(prev, next);
  if (!report) return null;
  const broken = new Set(report.newOutages.map((o) => o.liftId));
  const stuck = needsNewTime(next).some((j) => broken.has(j.liftId!));
  return report.moved.length || report.added.length || report.leftToday.length || stuck ? report : null;
}

/** True when some job in the report left or joined the list, so we need the log to say where. */
export const needsDestinations = (r: ChangeReport) => r.added.length > 0 || r.leftToday.length > 0;

/**
 * The notice for a report. `log` is the activity log's destinations (null if it couldn't
 * be read). A job that appeared without a re-plan entry is a new booking, not a change:
 * it shows up in the list as usual, without a line here.
 */
export function describe(report: ChangeReport, plan: ViewPlan, me: string, log: Map<string, Destination> | null): MyChanges | null {
  const slot = (start: string | null, liftId: string | null) => (start && liftId ? `${start} ${liftShort(plan, liftId)}` : "not on a lift");
  const lines: MyChangeLine[] = [];

  for (const { job, from } of report.moved) {
    const was = slot(from.start, from.liftId);
    const now = slot(job.start, job.liftId);
    // Same lift and time (only the mechanic or day field differed): nothing moved for me.
    if (was !== now) lines.push({ kind: "moved", job, was, now });
  }
  for (const job of report.added) if (!log || log.has(job.id)) lines.push({ kind: "yours", job });
  for (const job of report.leftToday) {
    const to = log?.get(job.id) ?? null;
    // Only a move that keeps the job mine, on another day, says where. An entry that still puts
    // it on my list today is an older move; one with another mechanic isn't mine to show.
    lines.push({ kind: "gone", job, to: to && to.mechanicId === me && to.day !== plan.day ? to : null });
  }
  const broken = new Set(report.newOutages.map((o) => o.liftId));
  const listed = new Set(lines.map((l) => l.job.id));
  for (const job of needsNewTime(plan)) if (broken.has(job.liftId!) && !listed.has(job.id)) lines.push({ kind: "stuck", job });
  if (!lines.length) return null;

  const liftName = (id: string) => plan.lifts.find((l) => l.id === id)?.name ?? id;
  const why = report.newOutages.map((o) => `${liftName(o.liftId)} out until ${shortDay(o.untilDay)}`);

  const said = lines.map((l) => {
    const name = `${l.job.id} ${car(l.job)}`;
    if (l.kind === "moved") return `${name} moved from ${l.was} to ${l.now}.`;
    if (l.kind === "yours") return `${name} is now yours, ${slot(l.job.start, l.job.liftId)}.`;
    if (l.kind === "stuck") return `${name} needs a new time.`;
    return `${name} ${goneText(l.to, plan)}.`;
  });
  const summary = ["Your plan changed:", ...said, ...why.map((w) => `${w}.`)].join(" ");

  return {
    at: report.at,
    lines,
    why,
    movedIds: new Set(lines.filter((l) => l.kind === "moved").map((l) => l.job.id)),
    newIds: new Set(lines.filter((l) => l.kind === "yours").map((l) => l.job.id)),
    summary,
  };
}

/** "moved to Mon 7 Dec 10:30 (L1)" when it's still mine on another day, else "is no longer on your list". */
export function goneText(to: Destination | null, plan: ViewPlan) {
  if (!to) return "is no longer on your list";
  return `moved to ${shortDay(to.day)} ${to.start} (${liftShort(plan, to.liftId)})`;
}
