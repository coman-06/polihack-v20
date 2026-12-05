import { NextResponse } from "next/server";
import { z } from "zod";
import { check } from "@/lib/capabilities";
import { db } from "@/lib/db";
import { customerBooking, ownedJob } from "@/lib/mycar";
import { currentUser } from "@/lib/session";
import { logActivity } from "@/lib/workshop";

// A customer pays online for their own car once it is ready, with their own click.
// DEMO: no money moves and no card details exist anywhere in this app. In the live
// version this route would create a checkout session at the payment provider and send
// the customer to the provider's own page, so card numbers never reach the workshop,
// its database or its agents (capabilities.ts: job.pay is "never" for the agent).
// → 200 { ok, receipt, amountRon, paidAt } or { error }.

const Body = z.object({ method: z.enum(["card", "wallet"]) });

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await currentUser();
  if (user?.role !== "customer" || !user.customerId) {
    return NextResponse.json({ error: "Sign in as a customer" }, { status: 401 });
  }
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Pick a way to pay." }, { status: 400 });

  try {
    const owned = await ownedJob(user.customerId, id);
    if (!owned.job) {
      if (owned.why === "missing") return NextResponse.json({ error: "We couldn't find that booking." }, { status: 404 });
      await logActivity({ actor: "customer", action: "pay_online", target: id, allowed: false, detail: "Refused: not the customer's booking" });
      return NextResponse.json({ error: "That booking isn't yours" }, { status: 403 });
    }
    const perm = check("customer", "job.pay", { own: true });
    if (!perm.ok) return NextResponse.json({ error: perm.reason }, { status: 403 });

    const booking = await customerBooking(user.customerId, id);
    if (!booking || booking.status !== "done") {
      return NextResponse.json({ error: "You can pay online once your car is ready." }, { status: 409 });
    }
    if (booking.paid) return NextResponse.json({ error: "This booking is already paid." }, { status: 409 });

    const method = body.data.method === "card" ? "card" : "Apple Pay / Google Pay";
    const receipt = `R-${id.replace(/^J-/, "")}-${Date.now().toString(36).slice(-4).toUpperCase()}`;
    // The payment is this row, so it must be saved before we say "paid" (logActivity only logs a failure).
    const { error } = await db().from("activity_log").insert({
      actor: "customer",
      action: "pay_online",
      target: id,
      allowed: true,
      detail: `${booking.estimateRon} RON by ${method}, receipt ${receipt} (demo: no money moved)`,
    });
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true, receipt, amountRon: booking.estimateRon, paidAt: new Date().toISOString() });
  } catch (e) {
    console.error(`pay ${id}:`, (e as Error).message);
    return NextResponse.json({ error: "The payment couldn't start. Nothing was charged; try again." }, { status: 500 });
  }
}
