import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser, isStaff } from "@/lib/session";
import { deliverWhatsAppAfter } from "@/lib/whatsapp";
import { setJobStatus } from "@/lib/workshop";

// The WhatsApp update (if the customer confirmed them) goes out after the response.
export const maxDuration = 60;

const Body = z.object({
  status: z.enum(["scheduled", "in_progress", "waiting_parts", "done"]),
  // Which part it waits for ("front shock absorbers"), shown in the customer's timeline.
  // Up to 80 characters; setJobStatus explains a longer one.
  note: z.string().max(500).optional(),
});

// A mechanic moves their own job one step (scheduled <-> in_progress <-> done, or
// waiting for parts before or during the work), forward or back; the lead mechanic
// any job. Anything else is refused with 409 {error}.
export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await currentUser();
  if (!isStaff(user)) return NextResponse.json({ error: "Sign in as workshop staff" }, { status: 401 });
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ error: "Status must be scheduled, in_progress, waiting_parts or done" }, { status: 400 });
  }
  const r = await setJobStatus(id, body.data.status, user, body.data.note);
  if (r.ok) deliverWhatsAppAfter(request);
  return r.ok ? NextResponse.json({ ok: true, jobId: id, status: body.data.status }) : NextResponse.json({ error: r.reason }, { status: r.code });
}
