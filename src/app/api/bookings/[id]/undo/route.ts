import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ownedJob, placementOf } from "@/lib/mycar";
import { currentUser } from "@/lib/session";
import { placementFree } from "@/lib/slots";
import { samePlacement, verifyUndoToken, type JobPlacement } from "@/lib/undo-token";
import { logActivity } from "@/lib/workshop";

const Body = z.object({ token: z.string().min(1).max(4000) });

const when = (p: JobPlacement) =>
  `${new Date(`${p.day}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}${p.start ? ` at ${p.start}` : ""}`;

const at = (p: JobPlacement) => `${p.day}${p.start ? ` ${p.start}` : ""}`;

// Written into the undo's activity log row; finding it there means the token was used.
const usedMark = (tokenId: string) => `link ${tokenId}`;

// Undo a customer's own book, move or cancel, within 15 minutes, with the
// token the change returned. Refused if the token was issued to another
// customer or was already used, if the job changed since (a mechanic started
// it, or it moved again), or if the old time is no longer free.
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await currentUser();
  if (user?.role !== "customer" || !user.customerId) {
    return NextResponse.json({ error: "Sign in as a customer" }, { status: 401 });
  }
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid undo request" }, { status: 400 });

  const verified = verifyUndoToken(parsed.data.token);
  if (!verified.ok) {
    return verified.reason === "expired"
      ? NextResponse.json({ error: "Too late to undo: a change can be undone for 15 minutes." }, { status: 409 })
      : NextResponse.json({ error: "This undo link isn't valid." }, { status: 400 });
  }
  const t = verified.token;
  if (t.jobId !== id || (t.kind !== "book" && !t.before)) {
    return NextResponse.json({ error: "This undo link isn't valid." }, { status: 400 });
  }

  const owned = await ownedJob(user.customerId, id);
  if (!owned.job) {
    if (owned.why === "missing") return NextResponse.json({ error: "We couldn't find that booking." }, { status: 404 });
    await logActivity({ actor: "customer", action: `undo_${t.kind}`, target: id, allowed: false, detail: "Refused: not the customer's booking" });
    return NextResponse.json({ error: "That booking isn't yours" }, { status: 403 });
  }
  if (t.customerId !== user.customerId) {
    await logActivity({ actor: "customer", action: `undo_${t.kind}`, target: id, allowed: false, detail: "Refused: undo link issued to another customer" });
    return NextResponse.json({ error: "This undo link isn't yours." }, { status: 403 });
  }

  // A token works once: a used one's id is in the activity log row of its undo.
  const { data: used, error: usedError } = await db()
    .from("activity_log")
    .select("id")
    .eq("target", id)
    .eq("action", `undo_${t.kind}`)
    .eq("allowed", true)
    .like("detail", `%${usedMark(t.id)}%`)
    .limit(1);
  if (usedError) return NextResponse.json({ error: "Could not undo, try again" }, { status: 500 });
  if (used?.length) return NextResponse.json({ error: "This change has already been undone." }, { status: 409 });

  const job = owned.job;
  if (!samePlacement(placementOf(job), t.after)) {
    return NextResponse.json({ error: "This booking has changed since, so it can't be undone." }, { status: 409 });
  }

  let update: Record<string, string | null>;
  if (t.kind === "book") {
    update = { status: "cancelled" };
  } else {
    const before = t.before!;
    if (before.start && before.liftId && before.mechanicId) {
      const free = await placementFree(before.day, before.start, job.durationMin, before.liftId, before.mechanicId, id);
      if (!free) {
        return NextResponse.json(
          {
            error:
              t.kind === "move"
                ? `Your old time, ${when(before)}, has been taken since, so the move can't be undone. Ask the assistant for another time.`
                : `${when(before)} has been taken since, so the booking can't be brought back. Ask the assistant for a new time.`,
          },
          { status: 409 },
        );
      }
    }
    update =
      t.kind === "move"
        ? { day: before.day, start_time: before.start, lift_id: before.liftId, mechanic_id: before.mechanicId }
        : { status: before.status };
  }

  // Write only if the job still looks like `after` (nothing changed since we read it).
  let query = db().from("jobs").update(update).eq("id", id).eq("status", t.after.status).eq("day", t.after.day);
  query = t.after.start ? query.eq("start_time", t.after.start) : query.is("start_time", null);
  query = t.after.liftId ? query.eq("lift_id", t.after.liftId) : query.is("lift_id", null);
  query = t.after.mechanicId ? query.eq("mechanic_id", t.after.mechanicId) : query.is("mechanic_id", null);
  const { data: updated, error } = await query.select("id");
  if (error) return NextResponse.json({ error: "Could not undo, try again" }, { status: 500 });
  if (!updated?.length) {
    return NextResponse.json({ error: "This booking has changed since, so it can't be undone." }, { status: 409 });
  }

  const detail = `${
    {
      book: `${at(t.after)} booking withdrawn`,
      move: `${at(t.after)} -> ${t.before ? at(t.before) : ""}`,
      cancel: `${t.before ? at(t.before) : ""} brought back`,
    }[t.kind]
  } (undo by the customer, ${usedMark(t.id)})`;
  await logActivity({ actor: "customer", action: `undo_${t.kind}`, target: id, allowed: true, detail });
  return NextResponse.json({ ok: true, undone: t.kind });
}
