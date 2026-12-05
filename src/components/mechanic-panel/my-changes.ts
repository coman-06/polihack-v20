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
  /** Gone from my list: to another day, another mechanic, or (no log entry) just off today. */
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
  const mechanic = (id: string | null) => plan.mechanics.find((m) => m.id === id)?.name ?? "another mechanic";
  const slot = (start: string | null, liftId: string | null) => (start && liftId ? `${start} ${liftShort(plan, liftId)}` : "not on a lift");
  const lines: MyChangeLine[] = [];

  for (const { job, from } of report.moved) {
    lines.push({ kind: "moved", job, was: slot(from.start, from.liftId), now: slot(job.start, job.liftId) });
  }
  for (const job of report.added) if (!log || log.has(job.id)) lines.push({ kind: "yours", job });
  for (const job of report.leftToday) {
    const to = log?.get(job.id) ?? null;
    // An entry that still puts the job on my list today is an older move, not where it went now.
    lines.push({ kind: "gone", job, to: to && (to.day !== plan.day || to.mechanicId !== me) ? to : null });
  }
  const broken = new Set(report.newOutages.map((o) => o.liftId));
  for (const job of needsNewTime(plan)) if (broken.has(job.liftId!)) lines.push({ kind: "stuck", job });
  if (!lines.length) return null;

  const liftName = (id: string) => plan.lifts.find((l) => l.id === id)?.name ?? id;
  const why = report.newOutages.map((o) => `${liftName(o.liftId)} out until ${shortDay(o.untilDay)}`);

  const said = lines.map((l) => {
    const name = `${l.job.id} ${car(l.job)}`;
    if (l.kind === "moved") return `${name} moved from ${l.was} to ${l.now}.`;
    if (l.kind === "yours") return `${name} is now yours, ${slot(l.job.start, l.job.liftId)}.`;
    if (l.kind === "stuck") return `${name} needs a new time.`;
    return `${name} ${goneText(l.to, plan, me, mechanic)}.`;
  });
  const summary = ["Your plan changed:", ...said, ...why.map((w) => `${w}.`)].join(" ");

  return {
    at: report.at,
    lines,
    why,
    movedIds: new Set(lines.filter((l) => l.kind === "moved" || l.kind === "yours").map((l) => l.job.id)),
    summary,
  };
}

/** "moved to Mon 7 Dec 10:30 (L1, Radu C.)", "now with Radu C.", or "is off your list today". */
export function goneText(to: Destination | null, plan: ViewPlan, me: string, mechanic: (id: string | null) => string) {
  if (!to) return "is off your list today";
  const lift = liftShort(plan, to.liftId);
  if (to.day === plan.day) return `now with ${mechanic(to.mechanicId)} (${to.start} ${lift})`;
  const who = to.mechanicId === me ? "" : `, ${mechanic(to.mechanicId)}`;
  return `moved to ${shortDay(to.day)} ${to.start} (${lift}${who})`;
}
