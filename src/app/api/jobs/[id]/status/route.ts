import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser, isStaff } from "@/lib/session";
import { setJobStatus } from "@/lib/workshop";

const Body = z.object({ status: z.enum(["scheduled", "in_progress", "done"]) });

// A mechanic marks their own job started or done; the lead mechanic any job.
export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await currentUser();
  if (!isStaff(user)) return NextResponse.json({ error: "Sign in as workshop staff" }, { status: 401 });
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Status must be scheduled, in_progress or done" }, { status: 400 });
  const r = await setJobStatus(id, body.data.status, user);
  return r.ok ? NextResponse.json({ ok: true, jobId: id, status: body.data.status }) : NextResponse.json({ error: r.reason }, { status: r.code });
}
