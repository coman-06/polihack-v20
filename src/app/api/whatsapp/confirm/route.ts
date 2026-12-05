import { NextResponse } from "next/server";
import { z } from "zod";
import { confirmFromLink, siteOrigin } from "@/lib/whatsapp";

// POST { token } from the confirm page: the customer's second confirmation. No session
// needed (they tap the link on their phone). A GET never changes anything, so link
// previews can't confirm for them. → { ok, state } or { error }.

export const maxDuration = 30;

export async function POST(request: Request) {
  const body = z.object({ token: z.string().min(10).max(2000) }).safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "This link isn't valid." }, { status: 400 });
  try {
    const r = await confirmFromLink(body.data.token, siteOrigin(request));
    return r.ok ? NextResponse.json(r) : NextResponse.json({ error: r.error }, { status: r.status });
  } catch (e) {
    console.error("[whatsapp] confirm failed:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Couldn't confirm right now. Try again in a minute." }, { status: 500 });
  }
}
