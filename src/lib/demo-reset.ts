import "server-only";
import seed from "../../supabase/seed.json";
import { db } from "./db";
import { today } from "./workshop";

// The same reset as `npm run seed` (scripts/seed.mjs), callable from the app
// so the lead mechanic can restart the demo without a terminal. Every job
// lands on today's date; proposals, messages, outages and the log are wiped.

async function run(label: string, promise: PromiseLike<{ error: { message: string } | null }>) {
  const { error } = await promise;
  if (error) throw new Error(`${label}: ${error.message}`);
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
  return { day, jobs: seed.jobs.length };
}
