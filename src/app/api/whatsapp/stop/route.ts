import { NextResponse } from "next/server";
import { z } from "zod";
import { stopFromLink } from "@/lib/whatsapp";

// POST { token } from the stop page (the link at the end of every update). No session
// needed. A GET never changes anything. → { ok, state } or { error }.

export async function POST(request: Request) {
  const body = z.object({ token: z.string().min(10).max(2000) }).safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "This link isn't valid." }, { status: 400 });
  try {
    const r = await stopFromLink(body.data.token);
    return r.ok ? NextResponse.json(r) : NextResponse.json({ error: r.error }, { status: r.status });
  } catch (e) {
    console.error("[whatsapp] stop failed:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Couldn't stop the updates right now. Try again in a minute." }, { status: 500 });
  }
}
