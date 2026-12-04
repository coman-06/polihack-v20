import { check } from "@/lib/capabilities";
import { resetDemoData } from "@/lib/demo-reset";
import { userFromRequest } from "@/lib/session";
import { logActivity } from "@/lib/workshop";

// POST: the lead mechanic resets the demo data to a fresh day (same as `npm run seed`).
export async function POST(request: Request) {
  const user = userFromRequest(request);
  if (!user) return Response.json({ ok: false, reason: "Sign in first." }, { status: 401 });
  const perm = check(user.role, "demo.reset");
  if (!perm.ok) {
    await logActivity({ actor: user.role, action: "demo_reset", allowed: false, detail: perm.reason });
    return Response.json({ ok: false, reason: perm.reason }, { status: 403 });
  }
  try {
    const result = await resetDemoData();
    await logActivity({ actor: user.role, action: "demo_reset", allowed: true, detail: `Demo day ${result.day} loaded (${result.jobs} jobs)` });
    return Response.json({ ok: true, ...result });
  } catch (e) {
    console.error("demo reset failed", e);
    return Response.json({ ok: false, reason: "The reset failed. Try again, or run npm run seed." }, { status: 500 });
  }
}
