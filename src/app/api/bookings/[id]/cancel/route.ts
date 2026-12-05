import { NextResponse } from "next/server";
import { check } from "@/lib/capabilities";
import { db } from "@/lib/db";
import { ownedJob } from "@/lib/mycar";
import { timelineFor } from "@/lib/timeline";
import { currentUser } from "@/lib/session";
import { createUndoToken } from "@/lib/undo-token";
import { logActivity, today } from "@/lib/workshop";

// A customer cancels their own booking with their own click. The agent has no
// tool for this (capabilities.ts: job.cancel is "never" for the agent). The job
// keeps its day, time, lift and mechanic, so an undo can put it back.
export async function POST(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await currentUser();
  if (user?.role !== "customer" || !user.customerId) {
    return NextResponse.json({ error: "Sign in as a customer" }, { status: 401 });
  }

  const owned = await ownedJob(user.customerId, id);
  if (!owned.job) {
    if (owned.why === "missing") return NextResponse.json({ error: "We couldn't find that booking." }, { status: 404 });
    await logActivity({ actor: "customer", action: "cancel_booking", target: id, allowed: false, detail: "Refused: not the customer's booking" });
    return NextResponse.json({ error: "That booking isn't yours" }, { status: 403 });
  }
  const perm = check("customer", "job.cancel", { own: true });
  if (!perm.ok) return NextResponse.json({ error: perm.reason }, { status: 403 });

  const job = owned.job;
  if (job.status === "cancelled") return NextResponse.json({ error: "This booking is already cancelled." }, { status: 409 });
  if (job.status !== "scheduled" && job.status !== "waiting_parts") {
    return NextResponse.json({ error: "Work on this car has already started, so it can't be cancelled here. Talk to the mechanic when you collect it." }, { status: 409 });
  }
  if (job.day < today()) return NextResponse.json({ error: "This booking is in the past." }, { status: 409 });
  if ((await timelineFor(id)).started) {
    return NextResponse.json({ error: "Work on this car has already started, so it can't be cancelled here. Talk to the mechanic." }, { status: 409 });
  }

  // Only if nothing changed since we read it (a mechanic may have just started it).
  const { data: updated, error } = await db()
    .from("jobs")
    .update({ status: "cancelled" })
    .eq("id", id)
    .eq("status", job.status)
    .select("id");
  if (error) return NextResponse.json({ error: "Could not cancel the booking, try again" }, { status: 500 });
  if (!updated?.length) return NextResponse.json({ error: "This booking just changed. Refresh and try again." }, { status: 409 });

  await logActivity({
    actor: "customer",
    action: "cancel_booking",
    target: id,
    allowed: true,
    detail: `${job.day}${job.start ? ` ${job.start}` : ""} (cancelled by the customer)`,
  });

  const before = { day: job.day, start: job.start, liftId: job.liftId, mechanicId: job.mechanicId, status: job.status };
  const undoToken = createUndoToken({
    customerId: user.customerId,
    jobId: id,
    kind: "cancel",
    before,
    after: { ...before, status: "cancelled" },
  });
  return NextResponse.json({ ok: true, undoToken });
}
