import { NextResponse } from "next/server";
import { check } from "@/lib/capabilities";
import { partsReport } from "@/lib/parts";
import { currentUser, isStaff } from "@/lib/session";
import { staffMayReadJob } from "@/lib/workshop";

// GET: the parts report for a job that isn't a diagnostic: the parts it uses,
// whether we have them for this car, and where to buy the missing ones (new
// parts). Staff only; a mechanic gets only their own jobs' (board.view). ?fresh=1
// checks the stock and the shops again.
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
    const report = await partsReport(id, { fresh });
    if ("error" in report) {
      const status = report.error.startsWith("No job") ? 404 : report.error.includes("is a diagnostic") ? 422 : 502;
      return NextResponse.json(report, { status });
    }
    return NextResponse.json(report, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("parts report failed", e);
    return NextResponse.json({ error: "Couldn't load the parts report" }, { status: 500 });
  }
}
