import { NextResponse } from "next/server";
import { z } from "zod";
import { check } from "@/lib/capabilities";
import { currentUser } from "@/lib/session";
import { enableFromAccount, optOut, requestConfirmation, siteOrigin, whatsappAvailable, whatsappView } from "@/lib/whatsapp";

// The signed-in customer's WhatsApp updates: GET → { enabled, state, trialOnly };
// POST { action: "enable" | "disable" | "resend" } → the same, or { error }.

const Body = z.object({ action: z.enum(["enable", "disable", "resend"]) });

async function customer() {
  const user = await currentUser();
  if (user?.role !== "customer" || !user.customerId || !check("customer", "notify.whatsapp", { own: true }).ok) return null;
  return user.customerId;
}

export async function GET() {
  const id = await customer();
  if (!id) return NextResponse.json({ error: "Sign in as a customer" }, { status: 401 });
  return NextResponse.json(await whatsappView(id));
}

export async function POST(request: Request) {
  const id = await customer();
  if (!id) return NextResponse.json({ error: "Sign in as a customer" }, { status: 401 });
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Send { action: enable | disable | resend }" }, { status: 400 });
  // Turning updates off must always work, even when the add-on is unavailable.
  if (body.data.action !== "disable" && !(await whatsappAvailable())) {
    return NextResponse.json({ error: "WhatsApp updates aren't available at this workshop." }, { status: 409 });
  }

  try {
    if (body.data.action === "disable") {
      await optOut(id, "account");
    } else {
      const r = body.data.action === "enable" ? await enableFromAccount(id, siteOrigin(request)) : await requestConfirmation(id, siteOrigin(request));
      if (!r.sent && r.reason === "trial") {
        return NextResponse.json(
          { ...(await whatsappView(id)), error: "In this demo, WhatsApp messages only go to the team's test phone, so this account can't get them." },
          { status: 409 },
        );
      }
      if (!r.sent && r.reason === "wait") {
        return NextResponse.json({ ...(await whatsappView(id)), error: "We sent you a link a moment ago. Wait a few minutes before asking for another." }, { status: 429 });
      }
      if (!r.sent && r.reason === "failed") {
        return NextResponse.json({ ...(await whatsappView(id)), error: "Couldn't send the WhatsApp message right now. Try again in a minute." }, { status: 502 });
      }
    }
    return NextResponse.json(await whatsappView(id));
  } catch (e) {
    console.error("[whatsapp] account action failed:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Couldn't change WhatsApp updates right now." }, { status: 500 });
  }
}
