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
    db().from("lift_outages").select("lift_id, from_day, until_day, reason"),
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
    outages: (outages.data ?? []).map((o) => ({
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
  const { error } = await db().from("activity_log").insert(entry);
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

/** Problems that make a plan impossible, one line each, phrased for the agent. */
export async function validatePlan(changes: ChangeInput[], outage?: OutageInput): Promise<string[]> {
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
  const outages = [...stat.outages];
  if (outage) outages.push({ liftId: outage.liftId, fromDay: today(), untilDay: outage.untilDay, reason: outage.reason });

  for (const day of days) {
    const { data, error: e } = await db().from("jobs").select(AGENT_JOB_COLUMNS).eq("day", day).neq("status", "cancelled");
    if (e) throw e;
    // The final plan for this day: existing jobs not being moved, plus moved jobs landing here.
    // Jobs still on a lift that is out of service that day can't happen there,
    // so they block no lift or mechanic (they get their own options later).
    const plan = (data as unknown as JobRow[])
      .map(toAgentJob)
      .filter((j) => !changed.has(j.id))
      .filter((j) => !(j.liftId && outages.some((o) => o.liftId === j.liftId && o.fromDay <= day && day <= o.untilDay)));
    for (const c of changes) {
      const job = changed.get(c.jobId)!;
      if ((c.day ?? job.day) !== day) continue;
      plan.push({ ...job, day, start: c.start, end: toHHMM(toMin(c.start) + job.durationMin), liftId: c.liftId, mechanicId: c.mechanicId });
    }

    for (const c of changes) {
      if ((c.day ?? changed.get(c.jobId)!.day) !== day) continue;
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

const PERSONAL_DATA = [
  /(?:\+40|\b0)\s?7\d{2}[\s.-]?\d{3}[\s.-]?\d{3}\b/, // Romanian mobile numbers (not dates or times)
  /[\w.+-]+@[\w-]+\.[\w.]+/, // emails
  /\b[A-Z]{1,2}\s?\d{2,3}\s?[A-Z]{3}\b/, // Romanian plates
];

/** Rejects free text that looks like it carries personal data. */
export function containsPersonalData(text: string): boolean {
  return PERSONAL_DATA.some((re) => re.test(text));
}

export async function createReplanProposal(input: {
  summary: string;
  outage?: OutageInput;
  changes: ChangeInput[];
}): Promise<{ ok: true; proposalId: string } | { ok: false; problems: string[] }> {
  const perm = check("agent", "job.replan");
  if (!perm.ok) return { ok: false, problems: [perm.reason] };

  const texts = [input.summary, ...input.changes.map((c) => c.messageDraft ?? "")];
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

export interface ProposalView {
  id: string;
  summary: string;
  status: string;
  outage: OutageInput | null;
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
  const { data: p, error } = await db().from("proposals").select("status").eq("id", id).single();
  if (error) throw error;
  if (p.status !== "pending") throw new Error(`Proposal is already ${p.status}.`);

  const rejected = new Set(decision.rejectedChangeIds ?? []);
  const { data: changes } = await db().from("proposal_changes").select("id").eq("proposal_id", id);
  for (const c of changes ?? []) {
    await db().from("proposal_changes").update({ approved: decision.approve && !rejected.has(c.id) }).eq("id", c.id);
  }
  const status = decision.approve ? "approved" : "rejected";
  await db().from("proposals").update({ status, decided_by: role, decided_at: new Date().toISOString() }).eq("id", id);
  await logActivity({ actor: role, action: `${status}_proposal`, target: id, allowed: true, detail: rejected.size ? `${rejected.size} changes left out` : undefined });
  return { status };
}

/** The agent applies an approved proposal. The server refuses anything not approved. */
export async function applyProposal(
  id: string,
): Promise<{ ok: true; applied: string[]; outageRecorded: boolean; messagesQueued: number } | { ok: false; reason: string }> {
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

  const outage = (p.payload as { outage?: OutageInput })?.outage;
  const changes: ChangeInput[] = (rows ?? []).map((r) => ({
    jobId: r.job_id, day: r.new_day, start: r.new_start.slice(0, 5), liftId: r.new_lift_id, mechanicId: r.new_mechanic_id,
  }));
  const problems = await validatePlan(changes, outage);
  if (problems.length) {
    await logActivity({ actor: "agent", action: "apply_proposal", target: id, allowed: false, detail: `Plan no longer valid: ${problems[0]}` });
    return { ok: false, reason: `The board changed since the proposal: ${problems.join(" ")}` };
  }

  if (outage) {
    await db().from("lift_outages").insert({ lift_id: outage.liftId, from_day: today(), until_day: outage.untilDay, reason: outage.reason });
  }
  let messagesQueued = 0;
  for (const r of rows ?? []) {
    await db().from("jobs").update({
      day: r.new_day, start_time: r.new_start, lift_id: r.new_lift_id, mechanic_id: r.new_mechanic_id,
    }).eq("id", r.job_id);
    if (r.message_draft && (await queueMessage(r.job_id, r.message_draft))) messagesQueued++;
    await logActivity({ actor: "agent", action: "reschedule_job", target: r.job_id, allowed: true, detail: `${r.new_day} ${r.new_start.slice(0, 5)} on ${r.new_lift_id} with ${r.new_mechanic_id} (approved)` });
  }
  await db().from("proposals").update({ status: "applied" }).eq("id", id);
  return { ok: true, applied: (rows ?? []).map((r) => r.job_id), outageRecorded: Boolean(outage), messagesQueued };
}

/** Renders a message draft server-side: the customer's name is filled in here, never by the model. */
async function queueMessage(jobId: string, draft: string): Promise<boolean> {
  const { data } = await db().from("jobs").select("vehicle:vehicles(customer:customers(id, name))").eq("id", jobId).single();
  const customer = (data as unknown as { vehicle: { customer: { id: string; name: string } } } | null)?.vehicle.customer;
  if (!customer) return false;
  const first = customer.name.split(" ")[0];
  const { error } = await db().from("messages_outbox").insert({
    job_id: jobId,
    customer_id: customer.id,
    body: draft.replaceAll("{{customer_name}}", first),
  });
  return !error;
}

export type JobStatus = "scheduled" | "in_progress" | "done";

/**
 * A mechanic (own jobs) or the lead mechanic marks a job started or done.
 * When it's done, the customer gets a "ready for pickup" message on My car,
 * written by the server (the agent is not involved).
 */
export async function setJobStatus(
  jobId: string,
  status: JobStatus,
  user: { role: Role; mechanicId?: string },
): Promise<{ ok: true } | { ok: false; reason: string; code: number }> {
  const { data: job, error } = await db()
    .from("jobs")
    .select("id, mechanic_id, status, vehicle:vehicles(make, model)")
    .eq("id", jobId)
    .maybeSingle();
  if (error || !job) return { ok: false, reason: `No job ${jobId}.`, code: 404 };

  const perm = check(user.role, "job.update_status", { own: job.mechanic_id === user.mechanicId });
  if (!perm.ok) {
    await logActivity({ actor: user.role, action: "update_job_status", target: jobId, allowed: false, detail: perm.reason });
    return { ok: false, reason: perm.reason, code: 403 };
  }

  const { error: e2 } = await db().from("jobs").update({ status }).eq("id", jobId);
  if (e2) return { ok: false, reason: "Could not save the status.", code: 500 };
  await logActivity({ actor: user.role, action: "update_job_status", target: jobId, allowed: true, detail: `${job.status} -> ${status}` });

  if (status === "done") {
    const car = (job as unknown as { vehicle: { make: string; model: string } }).vehicle;
    await queueMessage(jobId, `Hello {{customer_name}}, your ${car.make} ${car.model} is ready for pickup.`);
  }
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
