import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentUser, isStaff } from "@/lib/session";

// The activity log (references only): staff only.
export async function GET() {
  if (!isStaff(await currentUser())) {
    return NextResponse.json({ error: "Sign in as workshop staff" }, { status: 401 });
  }
  const { data, error } = await db()
    .from("activity_log")
    .select("id, at, actor, action, target, allowed, detail")
    .order("id", { ascending: false })
    .limit(50);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
