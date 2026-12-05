import { NextResponse } from "next/server";
import { currentUser, isStaff } from "@/lib/session";
import { lastAppliedProposal } from "@/lib/workshop";

// The most recently applied proposal, so the board and the chat know whether to offer Undo,
// and the newest one that can still be undone (for the board after a reload).
// {proposal, undoable: {proposalId, kind, summary, appliedAt, undoable, undoneAt} | null}
export async function GET() {
  const user = await currentUser();
  if (!isStaff(user)) return NextResponse.json({ error: "Sign in as workshop staff" }, { status: 401 });
  try {
    const { latest, undoable } = await lastAppliedProposal();
    return NextResponse.json({ proposal: latest, undoable });
  } catch (e) {
    console.error("last-applied", (e as Error).message);
    return NextResponse.json({ error: "Could not read the last change" }, { status: 500 });
  }
}
