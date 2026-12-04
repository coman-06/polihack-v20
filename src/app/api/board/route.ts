import { NextResponse } from "next/server";
import { currentUser } from "@/lib/session";
import { advisorBoard, today } from "@/lib/workshop";

export async function GET(request: Request) {
  const user = await currentUser();
  const day = new URL(request.url).searchParams.get("day") ?? today();
  try {
    return NextResponse.json(await advisorBoard(day, user.role, user.mechanicId));
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
