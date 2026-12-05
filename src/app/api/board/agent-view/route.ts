import { NextResponse } from "next/server";
import { check } from "@/lib/capabilities";
import { currentUser, isStaff } from "@/lib/session";
import { agentDayPlan, today } from "@/lib/workshop";

// "Agent's view" on the board: the day exactly as the agent's tools receive it
// (agentDayPlan: references, make, model and year; no names, phones, emails or plates).
// It is the whole day, so only roles with whole-board access may see it: the
// capability table decides, not a role check.
export async function GET(request: Request) {
  const user = await currentUser();
  if (!isStaff(user)) return NextResponse.json({ error: "Sign in as workshop staff" }, { status: 401 });
  const view = check(user.role, "board.view");
  if (!view.ok) return NextResponse.json({ error: view.reason }, { status: 403 });
  const asked = new URL(request.url).searchParams.get("day");
  const day = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : today();
  try {
    return NextResponse.json(await agentDayPlan(day));
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
