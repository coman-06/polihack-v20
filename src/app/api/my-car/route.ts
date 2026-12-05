import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { bookingActions, customerBookings, customerMessages } from "@/lib/mycar";
import { currentUser } from "@/lib/session";
import { timelinesFor } from "@/lib/timeline";
import { whatsappView } from "@/lib/whatsapp";

// The signed-in customer's own cars, bookings and messages. Nothing else.
export async function GET() {
  const user = await currentUser();
  if (user?.role !== "customer" || !user.customerId) {
    return NextResponse.json({ error: "Sign in as a customer" }, { status: 401 });
  }
  try {
    const [cars, bookings, messages, whatsapp] = await Promise.all([
      db().from("vehicles").select("id, make, model, year, plate").eq("customer_id", user.customerId),
      customerBookings(user.customerId),
      customerMessages(user.customerId),
      whatsappView(user.customerId).catch(() => ({ enabled: false, state: "off" as const, trialOnly: false })),
    ]);
    if (cars.error) throw cars.error;
    const timelines = await timelinesFor(bookings.map((b) => b.jobId));
    return NextResponse.json({
      firstName: user.name,
      cars: (cars.data ?? []).map((v) => ({ vehicleId: v.id, car: `${v.make} ${v.model} ${v.year}`, plate: v.plate })),
      bookings: bookings.map((b) => ({
        jobId: b.jobId,
        car: b.car,
        service: b.service,
        day: b.day,
        start: b.start,
        end: b.end,
        status: b.status,
        estimateRon: b.estimateRon,
        estimateAccepted: b.estimateAccepted,
        // When the booking's timeline last changed: poll /api/bookings/{id}/timeline when this moves.
        updatedAt: timelines.get(b.jobId)?.updatedAt ?? null,
        ...bookingActions(b.status, timelines.get(b.jobId)?.started, b.paid, b.estimateRon),
      })),
      messages,
      // WhatsApp updates (paid add-on): shown only when enabled.
      whatsapp: { enabled: whatsapp.enabled, state: whatsapp.state },
    });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
