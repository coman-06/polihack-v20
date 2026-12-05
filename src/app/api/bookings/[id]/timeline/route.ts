import { NextResponse } from "next/server";
import { check } from "@/lib/capabilities";
import { db } from "@/lib/db";
import { ownedJob } from "@/lib/mycar";
import { currentUser, isStaff } from "@/lib/session";
import { timelineFor } from "@/lib/timeline";

const STAGE: Record<string, number> = { scheduled: 1, in_progress: 2, waiting_parts: 3, done: 4 };

// GET: a booking's live timeline. The customer sees only their own bookings
// (anything else is 404); the lead mechanic sees any, a mechanic their own jobs'
// (board.view). Polled by My car and the status card.
// → {jobId, status, stage, updatedAt, events: [{at, kind, text}]}
export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  try {
    let status: string | null = null;
    if (user.role === "customer") {
      const owned = user.customerId ? await ownedJob(user.customerId, id) : { job: null };
      if (!owned.job) return NextResponse.json({ error: "No such booking on your account" }, { status: 404 });
      status = owned.job.status;
    } else if (isStaff(user)) {
      const { data, error } = await db().from("jobs").select("status, mechanic_id").eq("id", id).maybeSingle();
      if (error) throw error;
      if (!data) return NextResponse.json({ error: `No job ${id}` }, { status: 404 });
      if (!check(user.role, "board.view", { own: Boolean(user.mechanicId) && data.mechanic_id === user.mechanicId }).ok) {
        return NextResponse.json({ error: `${id} is assigned to another mechanic` }, { status: 403 });
      }
      status = data.status;
    } else {
      return NextResponse.json({ error: "Sign in first" }, { status: 401 });
    }
    const t = await timelineFor(id);
    return NextResponse.json(
      { jobId: id, status, stage: STAGE[status ?? ""] ?? null, updatedAt: t.updatedAt, events: t.events },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    console.error("timeline failed", e);
    return NextResponse.json({ error: "Couldn't load the timeline" }, { status: 500 });
  }
}
