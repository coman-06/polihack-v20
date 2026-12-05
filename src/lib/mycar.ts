import "server-only";
import { db } from "./db";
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
  vehicle: { make: string; model: string; year: number; customer_id: string };
};

/** Upcoming (today onward) bookings for this customer's cars. */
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

export async function customerBookings(customerId: string): Promise<CustomerBooking[]> {
  const { data, error } = await db()
    .from("jobs")
    .select("id, vehicle_id, work, day, start_time, duration_min, status, estimate_ron, estimate_accepted, skill, needs_lift_kind, vehicle:vehicles!inner(make, model, year, customer_id)")
    .eq("vehicle.customer_id", customerId)
    .gte("day", today())
    .neq("status", "cancelled")
    .order("day")
    .order("start_time");
  if (error) throw error;
  return (data as unknown as Row[]).map((r) => {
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
    };
  });
}

/** One of this customer's bookings, or null if it isn't theirs. */
export async function customerBooking(customerId: string, jobId: string) {
  return (await customerBookings(customerId)).find((b) => b.jobId === jobId) ?? null;
}

export async function customerMessages(customerId: string) {
  const { data, error } = await db()
    .from("messages_outbox")
    .select("id, job_id, body, created_at")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw error;
  return (data ?? []).map((m) => ({ id: m.id, jobId: m.job_id, body: m.body, at: m.created_at }));
}
