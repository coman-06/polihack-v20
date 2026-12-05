import "server-only";
import seed from "../../supabase/seed.json";
import demoBrief from "../data/demo-brief-J-102.json";
import { db } from "./db";
import { today } from "./workshop";

// The same reset as `npm run seed` (scripts/seed.mjs), callable from the app
// so the lead mechanic can restart the demo without a terminal. Every job
// lands on today's date; proposals, messages, outages and the log are wiped.

async function run(label: string, promise: PromiseLike<{ error: { message: string } | null }>) {
  const { error } = await promise;
  if (error) throw new Error(`${label}: ${error.message}`);
}

// A believable history for the live timeline: each job was booked online a few
// days ago, and the jobs waiting for parts were marked so yesterday evening.
// Times are Romanian local time (UTC+2 in December).
function seedHistory(jobs: typeof seed.jobs, parts: typeof seed.parts, day: string) {
  const back = (n: number) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
  const at = (n: number, hhmm: string) => new Date(`${back(n)}T${hhmm}:00+02:00`).toISOString();
  const times = ["18:42", "09:15", "20:07", "12:31"];
  const partName = (id: string | undefined) => parts.find((p) => p.id === id)?.name.split(",")[0].replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase()) ?? "a part";
  const rows = jobs.map((j, i) => ({
    at: at(2 + (i % 4), times[i % 4]), actor: "customer", action: "book_job", target: j.id, allowed: true,
    detail: `on ${day} ${j.start} (booked online)`,
  }));
  for (const j of jobs.filter((j) => j.status === "waiting_parts")) {
    rows.push({
      at: at(1, "17:20"), actor: "mechanic", action: "update_job_status", target: j.id, allowed: true,
      detail: `scheduled -> waiting_parts: ${partName(j.partIds[0])}`,
    });
  }
  return rows;
}

export async function resetDemoData(day = today()): Promise<{ day: string; jobs: number }> {
  // Children first, then parents.
  for (const t of ["activity_log", "messages_outbox", "proposal_changes", "proposals", "lift_outages"]) {
    await run(`clear ${t}`, db().from(t).delete().not("id", "is", null));
  }
  for (const t of ["jobs", "parts", "vehicles", "customers", "mechanics", "lifts"]) {
    await run(`clear ${t}`, db().from(t).delete().neq("id", ""));
  }

  await run("lifts", db().from("lifts").insert(seed.lifts.map(({ id, name, kind }) => ({ id, name, kind }))));
  await run(
    "mechanics",
    db().from("mechanics").insert(
      seed.mechanics.map((m) => ({ id: m.id, name: m.name, skills: m.skills, shift_start: m.shiftStart, shift_end: m.shiftEnd })),
    ),
  );
  await run("customers", db().from("customers").insert(seed.customers));
  await run(
    "vehicles",
    db().from("vehicles").insert(
      seed.vehicles.map((v) => ({ id: v.id, customer_id: v.customerId, make: v.make, model: v.model, year: v.year, plate: v.plate })),
    ),
  );
  await run(
    "parts",
    db().from("parts").insert(seed.parts.map((p) => ({ id: p.id, name: p.name, fits: p.fits, stock: p.stock, price_ron: p.priceRon }))),
  );
  await run(
    "jobs",
    db().from("jobs").insert(
      seed.jobs.map((j) => ({
        id: j.id,
        vehicle_id: j.vehicleId,
        work: j.work,
        skill: j.skill,
        needs_lift_kind: j.needsLiftKind,
        duration_min: j.durationMin,
        day,
        start_time: j.start,
        lift_id: j.liftId,
        mechanic_id: j.mechanicId,
        part_ids: j.partIds,
        estimate_ron: j.estimateRon,
        estimate_accepted: j.estimateAccepted,
        status: j.status,
      })),
    ),
  );
  await run("history", db().from("activity_log").insert(seedHistory(seed.jobs, seed.parts, day)));
  // The saved suggestions for the mechanic on J-102: mechanicBrief() returns the newest
  // "mechanic_brief" row for a job, so the demo needs no model call for them.
  await run(
    "brief",
    db().from("activity_log").insert({
      actor: "agent",
      action: "mechanic_brief",
      target: demoBrief.jobId,
      allowed: true,
      detail: JSON.stringify({ ...demoBrief, generatedAt: new Date().toISOString() }),
    }),
  );
  return { day, jobs: seed.jobs.length };
}
