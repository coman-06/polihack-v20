import "server-only";
import { db } from "./db";
import { check, type Actor, type Role } from "./capabilities";

// ---------------------------------------------------------------------------
// Types. "Agent" types carry references only; "Board" types are for the
// advisor's screen and may carry personal data.
// ---------------------------------------------------------------------------

export interface Lift {
  id: string;
  name: string;
  kind: "two-post" | "four-post" | "alignment";
}

export interface Mechanic {
  id: string;
  name: string;
  skills: string[];
  shiftStart: string; // HH:MM
  shiftEnd: string;
}

export interface Outage {
  /** The lift_outages row id; absent for an outage a plan only assumes. */
  id?: number;
  liftId: string;
  fromDay: string;
  untilDay: string;
  reason: string;
}

/** A job as the agent sees it: no names, phones, emails or plates. */
export interface AgentJob {
  id: string;
  customerRef: string; // C-1042
  vehicle: string; // "Dacia Duster 2019"
  work: string;
  skill: string;
  needsLiftKind: string;
  durationMin: number;
  day: string; // YYYY-MM-DD
  start: string | null; // HH:MM
  end: string | null;
  liftId: string | null;
  mechanicId: string | null;
  partIds: string[];
  estimateRon: number;
  estimateAccepted: boolean;
  status: string;
}

/** A job on the advisor's board, with the personal details only the advisor sees. */
export interface BoardJob extends AgentJob {
  customerName: string;
  plate: string;
}

export interface DayPlan<J> {
  day: string;
  lifts: Lift[];
  mechanics: Mechanic[];
  outages: Outage[];
  jobs: J[];
}

// ---------------------------------------------------------------------------
// Time helpers
// ---------------------------------------------------------------------------

/** Today's date in Cluj (Europe/Bucharest), as YYYY-MM-DD. */
export function today(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Bucharest",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

export const toHHMM = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

const hhmm = (t: string | null) => (t ? t.slice(0, 5) : null);

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

type JobRow = {
  id: string;
  work: string;
  skill: string;
  needs_lift_kind: string;
  duration_min: number;
  day: string;
  start_time: string | null;
  lift_id: string | null;
  mechanic_id: string | null;
  part_ids: string[];
  estimate_ron: number;
  estimate_accepted: boolean;
  status: string;
  vehicle: { make: string; model: string; year: number; customer_id: string; plate?: string; customer?: { name: string } };
};

const AGENT_JOB_COLUMNS =
  "id, work, skill, needs_lift_kind, duration_min, day, start_time, lift_id, mechanic_id, part_ids, estimate_ron, estimate_accepted, status, vehicle:vehicles(make, model, year, customer_id)";

// The only query that reads personal data. It serves the advisor's board, never the agent.
const BOARD_JOB_COLUMNS =
  "id, work, skill, needs_lift_kind, duration_min, day, start_time, lift_id, mechanic_id, part_ids, estimate_ron, estimate_accepted, status, vehicle:vehicles(make, model, year, customer_id, plate, customer:customers(name))";

function toAgentJob(r: JobRow): AgentJob {
  const start = hhmm(r.start_time);
  return {
    id: r.id,
    customerRef: r.vehicle.customer_id,
    vehicle: `${r.vehicle.make} ${r.vehicle.model} ${r.vehicle.year}`,
    work: r.work,
    skill: r.skill,
    needsLiftKind: r.needs_lift_kind,
    durationMin: r.duration_min,
    day: r.day,
    start,
    end: start ? toHHMM(toMin(start) + r.duration_min) : null,
    liftId: r.lift_id,
    mechanicId: r.mechanic_id,
    partIds: r.part_ids,
    estimateRon: Number(r.estimate_ron),
    estimateAccepted: r.estimate_accepted,
    status: r.status,
  };
}

async function readStatic() {
  const [lifts, mechanics, outages] = await Promise.all([
    db().from("lifts").select("id, name, kind").order("id"),
    db().from("mechanics").select("id, name, skills, shift_start, shift_end").order("id"),
    db().from("lift_outages").select("id, lift_id, from_day, until_day, reason"),
  ]);
  for (const r of [lifts, mechanics, outages]) if (r.error) throw r.error;
  return {
    lifts: lifts.data as Lift[],
    mechanics: (mechanics.data ?? []).map((m) => ({
      id: m.id,
      name: m.name,
      skills: m.skills,
      shiftStart: m.shift_start.slice(0, 5),
      shiftEnd: m.shift_end.slice(0, 5),
    })),
    outages: (outages.data ?? []).map((o): Outage => ({
      id: Number(o.id),
      liftId: o.lift_id,
      fromDay: o.from_day,
      untilDay: o.until_day,
      reason: o.reason,
    })),
  };
}

/** The day plan as the agent sees it: references only. */
export async function agentDayPlan(day: string): Promise<DayPlan<AgentJob>> {
  const [stat, jobs] = await Promise.all([
    readStatic(),
    db().from("jobs").select(AGENT_JOB_COLUMNS).eq("day", day).neq("status", "cancelled").order("start_time"),
  ]);
  if (jobs.error) throw jobs.error;
  return { day, ...stat, jobs: (jobs.data as unknown as JobRow[]).map(toAgentJob) };
}

/**
 * May this staff member read this job (its brief, parts, tester readings, timeline)? The capability
 * table decides (board.view): the lead mechanic reads every job, a mechanic only their own.
 * "missing": no such job, which the caller reports as it already does.
 */
export async function staffMayReadJob(user: { role: Role; mechanicId?: string }, jobId: string): Promise<"yes" | "no" | "missing"> {
  if (check(user.role, "board.view").ok) return "yes";
  const { data, error } = await db().from("jobs").select("mechanic_id").eq("id", jobId.trim().toUpperCase()).maybeSingle();
  if (error) throw error;
  if (!data) return "missing";
  return check(user.role, "board.view", { own: Boolean(user.mechanicId) && data.mechanic_id === user.mechanicId }).ok ? "yes" : "no";
}

/** The day plan for the advisor's board, including customer names and plates. */
export async function advisorBoard(day: string, role: Role, mechanicId?: string): Promise<DayPlan<BoardJob>> {
  const view = check(role, "board.view", { own: true });
  if (!view.ok) throw new Error(view.reason);
  const seesPersonal = check(role, "customer.view_personal").ok;

  const [stat, jobs] = await Promise.all([
    readStatic(),
    db().from("jobs").select(BOARD_JOB_COLUMNS).eq("day", day).neq("status", "cancelled").order("start_time"),
  ]);
  if (jobs.error) throw jobs.error;
  let rows = jobs.data as unknown as JobRow[];
  if (role === "mechanic") rows = rows.filter((r) => r.mechanic_id === mechanicId);

  return {
    day,
    ...stat,
    jobs: rows.map((r) => ({
      ...toAgentJob(r),
      customerName: seesPersonal ? (r.vehicle.customer?.name ?? r.vehicle.customer_id) : r.vehicle.customer_id,
      plate: seesPersonal ? (r.vehicle.plate ?? "") : "",
    })),
  };
}

// ---------------------------------------------------------------------------
// Activity log (references only)
// ---------------------------------------------------------------------------

export async function logActivity(entry: {
  actor: Actor | "system";
  action: string;
  target?: string;
  allowed: boolean;
  detail?: string;
}) {
  // Targets can come straight from a URL: a control character (J-101%00) made the insert fail
  // and the row was lost, and a 3,000-character id was stored whole. `detail` keeps its length:
  // briefs and parts reports are saved in it as JSON.
  const row = { ...entry, target: entry.target?.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 80), detail: entry.detail?.replace(/\u0000/g, "") };
  const { error } = await db().from("activity_log").insert(row);
  if (error) console.error("activity_log insert failed", error.message);
}

// ---------------------------------------------------------------------------
// Proposals: the agent proposes, the advisor decides, the server applies.
// ---------------------------------------------------------------------------

export interface ChangeInput {
  jobId: string;
  day?: string; // defaults to the job's current day
  start: string; // HH:MM
  liftId: string;
  mechanicId: string;
  messageDraft?: string;
}

export interface OutageInput {
  liftId: string;
  untilDay: string;
  reason: string;
}

/**
 * Problems that make a plan impossible, one line each, phrased for the agent.
 * An undo checks the old plan with two options: `ignoreOutageId` treats that recorded
 * outage as gone, and `stuckOutageIds` lets a job go back onto a lift that one of those
 * outages already had out of service before the change: it's stuck there again, as it
 * was, so it blocks nothing and is checked for nothing (it needs a new time either way).
 */
export async function validatePlan(
  changes: ChangeInput[],
  outage?: OutageInput,
  opts: { ignoreOutageId?: number | null; stuckOutageIds?: number[] } = {},
): Promise<string[]> {
  const problems: string[] = [];
  const jobIds = changes.map((c) => c.jobId);
  const { data: changedRows, error } = await db().from("jobs").select(AGENT_JOB_COLUMNS).in("id", jobIds);
  if (error) throw error;
  const changed = new Map((changedRows as unknown as JobRow[]).map((r) => [r.id, toAgentJob(r)]));

  for (const c of changes) {
    if (!changed.has(c.jobId)) problems.push(`${c.jobId}: no such job.`);
    if (!/^\d{2}:\d{2}$/.test(c.start)) problems.push(`${c.jobId}: start must be HH:MM.`);
  }
  if (problems.length) return problems;

  const days = [...new Set(changes.map((c) => c.day ?? changed.get(c.jobId)!.day))];
  const stat = await readStatic();
  const outages = stat.outages.filter((o) => opts.ignoreOutageId == null || o.id !== opts.ignoreOutageId);
  if (outage) outages.push({ liftId: outage.liftId, fromDay: today(), untilDay: outage.untilDay, reason: outage.reason });
  const stuckOk = outages.filter((o) => o.id != null && (opts.stuckOutageIds ?? []).includes(o.id));
  const outOn = (list: Outage[], liftId: string | null, day: string) =>
    Boolean(liftId) && list.some((o) => o.liftId === liftId && o.fromDay <= day && day <= o.untilDay);

  for (const day of days) {
    const { data, error: e } = await db().from("jobs").select(AGENT_JOB_COLUMNS).eq("day", day).neq("status", "cancelled");
    if (e) throw e;
    // The final plan for this day: existing jobs not being moved, plus moved jobs landing here.
    // Jobs still on a lift that is out of service that day can't happen there,
    // so they block no lift or mechanic (they get their own options later).
    const plan = (data as unknown as JobRow[])
      .map(toAgentJob)
      .filter((j) => !changed.has(j.id))
      .filter((j) => !outOn(outages, j.liftId, day));
    const stuck = new Set<string>();
    for (const c of changes) {
      const job = changed.get(c.jobId)!;
      if ((c.day ?? job.day) !== day) continue;
      if (outOn(stuckOk, c.liftId, day)) {
        stuck.add(c.jobId);
        continue;
      }
      plan.push({ ...job, day, start: c.start, end: toHHMM(toMin(c.start) + job.durationMin), liftId: c.liftId, mechanicId: c.mechanicId });
    }

    for (const c of changes) {
      if ((c.day ?? changed.get(c.jobId)!.day) !== day || stuck.has(c.jobId)) continue;
      const j = plan.find((p) => p.id === c.jobId)!;
      const lift = stat.lifts.find((l) => l.id === j.liftId);
      const mech = stat.mechanics.find((m) => m.id === j.mechanicId);
      const s = toMin(j.start!), e2 = toMin(j.end!);
      if (!lift) { problems.push(`${j.id}: no such lift ${j.liftId}.`); continue; }
      if (!mech) { problems.push(`${j.id}: no such mechanic ${j.mechanicId}.`); continue; }
      if (j.needsLiftKind !== "any" && lift.kind !== j.needsLiftKind)
        problems.push(`${j.id}: needs a ${j.needsLiftKind} lift, ${lift.id} is ${lift.kind}.`);
      if (lift.kind === "alignment" && j.needsLiftKind !== "alignment")
        problems.push(`${j.id}: ${lift.id} is the alignment bay and takes alignment jobs only.`);
      if (!mech.skills.includes(j.skill))
        problems.push(`${j.id}: ${mech.id} lacks the skill "${j.skill}".`);
      if (s < toMin(mech.shiftStart) || e2 > toMin(mech.shiftEnd))
        problems.push(`${j.id}: ${j.start}-${j.end} is outside ${mech.id}'s shift ${mech.shiftStart}-${mech.shiftEnd}.`);
      if (outages.some((o) => o.liftId === lift.id && o.fromDay <= day && day <= o.untilDay))
        problems.push(`${j.id}: ${lift.id} is out of service on ${day}.`);
      for (const other of plan) {
        if (other.id === j.id || !other.start || !other.end) continue;
        const overlaps = s < toMin(other.end) && toMin(other.start) < e2;
        if (!overlaps) continue;
        if (other.liftId === j.liftId) problems.push(`${j.id}: overlaps ${other.id} on ${lift.id} (${other.start}-${other.end}).`);
        if (other.mechanicId === j.mechanicId) problems.push(`${j.id}: ${mech.id} is busy with ${other.id} (${other.start}-${other.end}).`);
      }
    }
  }
  return [...new Set(problems)];
}

// Free text must not carry a phone number, an email or a number plate (it can reach an agent).
// Mobiles and landlines with +40 / 0040 / 40 / 0 and any grouping; emails, also "(at)"; plates in
// capitals with any separator, and in any case when they start with a real county code.
// A name cannot be recognised by a pattern: see docs/capabilities.md.
const PHONE = /(?:(?:\+|\b00)40[\s.()/-]{0,2}|(?<!\d)40(?=7\d{8}(?!\d))|(?<![\d.,])\(?0)[237](?:[\s.()/-]{0,2}\d){8}(?!\d)/;
const EMAIL = /[^\s@]+\s*(?:@|\(at\)|\[at\])\s*[^\s@]+\.[a-z]{2,}/i;
const PLATE_UPPER = /(?<![A-Za-z0-9])[A-Z]{1,2}[\s.-]{0,2}\d{2,3}[\s.-]{0,2}[A-Z]{3}(?![A-Za-z0-9])/;
const COUNTY = "AB|AR|AG|BC|BH|BN|BT|BV|BR|BZ|CS|CL|CJ|CT|CV|DB|DJ|GL|GR|GJ|HR|HD|IL|IS|IF|MM|MH|MS|NT|OT|PH|SM|SJ|SB|SV|TR|TM|TL|VS|VL|VN|B";
const PLATE_ANYCASE = new RegExp(String.raw`(?<![A-Za-z0-9])(?:${COUNTY})[\s.-]{0,2}\d{2,3}[\s.-]{0,2}[A-Z]{3}(?![A-Za-z0-9])`, "gi");
// "is 30 min", "if 20 min", "1 hr 30 min", "vs 450 RON": not plates from Iasi, Ilfov, Harghita or Vaslui.
const ENGLISH_IS = /^(?:is|if|hr|vs|b)\s+\d+\s+[a-z]{3}$/i;
// A date with a time after it ("07.12.2026 08:00") must not read as a phone number. Times with
// dots count only in a range ("10.30-13.30") or right after a day and month ("07.12 10.30").
const DATES =
  /\b\d{1,2}[./-]\d{1,2}[./-]\d{4}\b|\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}:\d{2}\b|\b\d{1,2}\.\d{2}\s?-\s?\d{1,2}\.\d{2}\b|\b\d{1,2}\.\d{1,2}\.?\s+\d{1,2}\.\d{2}\b/g;

/** Rejects free text that looks like it carries personal data. */
export function containsPersonalData(input: string): boolean {
  // Our own references (J-110, P-18) are not plates: "J-110 ABS" must pass.
  const text = input.replace(DATES, " ").replace(/\b[JCPLMV]-\d+\b/g, " ");
  if (PHONE.test(text) || EMAIL.test(text) || PLATE_UPPER.test(text)) return true;
  for (const m of text.matchAll(PLATE_ANYCASE)) if (!ENGLISH_IS.test(m[0])) return true;
  return false;
}

// The one customer a text is about. A pattern can't recognise a name, but the server knows whose
// job it is, so free text is compared with that customer's own name, phone, email and plates.
// Server only: none of these details reach a model.

/** Lower case, accents folded: "MUREȘAN" -> "muresan". */
const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

/** The parts of a name worth matching: three letters or more ("Ana", "Pop"), accents folded. */
const nameParts = (name: string) => fold(name).split(/[^a-z]+/).filter((p) => p.length >= 3);

export interface CustomerDetails {
  name: string;
  phone?: string | null;
  email?: string | null;
  plates?: (string | null | undefined)[];
}

/**
 * True when the text holds a part of this customer's name (a whole word, any case, with or
 * without accents: "Ion" inside "Ionescu" doesn't count), their phone number, email or a plate.
 */
export function mentionsCustomer(text: string, c: CustomerDetails): boolean {
  const t = fold(text);
  if (nameParts(c.name).some((p) => new RegExp(`(?<![a-z])${p}(?![a-z])`).test(t))) return true;
  // The national number, without +40 / 0040 / 0, anywhere among the text's digits.
  const phone = (c.phone ?? "").replace(/\D/g, "").replace(/^(?:00)?40/, "").replace(/^0/, "");
  if (phone.length >= 8 && text.replace(/\D/g, "").includes(phone)) return true;
  if (c.email?.trim() && t.includes(fold(c.email.trim()))) return true;
  const squashed = text.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  return (c.plates ?? []).some((p) => {
    const s = (p ?? "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
    return s.length >= 5 && squashed.includes(s);
  });
}

/**
 * Every part of the customer's name becomes `placeholder` ("Mureșan", "Muresan" and "MUREȘAN"
 * alike; "Ion" inside "Ionescu" stays). For text that is already stored.
 */
export function maskCustomer(text: string, name: string, placeholder: string): string {
  const parts = nameParts(name).sort((a, b) => b.length - a.length);
  if (!parts.length) return text;
  // On the decomposed text, so each letter may carry accents; composed again at the end. One pass,
  // so a placeholder put in is never matched again.
  const word = (p: string) => [...p].map((ch) => `[${ch}${ch.toUpperCase()}]\\p{M}*`).join("");
  const re = new RegExp(`(?<![\\p{L}\\p{M}])(?:${parts.map(word).join("|")})(?![\\p{L}\\p{M}])`, "gu");
  return text.normalize("NFD").replace(re, () => placeholder).normalize("NFC");
}

/** A job's car and its customer, read only to check free text about the job (never sent anywhere). */
const JOB_CAR = "vehicle:vehicles(make, model, plate, customer:customers(name, phone, email))";
type JobCar = {
  make: string;
  model: string;
  plate: string | null;
  customer: { name: string; phone: string | null; email: string | null } | null;
};

/** Text for this job's customer that names them or holds a placeholder, which the server would fill in. */
const namesCustomer = (text: string, car: JobCar) =>
  text.includes("{{") || mentionsCustomer(text, { name: car.customer?.name ?? "", phone: car.customer?.phone, email: car.customer?.email, plates: [car.plate] });

export async function createReplanProposal(input: {
  summary: string;
  outage?: OutageInput;
  changes: ChangeInput[];
}): Promise<{ ok: true; proposalId: string } | { ok: false; problems: string[] }> {
  const perm = check("agent", "job.replan");
  if (!perm.ok) return { ok: false, problems: [perm.reason] };

  const texts = [input.summary, input.outage?.reason ?? "", ...input.changes.map((c) => c.messageDraft ?? "")];
  if (texts.some(containsPersonalData)) {
    await logActivity({ actor: "agent", action: "propose_replan", allowed: false, detail: "Rejected: text contained personal data" });
    return { ok: false, problems: ["Texts must not contain phone numbers, emails or plates. Use {{customer_name}} in messages."] };
  }

  const problems = await validatePlan(input.changes, input.outage);
  if (problems.length) return { ok: false, problems };

  const { data: proposal, error } = await db()
    .from("proposals")
    .insert({ kind: "replan", summary: input.summary, payload: input.outage ? { outage: input.outage } : {} })
    .select("id")
    .single();
  if (error) throw error;

  const { data: jobs } = await db().from("jobs").select("id, day").in("id", input.changes.map((c) => c.jobId));
  const dayOf = new Map((jobs ?? []).map((j) => [j.id, j.day as string]));
  const { error: e2 } = await db().from("proposal_changes").insert(
    input.changes.map((c) => ({
      proposal_id: proposal.id,
      job_id: c.jobId,
      new_day: c.day ?? dayOf.get(c.jobId),
      new_start: c.start,
      new_lift_id: c.liftId,
      new_mechanic_id: c.mechanicId,
      message_draft: c.messageDraft ?? null,
    })),
  );
  if (e2) throw e2;

  await logActivity({ actor: "agent", action: "propose_replan", target: proposal.id, allowed: true, detail: `${input.changes.length} changes, awaiting approval` });
  return { ok: true, proposalId: proposal.id };
}

/** "Lift 2 is fixed": a proposal with no job moves that ends the lift's recorded outage. Approved and undone like a re-plan. */
export async function createEndOutageProposal(input: { liftId: string; summary: string }) {
  const perm = check("agent", "job.replan");
  if (!perm.ok) return { ok: false as const, problems: [perm.reason] };
  if (containsPersonalData(input.summary)) return { ok: false as const, problems: ["The summary must not contain phone numbers, emails or plates."] };
  const { data, error } = await db()
    .from("lift_outages")
    .select("id, lift_id, from_day, until_day, reason")
    .eq("lift_id", input.liftId)
    .gte("until_day", today())
    .order("from_day")
    .limit(1);
  if (error) throw error;
  const o = data?.[0];
  if (!o) return { ok: false as const, problems: [`${input.liftId} has no outage recorded for today or later, so there is nothing to end.`] };
  const endOutage: EndOutage = { outageId: Number(o.id), liftId: o.lift_id, fromDay: o.from_day, untilDay: o.until_day, reason: o.reason };
  const { data: proposal, error: e1 } = await db()
    .from("proposals")
    .insert({ kind: "replan", summary: input.summary, payload: { endOutage } })
    .select("id")
    .single();
  if (e1) throw e1;
  await logActivity({ actor: "agent", action: "propose_end_outage", target: proposal.id, allowed: true, detail: `${input.liftId} back in service, awaiting approval` });
  return { ok: true as const, proposalId: proposal.id as string };
}

export interface ProposalView {
  id: string;
  summary: string;
  status: string;
  outage: OutageInput | null;
  /** "Lift 2 is fixed": the outage this proposal ends. */
  endOutage: EndOutage | null;
  changes: {
    id: string;
    jobId: string;
    vehicle: string;
    customerName: string; // advisor's view
    work: string;
    from: { day: string; start: string | null; liftId: string | null; mechanicId: string | null };
    to: { day: string; start: string; liftId: string; mechanicId: string };
    messageDraft: string | null;
    approved: boolean | null;
  }[];
}

/** A proposal for the advisor's approval card (includes customer names: advisor only). */
export async function proposalForAdvisor(id: string): Promise<ProposalView> {
  const { data: p, error } = await db().from("proposals").select("id, summary, status, payload").eq("id", id).single();
  if (error) throw error;
  const { data: changes, error: e2 } = await db()
    .from("proposal_changes")
    .select("id, job_id, new_day, new_start, new_lift_id, new_mechanic_id, message_draft, approved, job:jobs(day, start_time, lift_id, mechanic_id, work, vehicle:vehicles(make, model, year, customer:customers(name)))")
    .eq("proposal_id", id);
  if (e2) throw e2;
  type Row = {
    id: string; job_id: string; new_day: string; new_start: string; new_lift_id: string; new_mechanic_id: string;
    message_draft: string | null; approved: boolean | null;
    job: { day: string; start_time: string | null; lift_id: string | null; mechanic_id: string | null; work: string;
      vehicle: { make: string; model: string; year: number; customer: { name: string } } };
  };
  return {
    id: p.id,
    summary: p.summary,
    status: p.status,
    outage: (p.payload as { outage?: OutageInput })?.outage ?? null,
    endOutage: (p.payload as { endOutage?: EndOutage })?.endOutage ?? null,
    changes: (changes as unknown as Row[]).map((c) => ({
      id: c.id,
      jobId: c.job_id,
      vehicle: `${c.job.vehicle.make} ${c.job.vehicle.model} ${c.job.vehicle.year}`,
      customerName: c.job.vehicle.customer.name,
      work: c.job.work,
      from: { day: c.job.day, start: hhmm(c.job.start_time), liftId: c.job.lift_id, mechanicId: c.job.mechanic_id },
      to: { day: c.new_day, start: hhmm(c.new_start)!, liftId: c.new_lift_id, mechanicId: c.new_mechanic_id },
      messageDraft: c.message_draft,
      approved: c.approved,
    })),
  };
}

/** The advisor approves (some or all changes) or rejects. Called from the browser, never by the agent. */
export async function decideProposal(id: string, role: Role, decision: { approve: boolean; rejectedChangeIds?: string[] }) {
  const perm = check(role, "proposal.approve");
  if (!perm.ok) {
    await logActivity({ actor: role, action: "decide_proposal", target: id, allowed: false, detail: perm.reason });
    throw new Error(perm.reason);
  }
  const { data: p, error } = await db().from("proposals").select("status, payload").eq("id", id).single();
  if (error) throw error;
  if (p.status !== "pending") throw new Error(`Proposal is already ${p.status}.`);

  const rejected = new Set(decision.rejectedChangeIds ?? []);
  const { data: changes } = await db().from("proposal_changes").select("id").eq("proposal_id", id);
  for (const c of changes ?? []) {
    await db().from("proposal_changes").update({ approved: decision.approve && !rejected.has(c.id) }).eq("id", c.id);
  }
  const status = decision.approve ? "approved" : "rejected";
  await db().from("proposals").update({ status, decided_by: role, decided_at: new Date().toISOString() }).eq("id", id);
  // An end-outage proposal says so, so the activity log doesn't call it a re-plan.
  const endOutage = (p.payload as { endOutage?: { liftId?: string } } | null)?.endOutage;
  const detail = endOutage?.liftId ? `End outage: ${endOutage.liftId} back in service` : rejected.size ? `${rejected.size} changes left out` : undefined;
  await logActivity({ actor: role, action: `${status}_proposal`, target: id, allowed: true, detail });
  return { status };
}

// ---------------------------------------------------------------------------
// Applying and undoing. There's no transaction across PostgREST calls, so each
// write records how to reverse itself, and a failure part-way reverses them all.
// ---------------------------------------------------------------------------

/** What applying saves in proposals.payload.undo, before the first change, so the lead can undo. */
export interface UndoSnapshot {
  appliedAt: string;
  /** Each moved job as it was before the proposal. */
  jobs: { jobId: string; day: string; start: string | null; liftId: string | null; mechanicId: string | null }[];
  /** The lift_outages row the proposal recorded. */
  outageId: number | null;
  /**
   * The outages already recorded before this proposal. A job that sat on one of those
   * lifts (stuck, waiting for a new time) may go back there on undo.
   */
  priorOutageIds?: number[];
  /** The messages_outbox rows the proposal queued. */
  messageIds: string[];
  /** The outage the proposal ended, to put back on undo. */
  endedOutage?: EndOutage;
  undoneAt?: string;
  undoneBy?: string;
}

/** "Lift 2 is fixed": the recorded outage a proposal ends, as it was. */
export interface EndOutage {
  outageId: number;
  liftId: string;
  fromDay: string;
  untilDay: string;
  reason: string;
  /** Jobs that sat on the lift when it was fixed: an undo may leave them there, stuck again. */
  jobsOnLift?: string[];
}

/** Statuses of a job that holds its lift: one of these put on a fixed lift blocks putting the outage back. */
const ON_LIFT_STATUSES = ["scheduled", "waiting_parts", "in_progress"];

/** The jobs on the lift, in any status, from today (or the outage's first day, if later) to its last day. */
const jobsOnLiftDuring = (eo: EndOutage) =>
  db()
    .from("jobs")
    .select("id")
    .eq("lift_id", eo.liftId)
    .gte("day", eo.fromDay > today() ? eo.fromDay : today())
    .lte("day", eo.untilDay);

type ProposalPayload = { outage?: OutageInput; endOutage?: EndOutage; undo?: UndoSnapshot } & Record<string, unknown>;

type DbError = { message: string } | null;
/** A write that reverses one already made. */
type Reverse = () => PromiseLike<{ error: DbError }>;

/** Awaits a query and throws on error, so a failed write stops the sequence. */
async function must<T>(what: string, query: PromiseLike<{ data: unknown; error: DbError }>): Promise<T> {
  const { data, error } = await query;
  if (error) throw new Error(`${what}: ${error.message}`);
  return data as T;
}

/** Reverses the writes made so far, newest first. A failed reversal is logged and the rest still run. */
async function reverseAll(steps: Reverse[], what: string) {
  for (const step of [...steps].reverse()) {
    try {
      const { error } = await step();
      if (error) console.error(`${what}: a rollback step failed`, error.message);
    } catch (e) {
      console.error(`${what}: a rollback step failed`, (e as Error).message);
    }
  }
}

export type ApplyResult =
  | { ok: true; proposalId: string; applied: string[]; outageRecorded: boolean; outageEnded: boolean; messagesQueued: number; undoable: boolean }
  | { ok: false; reason: string };

/** The agent applies an approved proposal. The server refuses anything not approved. */
export async function applyProposal(id: string): Promise<ApplyResult> {
  const perm = check("agent", "job.replan");
  if (!perm.ok) return { ok: false, reason: perm.reason };

  const { data: p, error } = await db().from("proposals").select("id, status, payload").eq("id", id).single();
  if (error) return { ok: false, reason: `No proposal ${id}.` };
  if (p.status !== "approved") {
    await logActivity({ actor: "agent", action: "apply_proposal", target: id, allowed: false, detail: `Refused: proposal is ${p.status}, not approved` });
    return { ok: false, reason: `The proposal is ${p.status}. Only an approved proposal can be applied; ask the lead mechanic.` };
  }

  const { data: rows, error: e2 } = await db()
    .from("proposal_changes")
    .select("id, job_id, new_day, new_start, new_lift_id, new_mechanic_id, message_draft, approved")
    .eq("proposal_id", id)
    .eq("approved", true);
  if (e2) throw e2;
  const approved = rows ?? [];

  const payload = (p.payload ?? {}) as ProposalPayload;
  const outage = payload.outage;
  if (payload.endOutage) {
    const { data: still, error: e6 } = await db().from("lift_outages").select("id").eq("id", payload.endOutage.outageId).maybeSingle();
    if (e6) return { ok: false, reason: "Could not read the board, so nothing changed. Try apply_proposal again." };
    if (!still) return { ok: false, reason: `${payload.endOutage.liftId}'s outage was already ended, so there is nothing to apply. Check the board.` };
  }
  // A second plan for the same outage (an options card after the first re-plan) must not record it again:
  // two identical rows would leave the lift out of service after "Lift 2 is fixed" ends one of them.
  let outageAlreadyRecorded = false;
  if (outage) {
    const { data: cover, error: e7 } = await db()
      .from("lift_outages")
      .select("id")
      .eq("lift_id", outage.liftId)
      .lte("from_day", today())
      .gte("until_day", outage.untilDay)
      .limit(1);
    if (e7) return { ok: false, reason: "Could not read the board, so nothing changed. Try apply_proposal again." };
    outageAlreadyRecorded = Boolean(cover?.length);
  }
  const changes: ChangeInput[] = approved.map((r) => ({
    jobId: r.job_id, day: r.new_day, start: r.new_start.slice(0, 5), liftId: r.new_lift_id, mechanicId: r.new_mechanic_id,
  }));
  const problems = await validatePlan(changes, outage);
  if (problems.length) {
    await logActivity({ actor: "agent", action: "apply_proposal", target: id, allowed: false, detail: `Plan no longer valid: ${problems[0]}` });
    return { ok: false, reason: `The board changed since the proposal: ${problems.join(" ")}` };
  }

  // Where each job is now: the undo puts them back here.
  const [{ data: before, error: e3 }, { data: priorOutages, error: e5 }] = await Promise.all([
    db().from("jobs").select("id, day, start_time, lift_id, mechanic_id").in("id", approved.map((r) => r.job_id)),
    db().from("lift_outages").select("id"),
  ]);
  if (e3) throw e3;
  if (e5) throw e5;
  const undo: UndoSnapshot = {
    appliedAt: new Date().toISOString(),
    jobs: (before ?? []).map((j) => ({ jobId: j.id, day: j.day, start: hhmm(j.start_time), liftId: j.lift_id, mechanicId: j.mechanic_id })),
    outageId: null,
    priorOutageIds: (priorOutages ?? []).map((o) => Number(o.id)),
    messageIds: [],
  };

  // The claim: only one apply wins, and the snapshot is saved before anything changes.
  const { data: claimed, error: e4 } = await db()
    .from("proposals")
    .update({ status: "applied", payload: { ...payload, undo } })
    .eq("id", id)
    .eq("status", "approved")
    .select("id");
  if (e4) return { ok: false, reason: "Could not save the re-plan, so nothing changed. Try apply_proposal again." };
  if (!claimed?.length) return { ok: false, reason: "The proposal was applied or changed a moment ago. Check the board before trying again." };

  const reverse: Reverse[] = [() => db().from("proposals").update({ status: "approved", payload }).eq("id", id)];
  try {
    if (outage && !outageAlreadyRecorded) {
      const row = await must<{ id: number }>(
        "record the outage",
        db().from("lift_outages").insert({ lift_id: outage.liftId, from_day: today(), until_day: outage.untilDay, reason: outage.reason }).select("id").single(),
      );
      undo.outageId = Number(row.id);
      reverse.push(() => db().from("lift_outages").delete().eq("id", row.id));
    }
    if (payload.endOutage) {
      const eo = payload.endOutage;
      const onLift = await must<{ id: string }[]>(`read the jobs on ${eo.liftId}`, jobsOnLiftDuring(eo));
      undo.endedOutage = { ...eo, jobsOnLift: onLift.map((j) => j.id) };
    }
    for (const r of approved) {
      const was = undo.jobs.find((j) => j.jobId === r.job_id);
      const moved = await must<unknown[]>(
        `move ${r.job_id}`,
        db().from("jobs").update({ day: r.new_day, start_time: r.new_start, lift_id: r.new_lift_id, mechanic_id: r.new_mechanic_id }).eq("id", r.job_id).select("id"),
      );
      if (!was || !moved.length) throw new Error(`move ${r.job_id}: the job is gone`);
      reverse.push(() => db().from("jobs").update({ day: was.day, start_time: was.start, lift_id: was.liftId, mechanic_id: was.mechanicId }).eq("id", r.job_id));
      if (r.message_draft) {
        const messageId = await queueMessage(r.job_id, r.message_draft);
        if (!messageId) throw new Error(`queue the message for ${r.job_id}`);
        undo.messageIds.push(messageId);
        reverse.push(() => db().from("messages_outbox").delete().eq("id", messageId));
      }
    }
    await must("save the undo record", db().from("proposals").update({ payload: { ...payload, undo } }).eq("id", id));
    // Last, so nothing after it can fail: a deleted outage can only come back under a new id,
    // and a retry of this proposal looks it up by the old one.
    if (payload.endOutage) {
      const eo = payload.endOutage;
      // Exact copies of the row go too (older data could hold two), so the lift really is back.
      const ended = await must<unknown[]>(
        `end the ${eo.liftId} outage`,
        db().from("lift_outages").delete().eq("lift_id", eo.liftId).eq("from_day", eo.fromDay).eq("until_day", eo.untilDay).select("id"),
      );
      if (!ended.length) throw new Error(`the ${eo.liftId} outage was already ended`);
    }
  } catch (e) {
    await reverseAll(reverse, `apply ${id}`);
    await logActivity({ actor: "agent", action: "apply_proposal", target: id, allowed: false, detail: `Failed and rolled back: ${(e as Error).message}` });
    return { ok: false, reason: "Saving the re-plan failed part-way, so every change was rolled back and the board is as it was. Try apply_proposal again." };
  }

  for (const r of approved) {
    await logActivity({ actor: "agent", action: "reschedule_job", target: r.job_id, allowed: true, detail: `${r.new_day} ${r.new_start.slice(0, 5)} on ${r.new_lift_id} with ${r.new_mechanic_id} (approved)` });
  }
  if (payload.endOutage) {
    await logActivity({ actor: "agent", action: "end_outage", target: payload.endOutage.liftId, allowed: true, detail: `${payload.endOutage.liftId} back in service (approved)` });
  }
  return {
    ok: true,
    proposalId: id,
    applied: approved.map((r) => r.job_id),
    outageRecorded: Boolean(outage) && !outageAlreadyRecorded,
    outageEnded: Boolean(payload.endOutage),
    messagesQueued: undo.messageIds.length,
    undoable: true,
  };
}

/** Statuses a job can be in and still be put back where it was. */
const UNDOABLE_STATUSES = ["scheduled", "waiting_parts"];

const JOB_STATE_WORDS: Record<string, string> = {
  in_progress: "has started",
  done: "is done",
  cancelled: "was cancelled",
  draft: "is back to a draft",
};

/** "Saturday 5 December", for messages to customers. */
const longDay = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

/** The server-written correction for one customer whose booking an undo put back. */
function correctionText(items: { car: string; day: string; start: string | null }[]): string {
  const parts = items.map((i) => `your ${i.car} is back on ${longDay(i.day)}${i.start ? ` at ${i.start}` : ""}`);
  return `Hello {{customer_name}}, we reversed a change to your booking: ${parts.join(", and ")}, as first booked. If you saw a message about a new time, please ignore it.`;
}

export type UndoResult =
  | { ok: true; restored: string[]; outageRemoved: boolean; outageRestored: boolean; messagesWithdrawn: number; correctionsQueued: number }
  | { ok: false; code: 403 | 404 | 409 | 500; reason: string; blockers?: string[] };

/**
 * The lead mechanic undoes an applied proposal, all or nothing: the jobs go back, the
 * outage it recorded is removed, its still-queued messages are withdrawn, and each
 * customer whose message about a new time had already gone out gets a correction.
 * Refused if any job moved, started or was cancelled since, or if the old plan no longer fits.
 */
export async function undoProposal(id: string, user: { role: Role }): Promise<UndoResult> {
  const refuse = async (code: 403 | 404 | 409 | 500, reason: string, blockers?: string[]): Promise<UndoResult> => {
    await logActivity({ actor: user.role, action: "undo_proposal", target: id, allowed: false, detail: `Refused: ${reason}` });
    return blockers ? { ok: false, code, reason, blockers } : { ok: false, code, reason };
  };

  const perm = check(user.role, "job.replan");
  if (!perm.ok) return refuse(403, perm.reason);

  const { data: p, error } = await db().from("proposals").select("id, status, payload").eq("id", id).maybeSingle();
  if (error || !p) return refuse(404, `No proposal ${id}.`);
  const payload = (p.payload ?? {}) as ProposalPayload;
  const undo = payload.undo;
  if (undo?.undoneAt) return refuse(409, "This change was already undone.");
  if (p.status !== "applied") return refuse(409, `The proposal is ${p.status}; only an applied change can be undone.`);
  if (!undo) return refuse(409, "This change was applied before undo existed, so there is no record of the old plan.");

  const ids = undo.jobs.map((j) => j.jobId);
  const [changes, jobs] = await Promise.all([
    db().from("proposal_changes").select("job_id, new_day, new_start, new_lift_id, new_mechanic_id").eq("proposal_id", id).eq("approved", true),
    db().from("jobs").select("id, day, start_time, lift_id, mechanic_id, status, vehicle:vehicles(make, model, customer_id)").in("id", ids),
  ]);
  if (changes.error || jobs.error) return refuse(500, "Could not read the board, so nothing changed. Try again.");
  type Target = { job_id: string; new_day: string; new_start: string; new_lift_id: string; new_mechanic_id: string };
  type Now = { id: string; day: string; start_time: string | null; lift_id: string | null; mechanic_id: string | null; status: string;
    vehicle: { make: string; model: string; customer_id: string } };
  const target = new Map((changes.data as Target[]).map((c) => [c.job_id, c]));
  const now = new Map((jobs.data as unknown as Now[]).map((j) => [j.id, j]));

  // Every job must still be exactly where the proposal put it.
  const blocked: string[] = [];
  for (const was of undo.jobs) {
    const job = now.get(was.jobId);
    const to = target.get(was.jobId);
    let why: string | null = null;
    if (!job || !to) why = "is no longer on the board";
    else if (!UNDOABLE_STATUSES.includes(job.status)) why = JOB_STATE_WORDS[job.status] ?? `is ${job.status}`;
    else if (job.day !== to.new_day || hhmm(job.start_time) !== hhmm(to.new_start) || job.lift_id !== to.new_lift_id || job.mechanic_id !== to.new_mechanic_id)
      why = "was moved";
    if (why) blocked.push(`${was.jobId} ${why}`);
  }
  if (blocked.length) {
    return refuse(409, `Can't undo: since the re-plan, ${blocked.join(", ")}. Nothing was changed.`, blocked.map((b) => b.split(" ")[0]));
  }

  // The old plan must still fit, as if this proposal's outage were gone. A job that was
  // stuck on a lift already out of service before the proposal may go back there.
  const placed = undo.jobs.filter((j) => j.start && j.liftId && j.mechanicId);
  const problems = await validatePlan(
    placed.map((j) => ({ jobId: j.jobId, day: j.day, start: j.start!, liftId: j.liftId!, mechanicId: j.mechanicId! })),
    undefined,
    { ignoreOutageId: undo.outageId, stuckOutageIds: undo.priorOutageIds ?? [] },
  );
  if (problems.length) {
    const blockers = [...new Set(problems.map((pr) => /^(\S+?):/.exec(pr)?.[1]).filter((x): x is string => Boolean(x)))];
    return refuse(409, `Can't undo: the old times are no longer free. ${problems.join(" ")} Nothing was changed.`, blockers);
  }

  // Putting an ended outage back: refuse if jobs were put on that lift since it was fixed.
  if (undo.endedOutage) {
    const eo = undo.endedOutage;
    const { data: onLift, error: e6 } = await jobsOnLiftDuring(eo).in("status", ON_LIFT_STATUSES);
    if (e6) return refuse(500, "Could not check the lift, so nothing changed. Try again.");
    const added = (onLift ?? []).map((j) => j.id).filter((jid) => !(eo.jobsOnLift ?? []).includes(jid));
    if (added.length) {
      return refuse(409, `Can't undo: since ${eo.liftId} was back in service, ${added.join(", ")} ${added.length === 1 ? "was" : "were"} put on it. Nothing was changed.`, added);
    }
  }

  // The claim: only one undo wins.
  const undoneAt = new Date().toISOString();
  const { data: claimed, error: e2 } = await db()
    .from("proposals")
    .update({ status: "rejected", payload: { ...payload, undo: { ...undo, undoneAt, undoneBy: user.role } } })
    .eq("id", id)
    .eq("status", "applied")
    .select("id");
  if (e2) return refuse(500, "Could not save the undo, so nothing changed. Try again.");
  if (!claimed?.length) return refuse(409, "This change was undone or changed a moment ago. Nothing was changed.");

  const reverse: Reverse[] = [() => db().from("proposals").update({ status: "applied", payload }).eq("id", id)];
  let raced: string | null = null;
  let messagesWithdrawn = 0;
  let correctionsQueued = 0;
  let outageRemoved = false;
  let outageRestored = false;
  try {
    for (const was of undo.jobs) {
      const to = target.get(was.jobId)!;
      // Only if it's still where the proposal put it: a customer may have moved it a moment ago.
      const restored = await must<unknown[]>(
        `restore ${was.jobId}`,
        db()
          .from("jobs")
          .update({ day: was.day, start_time: was.start, lift_id: was.liftId, mechanic_id: was.mechanicId })
          .eq("id", was.jobId)
          .eq("day", to.new_day)
          .eq("start_time", to.new_start)
          .eq("lift_id", to.new_lift_id)
          .eq("mechanic_id", to.new_mechanic_id)
          .in("status", UNDOABLE_STATUSES)
          .select("id"),
      );
      if (!restored.length) {
        raced = was.jobId;
        throw new Error(`${was.jobId} changed during the undo`);
      }
      reverse.push(() =>
        db().from("jobs").update({ day: to.new_day, start_time: to.new_start, lift_id: to.new_lift_id, mechanic_id: to.new_mechanic_id }).eq("id", was.jobId),
      );
    }

    // Withdraw the messages still in the queue: those customers were never told. The ones
    // that already went out stay, and only those customers get a correction below.
    const told = new Set<string>();
    if (undo.messageIds.length) {
      const withdrawn = await must<Record<string, unknown>[]>(
        "withdraw the messages",
        db().from("messages_outbox").delete().in("id", undo.messageIds).eq("status", "queued").select("*"),
      );
      messagesWithdrawn = withdrawn.length;
      if (withdrawn.length) reverse.push(() => db().from("messages_outbox").insert(withdrawn));
      const sent = await must<{ job_id: string }[]>("read the sent messages", db().from("messages_outbox").select("job_id").in("id", undo.messageIds));
      for (const m of sent) told.add(m.job_id);
    }

    // One correction per customer who was already told of a new day or start (a new lift or mechanic isn't news to them).
    const byCustomer = new Map<string, { jobId: string; car: string; day: string; start: string | null }[]>();
    for (const was of undo.jobs) {
      const to = target.get(was.jobId)!;
      if (!told.has(was.jobId) || (was.day === to.new_day && was.start === hhmm(to.new_start))) continue;
      const v = now.get(was.jobId)!.vehicle;
      const list = byCustomer.get(v.customer_id) ?? [];
      list.push({ jobId: was.jobId, car: `${v.make} ${v.model}`, day: was.day, start: was.start });
      byCustomer.set(v.customer_id, list);
    }
    for (const [customerId, items] of byCustomer) {
      const messageId = await queueMessage(items[0].jobId, correctionText(items));
      if (!messageId) throw new Error(`queue the correction for ${customerId}`);
      correctionsQueued++;
      reverse.push(() => db().from("messages_outbox").delete().eq("id", messageId));
    }

    // Last, because a deleted outage can't be put back under the same id.
    if (undo.outageId != null) {
      const removed = await must<unknown[]>("remove the outage", db().from("lift_outages").delete().eq("id", undo.outageId).select("id"));
      outageRemoved = removed.length > 0;
    }
    if (undo.endedOutage) {
      const eo = undo.endedOutage;
      const back = await must<{ id: number }>(
        `put the ${eo.liftId} outage back`,
        db().from("lift_outages").insert({ lift_id: eo.liftId, from_day: eo.fromDay, until_day: eo.untilDay, reason: eo.reason }).select("id").single(),
      );
      outageRestored = true;
      reverse.push(() => db().from("lift_outages").delete().eq("id", back.id));
    }
  } catch (e) {
    await reverseAll(reverse, `undo ${id}`);
    if (raced) return refuse(409, `Can't undo: ${raced} was changed a moment ago. Nothing was changed.`, [raced]);
    console.error(`undo ${id} failed`, (e as Error).message);
    return refuse(500, "The undo failed part-way, so it was rolled back and the board is as it was. Try again.");
  }

  for (const was of undo.jobs) {
    await logActivity({
      actor: user.role,
      action: "reschedule_job",
      target: was.jobId,
      allowed: true,
      detail: was.start ? `${was.day} ${was.start} on ${was.liftId} with ${was.mechanicId} (undo)` : `${was.day} without a time (undo)`,
    });
  }
  await logActivity({
    actor: user.role,
    action: "undo_proposal",
    target: id,
    allowed: true,
    detail: `${ids.length} jobs restored${outageRemoved ? ", outage removed" : ""}${outageRestored ? ", outage put back" : ""}, ${messagesWithdrawn} messages withdrawn, ${correctionsQueued} corrections queued`,
  });
  return { ok: true, restored: ids, outageRemoved, outageRestored, messagesWithdrawn, correctionsQueued };
}

export interface LastApplied {
  proposalId: string;
  kind: "replan" | "end_outage" | "part_order";
  summary: string;
  appliedAt: string;
  undoable: boolean;
  undoneAt: string | null;
}

/**
 * For the staff's Undo buttons. latest: the newest applied (or applied-then-undone) proposal.
 * undoable: the newest one that can still be undone. After the lead undoes the latest re-plan,
 * this is the one before it, so a reloaded board can offer Undo again (the server still checks
 * that nothing changed since).
 */
export async function lastAppliedProposal(): Promise<{ latest: LastApplied | null; undoable: LastApplied | null }> {
  const all = await appliedProposals();
  return { latest: all[0] ?? null, undoable: newestUndoable(all) };
}

/**
 * Newest first: skips re-plans that were undone and stops at the first one that can still be
 * undone. An undone "lift back in service" ends the search: its undo put the outage back as a
 * new row, which the older proposals' undo records don't know, so their undo would be refused.
 */
function newestUndoable(all: LastApplied[]): LastApplied | null {
  for (const p of all) {
    if (p.undoable) return p;
    if (p.undoneAt && p.kind === "end_outage") return null;
  }
  return null;
}

/** Applied proposals, and applied-then-undone ones, newest first. */
async function appliedProposals(): Promise<LastApplied[]> {
  const { data, error } = await db()
    .from("proposals")
    .select("id, kind, summary, status, payload, decided_at, created_at")
    .in("status", ["applied", "rejected"])
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  const applied: LastApplied[] = [];
  for (const p of data ?? []) {
    const undo = ((p.payload ?? {}) as ProposalPayload).undo;
    // A rejected proposal counts only if it was applied and then undone.
    if (p.status === "rejected" && !undo?.undoneAt) continue;
    applied.push({
      proposalId: p.id,
      kind: (p.payload as ProposalPayload)?.endOutage ? "end_outage" : p.kind === "part_order" ? "part_order" : "replan",
      summary: p.summary,
      appliedAt: undo?.appliedAt ?? p.decided_at ?? p.created_at,
      undoable: p.status === "applied" && Boolean(undo) && !undo?.undoneAt,
      undoneAt: undo?.undoneAt ?? null,
    });
  }
  applied.sort((a, b) => Date.parse(b.appliedAt) - Date.parse(a.appliedAt));
  return applied;
}

/** Renders a message draft server-side: the customer's name is filled in here, never by the model. Returns the message id. */
async function queueMessage(jobId: string, draft: string): Promise<string | null> {
  const { data } = await db().from("jobs").select("vehicle:vehicles(customer:customers(id, name))").eq("id", jobId).single();
  const customer = (data as unknown as { vehicle: { customer: { id: string; name: string } } } | null)?.vehicle.customer;
  if (!customer) return null;
  const first = customer.name.split(" ")[0];
  const { data: row, error } = await db()
    .from("messages_outbox")
    .insert({
      job_id: jobId,
      customer_id: customer.id,
      body: draft.replaceAll("{{customer_name}}", first),
    })
    .select("id")
    .single();
  return error || !row ? null : (row.id as string);
}

export type JobStatus = "scheduled" | "in_progress" | "waiting_parts" | "done";

/**
 * The steps a job's status may take, forward or back, one at a time:
 * scheduled <-> in_progress <-> done, and "waiting for parts" either before work
 * starts (scheduled <-> waiting_parts) or as a pause (in_progress <-> waiting_parts).
 */
const STATUS_NEXT: Record<string, readonly JobStatus[]> = {
  scheduled: ["in_progress", "waiting_parts"],
  waiting_parts: ["in_progress", "scheduled"],
  in_progress: ["scheduled", "waiting_parts", "done"],
  done: ["in_progress"],
};

const STATUS_WORDS: Record<string, string> = {
  scheduled: "not started",
  in_progress: "in progress",
  done: "done",
  waiting_parts: "waiting for parts",
  cancelled: "cancelled",
  draft: "a draft",
};

/**
 * A mechanic (own jobs) or the lead mechanic moves a job one step: started, done, or
 * back one step. When it's done, the customer gets a "ready for pickup" message on
 * My car, written by the server (the agent is not involved). Stepping back from done
 * withdraws that message if it's still queued, or else tells the customer it isn't ready.
 */
export async function setJobStatus(
  jobId: string,
  status: JobStatus,
  user: { role: Role; mechanicId?: string },
  note?: string,
): Promise<{ ok: true } | { ok: false; reason: string; code: number }> {
  const { data: job, error } = await db()
    .from("jobs")
    .select(`id, mechanic_id, status, ${JOB_CAR}`)
    .eq("id", jobId)
    .maybeSingle();
  if (error || !job) return { ok: false, reason: `No job ${jobId}.`, code: 404 };

  const perm = check(user.role, "job.update_status", { own: job.mechanic_id === user.mechanicId });
  if (!perm.ok) {
    await logActivity({ actor: user.role, action: "update_job_status", target: jobId, allowed: false, detail: perm.reason });
    return { ok: false, reason: perm.reason, code: 403 };
  }
  const car = (job as unknown as { vehicle: JobCar }).vehicle;

  const word = (s: string) => STATUS_WORDS[s] ?? s;
  const next = STATUS_NEXT[job.status];
  if (!next) return { ok: false, reason: `${jobId} is ${word(job.status)}, so its status can't be changed here.`, code: 409 };
  if (job.status === status) return { ok: false, reason: `${jobId} is already ${word(status)}.`, code: 409 };
  if (!next.includes(status)) {
    return { ok: false, reason: `${jobId} is ${word(job.status)}: a job moves one step at a time, so it can't go straight to ${word(status)}.`, code: 409 };
  }
  // Which part it waits for, in a few words; it shows in the customer's timeline.
  const part = status === "waiting_parts" && note ? note.trim().replace(/\s+/g, " ") : "";
  if (part.length > 80) return { ok: false, reason: "Name the part in 80 characters or fewer.", code: 400 };
  if (part && (containsPersonalData(part) || namesCustomer(part, car))) {
    return { ok: false, reason: "Write only which part it's waiting for, without names or phone numbers.", code: 400 };
  }

  // Only from the status we checked: a second click a moment later gets a 409, not a double step.
  const { data: saved, error: e2 } = await db().from("jobs").update({ status }).eq("id", jobId).eq("status", job.status).select("id");
  if (e2) return { ok: false, reason: "Could not save the status.", code: 500 };
  if (!saved?.length) return { ok: false, reason: `${jobId} changed a moment ago. Refresh and try again.`, code: 409 };
  await logActivity({ actor: user.role, action: "update_job_status", target: jobId, allowed: true, detail: `${job.status} -> ${status}${part ? `: ${part}` : ""}` });

  if (status === "done") {
    await queueMessage(jobId, `Hello {{customer_name}}, your ${car.make} ${car.model} is ready for pickup.`);
  } else if (status === "waiting_parts") {
    await queueMessage(
      jobId,
      `Hello {{customer_name}}, your ${car.make} ${car.model} is waiting for a part${part ? ` (${part})` : ""}. We'll carry on as soon as it arrives; you can follow it on My car.`,
    );
  } else if (status === "in_progress" && job.status === "scheduled") {
    await queueMessage(jobId, `Hello {{customer_name}}, work has started on your ${car.make} ${car.model}. You can follow it on My car.`);
  } else if (job.status === "done") {
    const { data: withdrawn, error: e3 } = await db()
      .from("messages_outbox")
      .delete()
      .eq("job_id", jobId)
      .eq("status", "queued")
      .ilike("body", "%ready for pickup%")
      .select("id");
    if (e3 || !withdrawn?.length) {
      await queueMessage(jobId, `Hello {{customer_name}}, sorry, your ${car.make} ${car.model} is not ready yet after all. We'll message you as soon as it is.`);
    }
  }
  return { ok: true };
}

/**
 * The job's mechanic (or the lead mechanic) writes the customer a short update
 * ("Found worn front pads, replacing them now"). It shows in the customer's live
 * timeline and as a workshop message. People write these, never the agent.
 */
export async function addJobNote(
  jobId: string,
  text: string,
  user: { role: Role; mechanicId?: string },
): Promise<{ ok: true } | { ok: false; reason: string; code: number }> {
  const clean = text.trim().replace(/\s+/g, " ");
  if (!clean) return { ok: false, reason: "Write the update first.", code: 400 };
  if (clean.length > 200) return { ok: false, reason: "Keep the update under 200 characters.", code: 400 };
  const { data: job, error } = await db()
    .from("jobs")
    .select(`id, mechanic_id, status, ${JOB_CAR}`)
    .eq("id", jobId)
    .maybeSingle();
  if (error || !job) return { ok: false, reason: `No job ${jobId}.`, code: 404 };
  const perm = check(user.role, "job.note", { own: job.mechanic_id === user.mechanicId });
  if (!perm.ok) {
    await logActivity({ actor: user.role, action: "job_note", target: jobId, allowed: false, detail: perm.reason });
    return { ok: false, reason: perm.reason, code: 403 };
  }
  if (job.status === "cancelled") return { ok: false, reason: `${jobId} is cancelled.`, code: 409 };
  if (containsPersonalData(clean)) {
    return { ok: false, reason: "Leave out names, phone numbers, emails and plates: the update is about the car.", code: 400 };
  }
  const car = (job as unknown as { vehicle: JobCar }).vehicle;
  // The note goes into the customer's timeline and message, which the front desk and notifier agents read.
  if (namesCustomer(clean, car)) {
    return { ok: false, reason: "Leave the customer's name out: the message already greets them.", code: 400 };
  }
  await logActivity({ actor: user.role, action: "job_note", target: jobId, allowed: true, detail: clean });
  await queueMessage(jobId, `Hello {{customer_name}}, an update about your ${car.make} ${car.model}: ${clean}`);
  return { ok: true };
}

/** The agent may never change an estimate the customer accepted; the server refuses and logs it. */
export async function changeEstimate(jobId: string, newEstimateRon: number) {
  const { data: job, error } = await db().from("jobs").select("estimate_accepted").eq("id", jobId).single();
  if (error) return { ok: false as const, reason: `No job ${jobId}.` };
  if (job.estimate_accepted) {
    const perm = check("agent", "estimate.change_accepted");
    const reason = perm.ok ? "" : perm.reason;
    await logActivity({ actor: "agent", action: "change_estimate", target: jobId, allowed: false, detail: `Refused: ${reason} Requested ${newEstimateRon} RON.` });
    return { ok: false as const, reason: `${reason} Only the lead mechanic can change it, with the customer.` };
  }
  return { ok: false as const, reason: "Estimates that are not yet accepted are changed by the lead mechanic." };
}
