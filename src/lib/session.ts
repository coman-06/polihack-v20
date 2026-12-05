import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { Role } from "./capabilities";

// Demo sign-in. The session is a signed cookie, so a visitor can't edit it to
// become someone else; the server reads it on every request and enforces
// capabilities.ts. Real sign-in (passwords, email links) is out of scope for
// the hackathon: demo accounts are picked on /sign-in.

export const SESSION_COOKIE = "session";

export interface SessionUser {
  role: Role;
  name: string;
  mechanicId?: string;
  customerId?: string;
}

/** Demo staff accounts (fictional people from the seed data). */
export const DEMO_STAFF: Record<"lead" | "mechanic" | "mechanic_radu", SessionUser> = {
  lead: { role: "lead", name: "Ioana M.", mechanicId: "M2" },
  mechanic: { role: "mechanic", name: "Andrei P.", mechanicId: "M1" },
  // Radu has the demo customer Dorin's Ford Focus (J-107), so his Start shows on Dorin's My car live (#158).
  mechanic_radu: { role: "mechanic", name: "Radu C.", mechanicId: "M3" },
};

/** The demo customer offered on /sign-in. */
export const DEMO_CUSTOMER_ID = "C-1006";

// The signing key: SESSION_SECRET if set, otherwise derived from the Supabase
// service key (already a server-only secret), so no extra secret is needed.
function secret(): string {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const base = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base) throw new Error("No key to sign sessions: set SESSION_SECRET or SUPABASE_SERVICE_ROLE_KEY");
  return createHash("sha256").update(`session-signing:${base}`).digest("hex");
}

const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

export function encodeSession(user: SessionUser): string {
  const payload = Buffer.from(JSON.stringify(user)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function decodeSession(value: string | undefined): SessionUser | null {
  if (!value) return null;
  const [payload, mac] = value.split(".");
  if (!payload || !mac) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const user = JSON.parse(Buffer.from(payload, "base64url").toString()) as SessionUser;
    return user.role === "lead" || user.role === "mechanic" || user.role === "customer" ? user : null;
  } catch {
    return null;
  }
}

/** The signed-in user in a route handler or server component, or null. */
export async function currentUser(): Promise<SessionUser | null> {
  return decodeSession((await cookies()).get(SESSION_COOKIE)?.value);
}

/** The signed-in user from a raw Request (used inside the agent runtime). */
export function userFromRequest(request: Request): SessionUser | null {
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.split(/;\s*/).find((c) => c.startsWith(`${SESSION_COOKIE}=`));
  return decodeSession(match ? decodeURIComponent(match.slice(SESSION_COOKIE.length + 1)) : undefined);
}

export const isStaff = (u: SessionUser | null): u is SessionUser & { role: "lead" | "mechanic" } =>
  u?.role === "lead" || u?.role === "mechanic";
