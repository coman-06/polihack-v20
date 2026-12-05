// Shapes and helpers for the workshop board. Types only from the server module.
import type { AgentJob, BoardJob, DayPlan, Outage } from "@/lib/workshop";

export type Plan = DayPlan<BoardJob>;
export type { BoardJob };

/**
 * A job as the board draws it: from /api/board (with the customer's name and plate, for
 * staff) or from /api/board/agent-view (exactly what the agent's tools get: no name, no plate).
 */
export type ViewJob = AgentJob & { customerName?: string; plate?: string };
export type ViewPlan = DayPlan<ViewJob>;

export const DAY_START = 8 * 60;
export const DAY_END = 18 * 60;
export const HOURS = Array.from({ length: (DAY_END - DAY_START) / 60 + 1 }, (_, i) => DAY_START / 60 + i);

export const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** Horizontal position on the 08:00-18:00 axis, clamped to the board, in percent. */
export const pct = (min: number) =>
  (Math.min(Math.max(min, DAY_START), DAY_END) - DAY_START) / (DAY_END - DAY_START) * 100;

/** "2026-12-10" -> "Thu 10 Dec". Parsed at noon UTC so no time zone shifts the date. */
export function shortDay(day: string) {
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })
    .format(new Date(`${day}T12:00:00Z`));
}

/** "2026-12-04" -> "Friday 4 December". */
export function longDay(day: string) {
  return new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })
    .format(new Date(`${day}T12:00:00Z`));
}

/** "2026-12-05", 2 -> "2026-12-07". Calendar days, computed at noon UTC like shortDay. */
export function addDays(day: string, n: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** The workshop's date and minute of the day (Cluj time). */
export function workshopNow() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Bucharest",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return { day: `${get("year")}-${get("month")}-${get("day")}`, min: Number(get("hour")) * 60 + Number(get("minute")) };
}

export function activeOutage(plan: ViewPlan, liftId: string): Outage | undefined {
  return plan.outages.find((o) => o.liftId === liftId && o.fromDay <= plan.day && plan.day <= o.untilDay);
}

export const isPlaced = (j: ViewJob) => Boolean(j.liftId && j.start && j.end);

/** What changed between two polls: moved jobs (lift, time, mechanic or day) and new ones. */
export function diffJobs(prev: ViewPlan, next: ViewPlan): Map<string, "moved" | "new"> {
  const before = new Map(prev.jobs.map((j) => [j.id, j]));
  const changes = new Map<string, "moved" | "new">();
  for (const j of next.jobs) {
    const old = before.get(j.id);
    if (!old) changes.set(j.id, "new");
    else if (old.liftId !== j.liftId || old.start !== j.start || old.mechanicId !== j.mechanicId || old.day !== j.day)
      changes.set(j.id, "moved");
  }
  return changes;
}

export const STATUS_LABEL: Record<string, string> = {
  scheduled: "Scheduled",
  waiting_parts: "Waiting for parts",
  in_progress: "In progress",
  done: "Done",
};

export const statusLabel = (s: string) => STATUS_LABEL[s] ?? s.replaceAll("_", " ");

export const LIFT_KIND: Record<string, string> = {
  "two-post": "Two-post lift",
  "four-post": "Four-post lift",
  alignment: "Wheel alignment",
};

/** A stable accent per mechanic, so the eye can follow one person across lifts. */
const ACCENTS = [
  "bg-sky-500",
  "bg-violet-500",
  "bg-emerald-500",
  "bg-orange-500",
  "bg-pink-500",
  "bg-teal-500",
];
export function mechanicAccent(plan: ViewPlan, mechanicId: string | null) {
  const i = plan.mechanics.findIndex((m) => m.id === mechanicId);
  return i < 0 ? "bg-muted-foreground/40" : ACCENTS[i % ACCENTS.length];
}

export const ron = (n: number) => `${new Intl.NumberFormat("en-GB").format(n)} RON`;

/** A lift's short name for one-line summaries: "Lift 2" -> "L2", other names as they are. */
export function liftShort(plan: ViewPlan, liftId: string | null) {
  if (!liftId) return "no lift";
  const name = plan.lifts.find((l) => l.id === liftId)?.name ?? liftId;
  const m = /^Lift\s+(\w+)$/i.exec(name);
  return m ? `L${m[1]}` : name;
}

/** Jobs drawn on a lift that's out of service on the plan's day: they need a new time. */
export function needsNewTime(plan: ViewPlan): ViewJob[] {
  return plan.jobs.filter((j) => isPlaced(j) && j.status !== "done" && activeOutage(plan, j.liftId!));
}

export interface MovedJob {
  job: ViewJob;
  from: { day: string; start: string | null; liftId: string | null; mechanicId: string | null };
}

/** What a re-plan changed between two polls, for the "What changed" strip. */
export interface ChangeReport {
  /** When the change landed (ms), so a newer report replaces an older one. */
  at: number;
  moved: MovedJob[];
  added: ViewJob[];
  /** Jobs that were on today's plan and no longer are (moved to another day or cancelled). */
  leftToday: ViewJob[];
  /** Outages that started applying to this day with this change. */
  newOutages: Outage[];
}

export function changeReport(prev: ViewPlan, next: ViewPlan): ChangeReport | null {
  const before = new Map(prev.jobs.map((j) => [j.id, j]));
  const after = new Set(next.jobs.map((j) => j.id));
  const moved: MovedJob[] = [];
  const added: ViewJob[] = [];
  for (const j of next.jobs) {
    const old = before.get(j.id);
    if (!old) added.push(j);
    else if (old.liftId !== j.liftId || old.start !== j.start || old.mechanicId !== j.mechanicId || old.day !== j.day)
      moved.push({ job: j, from: { day: old.day, start: old.start, liftId: old.liftId, mechanicId: old.mechanicId } });
  }
  const leftToday = prev.jobs.filter((j) => !after.has(j.id));
  const key = (o: Outage) => `${o.liftId}|${o.fromDay}|${o.untilDay}`;
  const had = new Set(prev.outages.filter((o) => o.fromDay <= next.day && next.day <= o.untilDay).map(key));
  const newOutages = next.outages.filter((o) => o.fromDay <= next.day && next.day <= o.untilDay && !had.has(key(o)));
  if (!moved.length && !added.length && !leftToday.length && !newOutages.length) return null;
  moved.sort((a, b) => (a.job.start ?? "").localeCompare(b.job.start ?? ""));
  return { at: Date.now(), moved, added, leftToday, newOutages };
}
