import "server-only";
import { check } from "./capabilities";
import { db } from "./db";
import type { JobPlacement } from "./undo-token";
import { today, toHHMM, toMin } from "./workshop";

// A customer's own bookings and the workshop's messages to them. Always scoped
// by the customer id from the signed session, never by an id the model passes.

export interface CustomerBooking {
  jobId: string;
  vehicleId: string;
  car: string;
  service: string;
  day: string;
  start: string | null;
  end: string | null;
  status: string;
  estimateRon: number;
  estimateAccepted: boolean;
  skill: string;
  needsLiftKind: string;
  durationMin: number;
  liftId: string | null;
  mechanicId: string | null;
  /** Paid online (a pay_online entry in the activity log). */
  paid: boolean;
}

type Row = {
  id: string;
  vehicle_id: string;
  work: string;
  day: string;
  start_time: string | null;
  duration_min: number;
  status: string;
  estimate_ron: number;
  estimate_accepted: boolean;
  skill: string;
  needs_lift_kind: string;
  lift_id: string | null;
  mechanic_id: string | null;
  vehicle: { make: string; model: string; year: number; customer_id: string };
};

/** True if a time overlaps one of these bookings: a customer can't bring a car to two jobs at once. */
export function clashesWith(
  bookings: Pick<CustomerBooking, "jobId" | "day" | "start" | "end">[],
  slot: { day: string; start: string; end: string },
  excludeJobId?: string,
) {
  return bookings.some(
    (b) =>
      b.jobId !== excludeJobId &&
      b.day === slot.day &&
      b.start !== null &&
      b.end !== null &&
      toMin(slot.start) < toMin(b.end) &&
      toMin(b.start) < toMin(slot.end),
  );
}

/** Upcoming (today onward) bookings for this customer's cars, cancelled ones left out. */
export async function customerBookings(customerId: string): Promise<CustomerBooking[]> {
  const { data, error } = await db()
    .from("jobs")
    .select("id, vehicle_id, work, day, start_time, duration_min, status, estimate_ron, estimate_accepted, skill, needs_lift_kind, lift_id, mechanic_id, vehicle:vehicles!inner(make, model, year, customer_id)")
    .eq("vehicle.customer_id", customerId)
    .gte("day", today())
    .neq("status", "cancelled")
    .order("day")
    .order("start_time");
  if (error) throw error;
  const rows = data as unknown as Row[];
  const paid = await paidJobs(rows.filter((r) => r.status === "done").map((r) => r.id));
  return rows.map((r) => {
    const start = r.start_time?.slice(0, 5) ?? null;
    return {
      jobId: r.id,
      vehicleId: r.vehicle_id,
      car: `${r.vehicle.make} ${r.vehicle.model} ${r.vehicle.year}`,
      service: r.work,
      day: r.day,
      start,
      end: start ? toHHMM(toMin(start) + r.duration_min) : null,
      status: r.status,
      estimateRon: Number(r.estimate_ron),
      estimateAccepted: r.estimate_accepted,
      skill: r.skill,
      needsLiftKind: r.needs_lift_kind,
      durationMin: r.duration_min,
      liftId: r.lift_id,
      mechanicId: r.mechanic_id,
      paid: paid.has(r.id),
    };
  });
}

/** Which of these jobs were paid online. The demo payment lives in the activity log (no schema change). */
async function paidJobs(jobIds: string[]): Promise<Set<string>> {
  if (jobIds.length === 0) return new Set();
  const { data, error } = await db()
    .from("activity_log")
    .select("target")
    .eq("action", "pay_online")
    .eq("allowed", true)
    .in("target", jobIds);
  if (error) {
    console.error("paidJobs:", error.message);
    return new Set();
  }
  return new Set((data ?? []).map((r) => r.target as string));
}

/** One of this customer's bookings, or null if it isn't theirs. */
export async function customerBooking(customerId: string, jobId: string) {
  return (await customerBookings(customerId)).find((b) => b.jobId === jobId) ?? null;
}

/** Where a booking is and its status, as an undo token records it. */
export const placementOf = (b: Pick<CustomerBooking, "day" | "start" | "liftId" | "mechanicId" | "status">): JobPlacement => ({
  day: b.day,
  start: b.start,
  liftId: b.liftId,
  mechanicId: b.mechanicId,
  status: b.status,
});

/**
 * One of this customer's jobs whatever its status or day (undo needs cancelled
 * ones too). "missing": no such job; "not_yours": another customer's job.
 */
export async function ownedJob(
  customerId: string,
  jobId: string,
): Promise<{ job: JobPlacement & { jobId: string; durationMin: number } } | { job: null; why: "missing" | "not_yours" }> {
  const { data, error } = await db()
    .from("jobs")
    .select("id, day, start_time, duration_min, lift_id, mechanic_id, status, vehicle:vehicles!inner(customer_id)")
    .eq("id", jobId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return { job: null, why: "missing" };
  const r = data as unknown as {
    id: string;
    day: string;
    start_time: string | null;
    duration_min: number;
    lift_id: string | null;
    mechanic_id: string | null;
    status: string;
    vehicle: { customer_id: string };
  };
  if (r.vehicle.customer_id !== customerId) return { job: null, why: "not_yours" };
  return {
    job: {
      jobId: r.id,
      day: r.day,
      start: r.start_time?.slice(0, 5) ?? null,
      liftId: r.lift_id,
      mechanicId: r.mechanic_id,
      status: r.status,
      durationMin: r.duration_min,
    },
  };
}

/**
 * A customer may move or cancel a booking until work on it starts (capabilities.ts
 * decides who). `started` comes from the timeline: a job paused for a part after
 * work began is "waiting_parts" too, but the car is already in the workshop.
 */
export function bookingActions(status: string, started = false, paid = false, estimateRon = 1) {
  const open = !started && (status === "scheduled" || status === "waiting_parts");
  return {
    canMove: open && check("customer", "booking.move_own", { own: true }).ok,
    canCancel: open && check("customer", "job.cancel", { own: true }).ok,
    // A car that is ready can be paid online once (demo: no money moves).
    canPay: status === "done" && !paid && estimateRon > 0 && check("customer", "job.pay", { own: true }).ok,
    paid,
  };
}

/** A workshop message without its "Hello <first name>," greeting, so agents never see the name. */
export const stripGreeting = (body: string) => body.replace(/^Hello \S+,\s*/, "");

export async function customerMessages(customerId: string) {
  const query = (columns: string) =>
    db().from("messages_outbox").select(columns).eq("customer_id", customerId).order("created_at", { ascending: false }).limit(20);
  // whatsapp_state comes from migrations/002-whatsapp.sql; without it, messages still load.
  let { data, error } = await query("id, job_id, body, created_at, whatsapp_state");
  if (error) ({ data, error } = await query("id, job_id, body, created_at"));
  if (error) throw error;
  const rows = (data ?? []) as unknown as { id: string; job_id: string | null; body: string; created_at: string; whatsapp_state?: string | null }[];
  return rows.map((m) => ({
    id: m.id,
    jobId: m.job_id,
    body: m.body,
    at: m.created_at,
    // "sent": also delivered on WhatsApp; "failed" / "skipped": tried, not delivered; null: not sent there.
    whatsappState: (m.whatsapp_state ?? null) as "sent" | "failed" | "skipped" | null,
  }));
}
