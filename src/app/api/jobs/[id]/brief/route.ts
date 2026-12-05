import { NextResponse } from "next/server";
import { mechanicBrief } from "@/lib/brief";
import { check } from "@/lib/capabilities";
import { currentUser, isStaff } from "@/lib/session";
import { staffMayReadJob } from "@/lib/workshop";

// GET: the agent's suggestions for the mechanic on a job (likely causes, checks,
// parts to have ready, who is best suited). Staff only: a customer never gets
// them, so the "no diagnosis for customers" rule holds. A mechanic gets only their
// own jobs' (board.view). ?fresh=1 writes a new one.
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await currentUser();
  if (!isStaff(user)) return NextResponse.json({ error: "Sign in as workshop staff" }, { status: 401 });
  const perm = check(user.role, "diagnosis.suggest_to_mechanic");
  if (!perm.ok) return NextResponse.json({ error: perm.reason }, { status: 403 });
  try {
    if ((await staffMayReadJob(user, id)) === "no") {
      return NextResponse.json({ error: `${id} is assigned to another mechanic; ask the lead mechanic.` }, { status: 403 });
    }
    const fresh = new URL(request.url).searchParams.get("fresh") === "1";
    const brief = await mechanicBrief(id, { fresh });
    if ("error" in brief) {
      const status = brief.error.startsWith("No job") ? 404 : brief.error.includes("no description") ? 422 : 502;
      return NextResponse.json(brief, { status });
    }
    return NextResponse.json(brief, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("brief failed", e);
    return NextResponse.json({ error: "Couldn't load the suggestions" }, { status: 500 });
  }
}
