import { NextResponse } from "next/server";
import { z } from "zod";
import { check } from "@/lib/capabilities";
import { db } from "@/lib/db";
import { customerBooking, placementOf } from "@/lib/mycar";
import { currentUser } from "@/lib/session";
import { slotAt } from "@/lib/slots";
import { timelineFor } from "@/lib/timeline";
import { createUndoToken } from "@/lib/undo-token";
import { logActivity } from "@/lib/workshop";

const Body = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start: z.string().regex(/^\d{2}:\d{2}$/),
});

// A customer moves their own booking with their own click. Ownership comes from
// the signed session, never from an id the agent passes.
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await currentUser();
  if (user?.role !== "customer" || !user.customerId) {
    return NextResponse.json({ error: "Sign in as a customer" }, { status: 401 });
  }
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid time" }, { status: 400 });

  const booking = await customerBooking(user.customerId, id);
  const perm = check("customer", "booking.move_own", { own: Boolean(booking) });
  if (!booking || !perm.ok) {
    await logActivity({ actor: "customer", action: "move_booking", target: id, allowed: false, detail: "Refused: not the customer's booking" });
    return NextResponse.json({ error: "That booking isn't yours" }, { status: 403 });
  }
  if (booking.status !== "scheduled" && booking.status !== "waiting_parts") {
    return NextResponse.json({ error: "This job has already started; ask a mechanic" }, { status: 409 });
  }
  if ((await timelineFor(id)).started) {
    return NextResponse.json({ error: "Work on this car has already started, so it can't be moved here. Talk to the mechanic." }, { status: 409 });
  }

  const slot = await slotAt(
    { skill: booking.skill, needsLiftKind: booking.needsLiftKind as "any", durationMin: booking.durationMin },
    parsed.data.day,
    parsed.data.start,
    id,
  );
  if (!slot) return NextResponse.json({ error: "That time was just taken. Ask for another slot." }, { status: 409 });

  const { error } = await db()
    .from("jobs")
    .update({ day: slot.day, start_time: slot.start, lift_id: slot.liftId, mechanic_id: slot.mechanicId })
    .eq("id", id);
  if (error) return NextResponse.json({ error: "Could not move the booking, try again" }, { status: 500 });

  await logActivity({
    actor: "customer",
    action: "move_booking",
    target: id,
    allowed: true,
    detail: `${booking.day} ${booking.start} -> ${slot.day} ${slot.start} (confirmed by the customer)`,
  });
  const undoToken = createUndoToken({
    customerId: user.customerId,
    jobId: id,
    kind: "move",
    before: placementOf(booking),
    after: { day: slot.day, start: slot.start, liftId: slot.liftId, mechanicId: slot.mechanicId, status: booking.status },
  });
  return NextResponse.json({ moved: true, jobId: id, day: slot.day, start: slot.start, end: slot.end, undoToken });
}
