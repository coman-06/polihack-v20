import { after, NextResponse } from "next/server";
import { z } from "zod";
import { check } from "@/lib/capabilities";
import { catalogEntry, DIAGNOSTIC_ID } from "@/lib/catalog";
import { db } from "@/lib/db";
import { clashesWith, customerBookings } from "@/lib/mycar";
import { currentUser } from "@/lib/session";
import { slotAt } from "@/lib/slots";
import { BOOKING_REQUEST_ACTION, mechanicBrief } from "@/lib/brief";
import { partsReport } from "@/lib/parts";
import { createUndoToken } from "@/lib/undo-token";
import { containsPersonalData, logActivity, mentionsCustomer } from "@/lib/workshop";

const Body = z.object({
  catalogId: z.string(),
  vehicleId: z.string(),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start: z.string().regex(/^\d{2}:\d{2}$/),
  symptoms: z.string().max(600).optional(),
  // The front desk's clarifying questions (at most 2) and the customer's answers, for the mechanic.
  clarifications: z
    .array(z.object({ question: z.string().trim().min(1).max(300), answer: z.string().trim().min(1).max(300) }))
    .max(2)
    .optional(),
});

/**
 * The job's title on the board, My car and the status card: "Diagnostic: " and the problem in the
 * customer's words, tidied. A closing question ("what is it?", "ce poate fi?") is dropped, the first
 * letter is capitalised and it is cut at a word near 110 characters. The brief reads the symptoms back
 * from after the prefix, so the prefix stays.
 */
function diagnosticTitle(symptoms: string | undefined, personal: (text: string) => boolean) {
  if (!symptoms || personal(symptoms)) return "Diagnostic: customer request (details withheld)";
  let text = symptoms.replace(/\s+/g, " ").trim();
  // A short question that ends the text as its own sentence (after a dot, colon or dash) adds
  // nothing for the mechanic. After a comma it is the symptom itself: "When I brake, why does it squeal?"
  // Punctuation must be followed by a space and a hyphen preceded by one, so "check-engine light?"
  // and "2.5 thousand rpm?" are not cut at the hyphen or the decimal point.
  const parts = text.match(/^(.*\S)\s*(?:[.;:!?]+\s+|\s+[–—-]+\s*|[–—]+\s*)([^,.;:!?–—-]+\?+)\s*$/u);
  if (parts && parts[2].trim().split(/\s+/).length <= 6) text = parts[1];
  text = text.replace(/[\s,.;:–—-]+$/u, "");
  if (text.length > 110) text = `${text.slice(0, 110).replace(/\s+\S*$/u, "")}…`;
  if (!text) return "Diagnostic: customer request";
  return `Diagnostic: ${text[0].toLocaleUpperCase("ro-RO")}${text.slice(1)}`;
}

/**
 * Whether the customer's words carry personal data: any phone, email or plate, or their own name,
 * phone, email or plates. If those can't be read, every text counts as personal (withheld).
 */
async function personalDataCheck(customerId: string): Promise<(text: string) => boolean> {
  const [me, cars] = await Promise.all([
    db().from("customers").select("name, phone, email").eq("id", customerId).maybeSingle(),
    db().from("vehicles").select("plate").eq("customer_id", customerId),
  ]);
  if (me.error || cars.error || !me.data) return () => true;
  const details = { name: me.data.name ?? "", phone: me.data.phone, email: me.data.email, plates: (cars.data ?? []).map((v) => v.plate) };
  return (text) => containsPersonalData(text) || mentionsCustomer(text, details);
}

// A customer confirms a booking with their own click. The agent cannot call this:
// it has no booking tool, and this route only accepts a signed-in customer's session.
export async function POST(request: Request) {
  const user = await currentUser();
  if (user?.role !== "customer" || !user.customerId) {
    return NextResponse.json({ error: "Sign in as a customer to book" }, { status: 401 });
  }
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid booking" }, { status: 400 });
  const { catalogId, vehicleId, day, start, symptoms, clarifications } = parsed.data;

  const entry = catalogEntry(catalogId);
  if (!entry) return NextResponse.json({ error: "Unknown service" }, { status: 400 });
  const isDiag = entry.id === DIAGNOSTIC_ID;
  const perm = check("customer", isDiag ? "booking.diagnostic" : "booking.simple", { own: true });
  if (!perm.ok) return NextResponse.json({ error: perm.reason }, { status: 403 });

  // The car must belong to this customer.
  const { data: car } = await db().from("vehicles").select("id").eq("id", vehicleId).eq("customer_id", user.customerId).maybeSingle();
  if (!car) {
    await logActivity({ actor: "customer", action: "book_job", target: vehicleId, allowed: false, detail: "Refused: not the customer's car" });
    return NextResponse.json({ error: "That car isn't on your account" }, { status: 403 });
  }

  // Re-check the slot: the board may have changed since the agent offered it.
  const slot = await slotAt(entry, day, start);
  if (!slot) return NextResponse.json({ error: "That time was just taken. Ask for another slot." }, { status: 409 });

  // The customer's own bookings: the car can't be at two jobs at once.
  if (clashesWith(await customerBookings(user.customerId), { day, start, end: slot.end }))
    return NextResponse.json({ error: "You already have a booking at that time. Pick another time." }, { status: 409 });

  const personal = isDiag ? await personalDataCheck(user.customerId) : containsPersonalData;
  const jobId = `J-${Math.floor(200 + Math.random() * 799)}${Math.floor(Math.random() * 10)}`;
  const { error } = await db().from("jobs").insert({
    id: jobId,
    vehicle_id: vehicleId,
    // Agents read job descriptions, so customer text with personal data is never stored there.
    work: isDiag ? diagnosticTitle(symptoms, personal) : entry.name,
    skill: entry.skill,
    needs_lift_kind: entry.needsLiftKind,
    duration_min: entry.durationMin,
    day,
    start_time: start,
    lift_id: slot.liftId,
    mechanic_id: slot.mechanicId,
    part_ids: [],
    estimate_ron: entry.priceMaxRon,
    estimate_accepted: isDiag, // a diagnostic has a fixed price the customer just accepted
    status: "scheduled",
  });
  if (error) return NextResponse.json({ error: "Could not save the booking, try again" }, { status: 500 });

  await logActivity({ actor: "customer", action: "book_job", target: jobId, allowed: true, detail: `${entry.id} on ${day} ${start} (confirmed by the customer)` });
  // Undoing a booking cancels it, as long as it still looks like this.
  const undoToken = createUndoToken({
    customerId: user.customerId,
    jobId,
    kind: "book",
    before: null,
    after: { day, start, liftId: slot.liftId, mechanicId: slot.mechanicId, status: "scheduled" },
  });
  if (isDiag) {
    // What the customer told the front desk, whole (the title is cut at ~110 characters), with the
    // answers to its questions: the mechanic's brief reads it. Nothing with personal data is kept.
    const answers = (clarifications ?? []).filter((c) => !personal(`${c.question} ${c.answer}`));
    const words = symptoms && !personal(symptoms) ? symptoms.replace(/\s+/g, " ").trim() : null;
    if (words || answers.length)
      await logActivity({ actor: "agent", action: BOOKING_REQUEST_ACTION, target: jobId, allowed: true, detail: JSON.stringify({ symptoms: words, answers }) });
  }
  // Ready before anyone opens the job (staff only; never sent back here): the mechanic's suggestions for a
  // diagnostic, the parts report (stock and where to buy) for any other job.
  after(() =>
    (isDiag ? mechanicBrief(jobId) : partsReport(jobId)).then(() => undefined, (e) => console.error(isDiag ? "brief failed" : "parts report failed", e)),
  );
  return NextResponse.json({ booked: true, jobId, service: entry.name, day, start, end: slot.end, undoToken });
}
