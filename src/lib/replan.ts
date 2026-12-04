import "server-only";
import {
  agentDayPlan,
  toHHMM,
  toMin,
  today,
  validatePlan,
  type AgentJob,
  type DayPlan,
  type Lift,
  type Mechanic,
  type Outage,
} from "./workshop";

// The planner does the search, the agent does the judgment: it reviews this
// suggestion, writes the customer messages, asks the lead mechanic, and offers
// options for the jobs that don't fit. Every suggestion passes the same
// server checks as a plan the agent writes itself (validatePlan).

const OPEN = 8 * 60;
const CLOSE = 18 * 60;
const STEP = 15;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export interface Placement {
  jobId: string;
  day: string;
  start: string;
  liftId: string;
  mechanicId: string;
}

export interface SuggestedChange extends Placement {
  from: string; // "Sat 14:30 on L2 with M1"
  to: string;
  messageDraft?: string;
}

export interface UnplacedJob {
  jobId: string;
  customerRef: string;
  vehicle: string;
  work: string;
  why: string;
  options: Array<Placement & { label: string }>;
}

export interface ReplanSuggestion {
  summary: string; // for the lead mechanic, written by the server so it can't drift from the plan
  outage: { liftId: string; untilDay: string; reason: string };
  affectedJobs: string[];
  changes: SuggestedChange[];
  unplaced: UnplacedJob[];
  checkedByServer: boolean;
  problems: string[];
}

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const weekday = (day: string) => WEEKDAYS[new Date(`${day}T12:00:00Z`).getUTCDay()];
const isSunday = (day: string) => weekday(day) === "Sun";

function liftFits(lift: Lift, needs: string) {
  if (lift.kind === "alignment") return needs === "alignment";
  return needs === "any" || needs === lift.kind;
}

const isOut = (outages: Outage[], liftId: string, day: string) =>
  outages.some((o) => o.liftId === liftId && o.fromDay <= day && day <= o.untilDay);

type Busy = Map<string, Array<[number, number]>>; // "L1" / "M1" -> [start, end) in minutes

function busyFrom(jobs: AgentJob[]): Busy {
  const busy: Busy = new Map();
  for (const j of jobs) {
    if (!j.start || !j.end) continue;
    const span: [number, number] = [toMin(j.start), toMin(j.end)];
    for (const key of [j.liftId, j.mechanicId]) {
      if (!key) continue;
      if (!busy.has(key)) busy.set(key, []);
      busy.get(key)!.push(span);
    }
  }
  return busy;
}

const free = (busy: Busy, key: string, s: number, e: number) =>
  !(busy.get(key) ?? []).some(([bs, be]) => s < be && bs < e);

function reserve(busy: Busy, p: { liftId: string; mechanicId: string }, s: number, e: number) {
  for (const key of [p.liftId, p.mechanicId]) {
    if (!busy.has(key)) busy.set(key, []);
    busy.get(key)!.push([s, e]);
  }
}

interface Candidate {
  liftId: string;
  mechanicId: string;
  start: number;
  cost: number;
}

/** The cheapest valid spot for a job on one day: same mechanic first, then the nearest time (later preferred). */
function bestSpot(
  job: AgentJob,
  lifts: Lift[],
  mechanics: Mechanic[],
  outages: Outage[],
  day: string,
  busy: Busy,
  opts: { sameMechanicOnly?: boolean } = {},
): Candidate | null {
  const orig = job.start ? toMin(job.start) : OPEN;
  let best: Candidate | null = null;
  for (const lift of lifts) {
    if (!liftFits(lift, job.needsLiftKind) || isOut(outages, lift.id, day)) continue;
    for (const mech of mechanics) {
      if (!mech.skills.includes(job.skill)) continue;
      const other = mech.id !== job.mechanicId;
      if (other && opts.sameMechanicOnly) continue;
      const from = Math.max(OPEN, toMin(mech.shiftStart));
      const to = Math.min(CLOSE, toMin(mech.shiftEnd));
      for (let s = from; s + job.durationMin <= to; s += STEP) {
        const e = s + job.durationMin;
        if (!free(busy, lift.id, s, e) || !free(busy, mech.id, s, e)) continue;
        // Customers can rarely come earlier, so an earlier start costs double.
        // A different mechanic costs like a 90-minute shift: the customer never notices it.
        const shift = s >= orig ? s - orig : 2 * (orig - s);
        const cost = (other ? 90 : 0) + shift;
        if (!best || cost < best.cost) best = { liftId: lift.id, mechanicId: mech.id, start: s, cost };
      }
    }
  }
  return best;
}

function* permutations<T>(items: T[]): Generator<T[]> {
  if (items.length <= 1) {
    yield items;
    return;
  }
  for (let i = 0; i < items.length; i++) {
    const rest = [...items.slice(0, i), ...items.slice(i + 1)];
    for (const p of permutations(rest)) yield [items[i], ...p];
  }
}

/** Places one day's affected jobs; tries every order for small sets and keeps the best plan. */
function planDay(plan: DayPlan<AgentJob>, affected: AgentJob[], outages: Outage[]) {
  // Jobs on an out-of-service lift (the affected ones included) block nobody.
  const staying = plan.jobs.filter((j) => !(j.liftId && isOut(outages, j.liftId, plan.day)));
  const orders =
    affected.length <= 6
      ? permutations(affected)
      : [
          [...affected].sort((a, b) => (a.start ?? "").localeCompare(b.start ?? "")),
          [...affected].sort((a, b) => b.durationMin - a.durationMin),
        ];
  let best: { placed: Array<{ job: AgentJob; spot: Candidate }>; left: AgentJob[]; cost: number } | null = null;
  for (const order of orders) {
    const busy = busyFrom(staying);
    const placed: Array<{ job: AgentJob; spot: Candidate }> = [];
    const left: AgentJob[] = [];
    let cost = 0;
    for (const job of order) {
      const spot = bestSpot(job, plan.lifts, plan.mechanics, outages, plan.day, busy);
      if (!spot) {
        left.push(job);
        continue;
      }
      reserve(busy, spot, spot.start, spot.start + job.durationMin);
      placed.push({ job, spot });
      cost += spot.cost;
    }
    // Most jobs placed wins, then the fewest mechanic changes and the smallest time shifts.
    const score = left.length * 1_000_000 + cost;
    if (!best || score < best.cost) best = { placed, left, cost: score };
  }
  return best ?? { placed: [], left: affected, cost: 0 };
}

let mechanicNames = new Map<string, string>();
const who = (mechanicId: string | null) => (mechanicId ? `${mechanicId} ${mechanicNames.get(mechanicId) ?? ""}`.trim() : "-");
const describe = (day: string, start: string | null, liftId: string | null, mechanicId: string | null) =>
  `${weekday(day)} ${start ?? "--:--"} on ${liftId ?? "-"} with ${who(mechanicId)}`;

/**
 * A complete, server-checked re-plan for a lift outage: every affected job that
 * fits gets a new spot (same day where possible), and the rest come back with
 * concrete options on the next working days.
 */
export async function suggestReplan(input: {
  liftId: string;
  untilDay: string;
  reason: string;
}): Promise<ReplanSuggestion | { error: string }> {
  const from = today();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.untilDay)) return { error: "untilDay must be YYYY-MM-DD." };
  if (input.untilDay < from) return { error: `untilDay ${input.untilDay} is before today (${from}).` };

  const outage = { liftId: input.liftId, untilDay: input.untilDay, reason: input.reason };
  const first = await agentDayPlan(from);
  mechanicNames = new Map(first.mechanics.map((m) => [m.id, m.name]));
  if (!first.lifts.some((l) => l.id === input.liftId)) return { error: `No lift ${input.liftId}.` };
  const outages: Outage[] = [...first.outages, { liftId: input.liftId, fromDay: from, untilDay: input.untilDay, reason: input.reason }];

  // Every working day the lift is out, at most two weeks.
  const days: string[] = [];
  // Today always counts, even on a Sunday (the demo runs on one).
  for (let d = from; d <= input.untilDay && days.length < 14; d = addDays(d, 1)) if (d === from || !isSunday(d)) days.push(d);
  const plans = new Map<string, DayPlan<AgentJob>>([[from, first]]);
  await Promise.all(days.filter((d) => d !== from).map(async (d) => plans.set(d, await agentDayPlan(d))));

  // Who is busy when, per day, once the plan is applied. Jobs still sitting on
  // an out-of-service lift don't count: they can't happen there anyway.
  const busyByDay = new Map<string, Busy>();
  const dayBusy = async (day: string) => {
    if (!busyByDay.has(day)) {
      if (!plans.has(day)) plans.set(day, await agentDayPlan(day));
      busyByDay.set(day, busyFrom(plans.get(day)!.jobs.filter((j) => !(j.liftId && isOut(outages, j.liftId, day)))));
    }
    return busyByDay.get(day)!;
  };

  const changes: SuggestedChange[] = [];
  let otherMechanic = 0;
  const left: AgentJob[] = [];
  const affectedJobs: string[] = [];
  for (const day of days) {
    const plan = plans.get(day)!;
    const affected = plan.jobs.filter((j) => j.liftId === input.liftId && j.status !== "done" && j.start);
    if (!affected.length) continue;
    affectedJobs.push(...affected.map((j) => j.id));
    const result = planDay(plan, affected, outages);
    left.push(...result.left);
    const busy = await dayBusy(day);
    for (const { job, spot } of result.placed) {
      const start = toHHMM(spot.start);
      reserve(busy, spot, spot.start, spot.start + job.durationMin);
      if (spot.mechanicId !== job.mechanicId) otherMechanic++;
      changes.push({
        jobId: job.id,
        day,
        start,
        liftId: spot.liftId,
        mechanicId: spot.mechanicId,
        from: describe(day, job.start, job.liftId, job.mechanicId),
        to: describe(day, start, spot.liftId, spot.mechanicId),
        messageDraft:
          start !== job.start
            ? `Hello {{customer_name}}, one of our lifts is out of service, so your ${job.vehicle} (${job.work}) now starts at ${start} instead of ${job.start} ${day === from ? "today" : `on ${weekday(day)}`}. If that time doesn't suit you, ask for another one on your My car page.`
            : undefined,
      });
    }
  }

  // Options for the jobs that don't fit: the first free spots on the next working days.
  const unplaced: UnplacedJob[] = [];
  for (const job of left) {
    const options: UnplacedJob["options"] = [];
    let day = job.day;
    for (let i = 0; i < 8 && options.length < 3; i++) {
      day = addDays(day, 1);
      if (isSunday(day)) continue;
      const busy = await dayBusy(day);
      const plan = plans.get(day)!;
      const spot =
        bestSpot(job, plan.lifts, plan.mechanics, outages, day, busy, { sameMechanicOnly: true }) ??
        bestSpot(job, plan.lifts, plan.mechanics, outages, day, busy);
      if (!spot) continue;
      const start = toHHMM(spot.start);
      options.push({
        jobId: job.id,
        day,
        start,
        liftId: spot.liftId,
        mechanicId: spot.mechanicId,
        label: `${weekday(day)} ${day.slice(8)}.${day.slice(5, 7)} at ${start} on ${spot.liftId} with ${who(spot.mechanicId)}`,
      });
    }
    // Keep a second unplaced job from being offered the same first option.
    if (options[0]) reserve(await dayBusy(options[0].day), options[0], toMin(options[0].start), toMin(options[0].start) + job.durationMin);
    unplaced.push({
      jobId: job.id,
      customerRef: job.customerRef,
      vehicle: job.vehicle,
      work: job.work,
      why: `No ${job.needsLiftKind === "any" ? "suitable" : job.needsLiftKind} lift with a free ${job.skill} mechanic for ${job.durationMin} min on ${weekday(job.day)} while ${input.liftId} is out.`,
      options,
    });
  }

  const problems = changes.length ? await validatePlan(changes, outage) : [];
  const until = `${weekday(input.untilDay)} ${input.untilDay.slice(8)}.${input.untilDay.slice(5, 7)}`;
  const notified = changes.filter((c) => c.messageDraft).length;
  const parts = [`${input.liftId} is out until ${until}.`];
  if (!affectedJobs.length) parts.push(`No jobs are booked on ${input.liftId} in that time.`);
  if (changes.length)
    parts.push(
      `${changes.length} of ${affectedJobs.length} jobs move to other lifts${otherMechanic ? ` (${otherMechanic} to another mechanic)` : ", same mechanics"}; ${notified} customer${notified === 1 ? " gets" : "s get"} a new start time.`,
    );
  if (unplaced.length)
    parts.push(`${unplaced.map((u) => `${u.jobId} (${u.vehicle})`).join(" and ")} ${unplaced.length === 1 ? "doesn't" : "don't"} fit; options follow after approval.`);
  return { summary: parts.join(" "), outage, affectedJobs, changes, unplaced, checkedByServer: problems.length === 0, problems };
}
