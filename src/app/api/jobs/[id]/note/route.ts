import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser, isStaff } from "@/lib/session";
import { deliverWhatsAppAfter } from "@/lib/whatsapp";
import { addJobNote } from "@/lib/workshop";

// The WhatsApp update (if the customer confirmed them) goes out after the response.
export const maxDuration = 60;

const Body = z.object({ text: z.string() });

// POST {text}: the job's mechanic (or the lead mechanic) sends the customer a short
// update about their car. It shows in the customer's live timeline. → {ok} or {error}.
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await currentUser();
  if (!isStaff(user)) return NextResponse.json({ error: "Sign in as workshop staff" }, { status: 401 });
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Send {text}" }, { status: 400 });
  const r = await addJobNote(id, body.data.text, user);
  if (r.ok) deliverWhatsAppAfter(request);
  return r.ok ? NextResponse.json({ ok: true, jobId: id }) : NextResponse.json({ error: r.reason }, { status: r.code });
}
