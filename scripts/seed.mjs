// Loads supabase/seed.json into Supabase, putting every job on today's date.
// Also the demo reset: it wipes proposals, messages, outages and the activity log.
//
//   npm run seed
//
// Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local.
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

// Accept the project URL with or without a trailing /rest/v1/.
const url = process.env.SUPABASE_URL?.trim().replace(/\/rest\/v1\/?$/, "").replace(/\/$/, "");
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const seed = JSON.parse(await readFile(new URL("../supabase/seed.json", import.meta.url), "utf8"));
// The saved suggestions for the mechanic on J-102, so the demo needs no model call for them.
const demoBrief = JSON.parse(await readFile(new URL("../src/data/demo-brief-J-102.json", import.meta.url), "utf8"));
const day = process.argv[2] ?? new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest" }).format(new Date());

// A believable history for the live timeline: each job was booked online a few
// days ago, and the jobs waiting for parts were marked so yesterday evening.
// Times are Romanian local time (UTC+2 in December).
function seedHistory(jobs, parts, day) {
  const back = (n) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
  const at = (n, hhmm) => new Date(`${back(n)}T${hhmm}:00+02:00`).toISOString();
  const times = ["18:42", "09:15", "20:07", "12:31"];
  const partName = (id) => parts.find((p) => p.id === id)?.name.split(",")[0].replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase()) ?? "a part";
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

async function run(label, promise) {
  const { error } = await promise;
  if (error) {
    console.error(`${label}: ${error.message}`);
    process.exit(1);
  }
}

// Children first, then parents.
for (const t of ["activity_log", "messages_outbox", "proposal_changes", "proposals", "lift_outages"]) {
  await run(`clear ${t}`, db.from(t).delete().not("id", "is", null));
}
for (const t of ["jobs", "parts", "vehicles", "customers", "mechanics", "lifts"]) {
  await run(`clear ${t}`, db.from(t).delete().neq("id", ""));
}

await run("lifts", db.from("lifts").insert(seed.lifts.map(({ id, name, kind }) => ({ id, name, kind }))));
await run("mechanics", db.from("mechanics").insert(seed.mechanics.map((m) => ({
  id: m.id, name: m.name, skills: m.skills, shift_start: m.shiftStart, shift_end: m.shiftEnd,
}))));
await run("customers", db.from("customers").insert(seed.customers));
await run("vehicles", db.from("vehicles").insert(seed.vehicles.map((v) => ({
  id: v.id, customer_id: v.customerId, make: v.make, model: v.model, year: v.year, plate: v.plate,
}))));
await run("parts", db.from("parts").insert(seed.parts.map((p) => ({
  id: p.id, name: p.name, fits: p.fits, stock: p.stock, price_ron: p.priceRon,
}))));
await run("jobs", db.from("jobs").insert(seed.jobs.map((j) => ({
  id: j.id, vehicle_id: j.vehicleId, work: j.work, skill: j.skill, needs_lift_kind: j.needsLiftKind,
  duration_min: j.durationMin, day, start_time: j.start, lift_id: j.liftId, mechanic_id: j.mechanicId,
  part_ids: j.partIds, estimate_ron: j.estimateRon, estimate_accepted: j.estimateAccepted, status: j.status,
}))));
await run("history", db.from("activity_log").insert(seedHistory(seed.jobs, seed.parts, day)));
// mechanicBrief() returns the newest "mechanic_brief" row for a job, so J-102's answers instantly.
await run("brief", db.from("activity_log").insert({
  actor: "agent", action: "mechanic_brief", target: demoBrief.jobId, allowed: true,
  detail: JSON.stringify({ ...demoBrief, generatedAt: new Date().toISOString() }),
}));
await run("log", db.from("activity_log").insert({ actor: "system", action: "seed", allowed: true, detail: `Demo day ${day} loaded` }));

console.log(`Seeded ${seed.jobs.length} jobs on ${day}.`);
