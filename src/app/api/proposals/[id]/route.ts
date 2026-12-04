import { NextResponse } from "next/server";
import { check } from "@/lib/capabilities";
import { currentUser } from "@/lib/session";
import { proposalForAdvisor } from "@/lib/workshop";

export async function GET(_request: Request, ctx: RouteContext<"/api/proposals/[id]">) {
  const { id } = await ctx.params;
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const perm = check(user.role, "proposal.approve");
  if (!perm.ok) return NextResponse.json({ error: perm.reason }, { status: 403 });
  try {
    return NextResponse.json(await proposalForAdvisor(id));
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 404 });
  }
}
