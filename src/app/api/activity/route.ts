import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentUser, isStaff } from "@/lib/session";

/** A stored mechanic's brief is JSON; the log shows one line about it. */
function briefSummary(detail: string | null) {
  try {
    const b = JSON.parse(detail ?? "{}") as { possibleCauses?: unknown[]; checks?: unknown[]; suggestedMechanic?: { name: string } | null };
    const who = b.suggestedMechanic ? `, suggested ${b.suggestedMechanic.name}` : "";
    return `Wrote suggestions for the mechanic: ${b.possibleCauses?.length ?? 0} likely causes, ${b.checks?.length ?? 0} checks${who}`;
  } catch {
    return "Wrote suggestions for the mechanic";
  }
}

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
  return NextResponse.json(
    (data ?? []).map((r) => (r.action === "mechanic_brief" ? { ...r, detail: briefSummary(r.detail) } : r)),
  );
}
