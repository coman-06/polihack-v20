import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";

// Undo for a customer's own book, move and cancel. The route that made the
// change hands the browser a signed token saying what the job looked like
// before and after; the undo route checks the signature, that the token is
// under 15 minutes old, that it was issued to the signed-in customer, that it
// hasn't been used yet (its id goes into the undo's activity log row), and
// that the job still looks exactly like `after`.
// The token carries references and times only, never personal data.

export const UNDO_WINDOW_MS = 15 * 60 * 1000;

export type UndoKind = "book" | "move" | "cancel";

/** Where a job is and its status: what an undo checks and restores. */
export interface JobPlacement {
  day: string; // YYYY-MM-DD
  start: string | null; // HH:MM
  liftId: string | null;
  mechanicId: string | null;
  status: string;
}

export interface UndoToken {
  /** Random id, written to the activity log when the undo is used, so a token works once. */
  id: string;
  /** The customer the token was issued to (a reference, like C-1006). */
  customerId: string;
  jobId: string;
  kind: UndoKind;
  /** null for "book": undoing a booking cancels it. */
  before: JobPlacement | null;
  after: JobPlacement;
  /** Expiry, in milliseconds since the epoch. */
  exp: number;
}

const Placement = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start: z.string().regex(/^\d{2}:\d{2}$/).nullable(),
  liftId: z.string().nullable(),
  mechanicId: z.string().nullable(),
  status: z.string(),
});

const Token = z.object({
  id: z.string().regex(/^[0-9a-f]{12}$/),
  customerId: z.string().min(1),
  jobId: z.string(),
  kind: z.enum(["book", "move", "cancel"]),
  before: Placement.nullable(),
  after: Placement,
  exp: z.number(),
});

// The same key as the session cookie (src/lib/session.ts): SESSION_SECRET if
// set, otherwise derived from the Supabase service key. The "undo:" prefix
// below keeps a session cookie from ever passing as an undo token.
function secret(): string {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const base = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base) throw new Error("No key to sign undo tokens: set SESSION_SECRET or SUPABASE_SERVICE_ROLE_KEY");
  return createHash("sha256").update(`session-signing:${base}`).digest("hex");
}

const sign = (payload: string) => createHmac("sha256", secret()).update(`undo:${payload}`).digest("base64url");

export function createUndoToken(t: Omit<UndoToken, "id" | "exp">): string {
  const token: UndoToken = { ...t, id: randomBytes(6).toString("hex"), exp: Date.now() + UNDO_WINDOW_MS };
  const payload = Buffer.from(JSON.stringify(token)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export type UndoCheck = { ok: true; token: UndoToken } | { ok: false; reason: "invalid" | "expired" };

export function verifyUndoToken(value: string): UndoCheck {
  const [payload, mac, extra] = value.split(".");
  if (!payload || !mac || extra !== undefined) return { ok: false, reason: "invalid" };
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return { ok: false, reason: "invalid" };
  let parsed;
  try {
    parsed = Token.safeParse(JSON.parse(Buffer.from(payload, "base64url").toString()));
  } catch {
    return { ok: false, reason: "invalid" };
  }
  if (!parsed.success) return { ok: false, reason: "invalid" };
  if (parsed.data.exp < Date.now()) return { ok: false, reason: "expired" };
  return { ok: true, token: parsed.data };
}

export const samePlacement = (a: JobPlacement, b: JobPlacement) =>
  a.day === b.day && a.start === b.start && a.liftId === b.liftId && a.mechanicId === b.mechanicId && a.status === b.status;
