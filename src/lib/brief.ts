import "server-only";
import { briefFromSymptoms, type BriefDraft } from "./ai";
import { db } from "./db";
import { containsPersonalData, logActivity, today } from "./workshop";

// Suggestions for the MECHANIC when the front desk sends a problem to them:
// likely causes, what to check first, parts to have ready, who is best suited.
// The customer never sees this, and the front-desk agent never receives it, so
// the "no diagnosis for the customer" rule still holds. Stored in the activity
// log (action "mechanic_brief", detail = JSON) so it's instant the second time.

export interface MechanicBrief {
  jobId: string;
  vehicle: string;
  symptoms: string;
  /** The front desk's clarifying questions and the customer's answers (empty when it asked none; missing in older briefs). */
  customerAnswers?: { question: string; answer: string }[];
  generatedAt: string;
  possibleCauses: BriefDraft["possibleCauses"];
  checks: BriefDraft["checks"];
  partsToHaveReady: { partId: string; name: string; stock: number }[];
  suggestedSkill: string;
  suggestedMechanic: { id: string; name: string } | null;
  safety: string | null;
}

type JobRow = {
  id: string;
  work: string;
  skill: string;
  day: string;
  mechanic_id: string | null;
  status: string;
  vehicle: { make: string; model: string; year: number };
};

const symptomsOf = (work: string) => work.replace(/^Diagnostic:\s*/i, "").trim();

/** The activity-log row the bookings route writes: the customer's whole description and their answers. */
export const BOOKING_REQUEST_ACTION = "booking_request";
type BookingRequest = { symptoms: string | null; answers: { question: string; answer: string }[] };

async function bookingRequest(jobId: string): Promise<BookingRequest | null> {
  const { data } = await db()
    .from("activity_log")
    .select("detail")
    .eq("action", BOOKING_REQUEST_ACTION)
    .eq("target", jobId)
    .order("id", { ascending: false })
    .limit(1);
  try {
    const r = data?.[0]?.detail ? (JSON.parse(data[0].detail) as Partial<BookingRequest>) : null;
    if (!r) return null;
    const answers = Array.isArray(r.answers)
      ? r.answers.filter(
          (a) => typeof a?.question === "string" && typeof a?.answer === "string" && !containsPersonalData(`${a.question} ${a.answer}`),
        )
      : [];
    return { symptoms: typeof r.symptoms === "string" && r.symptoms.trim() ? r.symptoms.trim() : null, answers };
  } catch {
    return null;
  }
}

async function loadJob(jobId: string): Promise<JobRow | null> {
  const { data, error } = await db()
    .from("jobs")
    .select("id, work, skill, day, mechanic_id, status, vehicle:vehicles(make, model, year)")
    .eq("id", jobId)
    .maybeSingle();
  if (error) throw error;
  return (data as unknown as JobRow) ?? null;
}

async function saved(jobId: string): Promise<MechanicBrief | null> {
  const { data } = await db()
    .from("activity_log")
    .select("detail")
    .eq("action", "mechanic_brief")
    .eq("target", jobId)
    .order("id", { ascending: false })
    .limit(1);
  try {
    return data?.[0]?.detail ? (JSON.parse(data[0].detail) as MechanicBrief) : null;
  } catch {
    return null;
  }
}

/** The brief for a job: the saved one, or a new one (a few seconds). Staff only; callers check. */
export async function mechanicBrief(jobId: string, opts: { fresh?: boolean } = {}): Promise<MechanicBrief | { error: string }> {
  const job = await loadJob(jobId);
  if (!job) return { error: `No job ${jobId}.` };
  if (!opts.fresh) {
    const s = await saved(jobId);
    if (s) return s;
  }
  // The whole description when the booking saved it; else the job title (cut at ~110 characters).
  const request = await bookingRequest(jobId);
  const symptoms = request?.symptoms ?? symptomsOf(job.work);
  const customerAnswers = request?.answers ?? [];
  // The bookings route writes "customer request (details withheld)" when the customer's text had
  // personal data or was empty: there's nothing to go on, so no suggestions are invented from it.
  if (!symptoms || /details withheld/i.test(symptoms) || containsPersonalData(symptoms))
    return { error: `${jobId} has no description the agent may read.` };
  const vehicle = `${job.vehicle.make} ${job.vehicle.model} ${job.vehicle.year}`;

  const [{ data: mechanics }, { data: parts }, { data: dayJobs }] = await Promise.all([
    db().from("mechanics").select("id, name, skills"),
    db().from("parts").select("id, name, fits, stock"),
    db().from("jobs").select("mechanic_id, duration_min").eq("day", job.day < today() ? today() : job.day).neq("status", "cancelled"),
  ]);
  const skills = [...new Set((mechanics ?? []).flatMap((m) => m.skills as string[]))];

  // Only the symptoms and the car's make, model and year leave the server.
  const draft = await briefFromSymptoms({ symptoms, answers: customerAnswers, vehicle, skills });
  if (!draft) return { error: "Couldn't write suggestions right now." };

  // Parts: only ones we stock that fit this car, matched by the words the model gave.
  const fitsCar = (fits: string[]) => !fits.length || fits.some((f) => `${job.vehicle.make} ${job.vehicle.model}`.toLowerCase().includes(f.toLowerCase()));
  // A part matches a hint only if its name has every word of the hint ("EGR valve" must not match "Tyre valves").
  const STOP = new Set(["and", "for", "the", "set", "kit", "pair", "new", "front", "rear"]);
  const hints = draft.partHints
    .map((h) => h.toLowerCase().split(/[^a-zăâîșț0-9]+/).filter((w) => w.length >= 3 && !STOP.has(w)).map((w) => w.replace(/(es|s)$/, "")))
    .filter((ws) => ws.length > 0);
  const matchesHint = (name: string) => hints.some((ws) => ws.every((w) => name.toLowerCase().includes(w)));
  const partsToHaveReady = (parts ?? [])
    .filter((p) => fitsCar(p.fits as string[]) && matchesHint(p.name as string))
    .slice(0, 4)
    .map((p) => ({ partId: p.id as string, name: p.name as string, stock: p.stock as number }));

  // Mechanic: the assigned one if they have the skill, else the least busy one who has it.
  const load = new Map<string, number>();
  for (const j of dayJobs ?? []) if (j.mechanic_id) load.set(j.mechanic_id, (load.get(j.mechanic_id) ?? 0) + j.duration_min);
  const able = (mechanics ?? []).filter((m) => (m.skills as string[]).includes(draft.suggestedSkill));
  const pick =
    able.find((m) => m.id === job.mechanic_id) ?? able.sort((a, b) => (load.get(a.id) ?? 0) - (load.get(b.id) ?? 0))[0] ?? null;

  const brief: MechanicBrief = {
    jobId,
    vehicle,
    symptoms,
    customerAnswers,
    generatedAt: new Date().toISOString(),
    possibleCauses: draft.possibleCauses,
    checks: draft.checks,
    partsToHaveReady,
    suggestedSkill: draft.suggestedSkill,
    suggestedMechanic: pick ? { id: pick.id, name: pick.name } : null,
    safety: draft.safety,
  };
  await logActivity({ actor: "agent", action: "mechanic_brief", target: jobId, allowed: true, detail: JSON.stringify(brief) });
  return brief;
}
