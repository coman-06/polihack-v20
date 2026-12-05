import { after, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  currentUser,
  DEMO_CUSTOMER_ID,
  DEMO_STAFF,
  encodeSession,
  SESSION_COOKIE,
  type SessionUser,
} from "@/lib/session";
import { recordSignUpConsent, requestConfirmation, siteOrigin } from "@/lib/whatsapp";
import { containsPersonalData, logActivity } from "@/lib/workshop";

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 3,
};

const Body = z.discriminatedUnion("as", [
  z.object({ as: z.literal("lead") }),
  z.object({ as: z.literal("mechanic") }),
  z.object({ as: z.literal("mechanic_radu") }),
  z.object({ as: z.literal("demo_customer") }),
  z.object({
    as: z.literal("new_customer"),
    name: z.string().trim().min(2).max(80),
    phone: z.string().trim().min(6).max(30),
    email: z.string().trim().email().max(120),
    make: z.string().trim().min(2).max(40),
    model: z.string().trim().min(1).max(40),
    year: z.number().int().min(1980).max(2027),
    plate: z.string().trim().min(4).max(15),
    // The terms box (required on the form) and the separate, optional WhatsApp box.
    // Required: the form blocks submit without it (#186); the server says no too.
    acceptTerms: z.literal(true),
    whatsapp: z.boolean().optional(),
  }),
]);

/** Who is signed in (null when nobody). */
export async function GET() {
  return NextResponse.json(await currentUser());
}

/** Sign in as a demo account, or register a new customer with their car. */
export async function POST(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const terms = parsed.error.issues.some((i) => i.path[0] === "acceptTerms");
    return NextResponse.json({ error: terms ? "Accept the terms to create an account." : "Invalid sign-in request" }, { status: 400 });
  }
  const body = parsed.data;

  let user: SessionUser;
  if (body.as === "lead" || body.as === "mechanic" || body.as === "mechanic_radu") {
    user = DEMO_STAFF[body.as];
  } else if (body.as === "demo_customer") {
    const { data, error } = await db().from("customers").select("id, name").eq("id", DEMO_CUSTOMER_ID).single();
    if (error) return NextResponse.json({ error: "Demo customer not found; reseed the database" }, { status: 500 });
    user = { role: "customer", name: data.name.split(" ")[0], customerId: data.id };
  } else {
    // A new customer: personal data goes to the customers table only.
    const customerId = `C-${Math.floor(2000 + Math.random() * 7000)}`;
    const vehicleId = `V-${customerId.slice(2)}`;
    const { error: e1 } = await db().from("customers").insert({ id: customerId, name: body.name, phone: body.phone, email: body.email });
    if (e1) return NextResponse.json({ error: "Could not create the account, try again" }, { status: 500 });
    const { error: e2 } = await db().from("vehicles").insert({
      id: vehicleId, customer_id: customerId, make: body.make, model: body.model, year: body.year, plate: body.plate.toUpperCase(),
    });
    if (e2) return NextResponse.json({ error: "Could not save the car, try again" }, { status: 500 });
    user = { role: "customer", name: body.name.split(" ")[0], customerId };
    await logActivity({ actor: "customer", action: "register", target: customerId, allowed: true, detail: containsPersonalData(body.make + body.model) ? undefined : `${body.make} ${body.model} ${body.year}` });
    // Consent is saved separately, so a database without the WhatsApp columns still signs people up.
    await recordSignUpConsent(customerId, { acceptTerms: body.acceptTerms === true, whatsapp: body.whatsapp === true });
    if (body.whatsapp === true) {
      const origin = siteOrigin(request);
      after(() => requestConfirmation(customerId, origin));
    }
  }

  const res = NextResponse.json(user);
  res.cookies.set(SESSION_COOKIE, encodeSession(user), cookieOptions);
  return res;
}

/** Sign out. */
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { ...cookieOptions, maxAge: 0 });
  return res;
}
