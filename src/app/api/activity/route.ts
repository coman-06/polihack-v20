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

/** A stored parts report is JSON too: "2 parts: 1 in stock, 1 to order". */
function partsSummary(detail: string | null) {
  try {
    const r = JSON.parse(detail ?? "{}") as { parts?: { ready?: boolean }[] };
    const parts = r.parts ?? [];
    const ready = parts.filter((p) => p.ready).length;
    if (!parts.length) return "No parts needed from stock";
    return `${parts.length} ${parts.length === 1 ? "part" : "parts"}: ${ready} in stock, ${parts.length - ready} to order`;
  } catch {
    return null;
  }
}

/** The customer's words saved with a diagnostic booking: only how many answers, never the words. */
function requestSummary(detail: string | null) {
  try {
    const n = (JSON.parse(detail ?? "{}") as { answers?: unknown[] }).answers?.length ?? 0;
    return n ? `The description and ${n} ${n === 1 ? "answer" : "answers"} to the agent's questions` : "The description";
  } catch {
    return null;
  }
}

const SUMMARY: Record<string, (detail: string | null) => string | null> = {
  mechanic_brief: briefSummary,
  parts_report: partsSummary,
  booking_request: requestSummary,
};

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
    (data ?? []).map((r) => (SUMMARY[r.action] ? { ...r, detail: SUMMARY[r.action](r.detail) } : r)),
  );
}
