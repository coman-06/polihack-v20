import { NextResponse } from "next/server";
import { currentUser, isStaff } from "@/lib/session";
import { advisorBoard, today } from "@/lib/workshop";

// The workshop board: staff only. Customers see their own bookings on /my-car.
export async function GET(request: Request) {
  const user = await currentUser();
  if (!isStaff(user)) return NextResponse.json({ error: "Sign in as workshop staff" }, { status: 401 });
  const asked = new URL(request.url).searchParams.get("day");
  const day = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : today();
  try {
    return NextResponse.json(await advisorBoard(day, user.role, user.mechanicId));
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
