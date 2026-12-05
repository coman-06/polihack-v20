import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { bookingActions, customerBookings, customerMessages } from "@/lib/mycar";
import { currentUser } from "@/lib/session";

// The signed-in customer's own cars, bookings and messages. Nothing else.
export async function GET() {
  const user = await currentUser();
  if (user?.role !== "customer" || !user.customerId) {
    return NextResponse.json({ error: "Sign in as a customer" }, { status: 401 });
  }
  try {
    const [cars, bookings, messages] = await Promise.all([
      db().from("vehicles").select("id, make, model, year, plate").eq("customer_id", user.customerId),
      customerBookings(user.customerId),
      customerMessages(user.customerId),
    ]);
    if (cars.error) throw cars.error;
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
        ...bookingActions(b.status),
      })),
      messages,
    });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
