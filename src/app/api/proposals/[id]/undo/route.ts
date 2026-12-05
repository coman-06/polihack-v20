import { NextResponse } from "next/server";
import { currentUser } from "@/lib/session";
import { deliverWhatsAppAfter } from "@/lib/whatsapp";
import { undoProposal } from "@/lib/workshop";

// Corrections go out on WhatsApp after the response.
export const maxDuration = 60;

// The lead mechanic undoes an applied re-plan with their own click; the model is not involved.
// 200 {ok:true, restored, outageRemoved, messagesWithdrawn, correctionsQueued}
// or 403/404/409 {ok:false, reason, blockers?}.
export async function POST(request: Request, ctx: RouteContext<"/api/proposals/[id]/undo">) {
  const { id } = await ctx.params;
  const user = await currentUser();
  if (!user) return NextResponse.json({ ok: false, reason: "Sign in first" }, { status: 401 });
  try {
    const r = await undoProposal(id, user);
    if (r.ok) {
      deliverWhatsAppAfter(request);
      return NextResponse.json(r);
    }
    const { code, ...body } = r;
    return NextResponse.json(body, { status: code });
  } catch (e) {
    console.error(`undo ${id}`, (e as Error).message);
    return NextResponse.json({ ok: false, reason: "The undo couldn't be checked, so nothing changed. Try again." }, { status: 500 });
  }
}
