import { NextResponse } from "next/server";
import { recordPartPurchase } from "@/lib/purchases";
import { currentUser } from "@/lib/session";

// POST {jobId?, title, priceText?, site, url}: a mechanic or the lead mechanic chose to buy the
// part in a second-hand ad from the parts card. Nothing is bought here and the agent has no tool
// for it: the person buys on the site, and this records it in the activity log for the lead
// mechanic. check() for part.order; a customer's attempt is refused and logged.
// → {ok, id, repeat} (repeat: the same ad within 10 minutes, nothing new written) or {error}.
export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in as workshop staff to record a purchase." }, { status: 401 });
  const body: unknown = await request.json().catch(() => null);
  try {
    const r = await recordPartPurchase(user, body);
    return r.ok
      ? NextResponse.json({ ok: true, id: r.id, repeat: r.repeat })
      : NextResponse.json({ error: r.error }, { status: r.code });
  } catch (e) {
    console.error("part purchase failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Couldn't record the purchase right now." }, { status: 500 });
  }
}
