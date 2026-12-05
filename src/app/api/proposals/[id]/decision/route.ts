import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/session";
import { decideProposal } from "@/lib/workshop";

const Body = z.object({
  approve: z.boolean(),
  rejectedChangeIds: z.array(z.string()).optional(),
});

// The lead mechanic's click lands here directly: the approval never passes through the model.
export async function POST(request: Request, ctx: RouteContext<"/api/proposals/[id]/decision">) {
  const { id } = await ctx.params;
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  try {
    const result = await decideProposal(id, user.role, body.data);
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 403 });
  }
}
