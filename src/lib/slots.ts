import "server-only";
import type { CatalogEntry } from "./catalog";
import { agentDayPlan, toHHMM, toMin, today, type AgentJob, type DayPlan } from "./workshop";

// Free slots are computed here from the real board, never invented by the model.

export interface Slot {
  day: string; // YYYY-MM-DD
  start: string; // HH:MM
  end: string;
  liftId: string;
  mechanicId: string;
}

const OPEN = 8 * 60;
const CLOSE = 18 * 60;
const STEP = 30;

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const isSunday = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay() === 0;

/** Minutes since midnight in Cluj right now. */
function nowMinutes(): number {
  const hhmm = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Bucharest",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());
  return toMin(hhmm);
}

function liftFits(kind: string, needs: CatalogEntry["needsLiftKind"]) {
  if (needs === "alignment") return kind === "alignment";
  if (needs === "any") return kind !== "alignment";
  return kind === needs;
}

type SlotNeeds = Pick<CatalogEntry, "skill" | "needsLiftKind" | "durationMin">;

function slotIn(plan: DayPlan<AgentJob>, entry: SlotNeeds, start: number, excludeJobId?: string): Slot | null {
  const end = start + entry.durationMin;
  if (end > CLOSE) return null;
  const busy = (j: AgentJob) => j.id !== excludeJobId && j.start && j.end && start < toMin(j.end) && toMin(j.start) < end;
  const lift = plan.lifts.find(
    (l) =>
      liftFits(l.kind, entry.needsLiftKind) &&
      !plan.outages.some((o) => o.liftId === l.id && o.fromDay <= plan.day && plan.day <= o.untilDay) &&
      !plan.jobs.some((j) => j.liftId === l.id && busy(j)),
  );
  if (!lift) return null;
  const mech = plan.mechanics.find(
    (m) =>
      m.skills.includes(entry.skill) &&
      toMin(m.shiftStart) <= start &&
      end <= toMin(m.shiftEnd) &&
      !plan.jobs.some((j) => j.mechanicId === m.id && busy(j)),
  );
  if (!mech) return null;
  return { day: plan.day, start: toHHMM(start), end: toHHMM(end), liftId: lift.id, mechanicId: mech.id };
}

/** Up to `count` bookable slots over the next working days, at most 2 per day. */
export async function findSlots(entry: SlotNeeds, count = 4, excludeJobId?: string): Promise<Slot[]> {
  const slots: Slot[] = [];
  let day = today();
  for (let i = 0; i < 6 && slots.length < count; i++, day = addDays(day, 1)) {
    if (isSunday(day)) continue;
    const plan = await agentDayPlan(day);
    // Today: nothing earlier than an hour from now, so the customer can get there.
    const earliest = i === 0 ? Math.max(OPEN, Math.ceil((nowMinutes() + 60) / STEP) * STEP) : OPEN;
    let perDay = 0;
    for (let t = earliest; t + entry.durationMin <= CLOSE && perDay < 2 && slots.length < count; t += STEP) {
      const s = slotIn(plan, entry, t, excludeJobId);
      if (s) {
        slots.push(s);
        perDay++;
        t += 90; // spread the offers out over the day
      }
    }
  }
  return slots;
}

/**
 * Can a job go back to an exact placement it had a few minutes ago (an undo)?
 * Checks the lift's outages, the mechanic's shift, and overlaps on the same
 * lift or mechanic. Unlike slotAt, it does not refuse Sundays or past days:
 * the job was already there, and the demo runs on a Sunday.
 */
export async function placementFree(
  day: string,
  start: string,
  durationMin: number,
  liftId: string,
  mechanicId: string,
  excludeJobId: string,
): Promise<boolean> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(start)) return false;
  const plan = await agentDayPlan(day);
  const s = toMin(start);
  const e = s + durationMin;
  const lift = plan.lifts.find((l) => l.id === liftId);
  const mech = plan.mechanics.find((m) => m.id === mechanicId);
  if (!lift || !mech) return false;
  if (plan.outages.some((o) => o.liftId === liftId && o.fromDay <= day && day <= o.untilDay)) return false;
  if (s < toMin(mech.shiftStart) || e > toMin(mech.shiftEnd)) return false;
  return !plan.jobs.some(
    (j) =>
      j.id !== excludeJobId &&
      j.start &&
      j.end &&
      s < toMin(j.end) &&
      toMin(j.start) < e &&
      (j.liftId === liftId || j.mechanicId === mechanicId),
  );
}

/** Re-checks one slot at booking time (the board may have changed since the offer). */
export async function slotAt(entry: SlotNeeds, day: string, start: string, excludeJobId?: string): Promise<Slot | null> {
  if (isSunday(day) || !/^\d{2}:\d{2}$/.test(start)) return null;
  if (day < today()) return null;
  return slotIn(await agentDayPlan(day), entry, toMin(start), excludeJobId);
}
