import "server-only";
import { db } from "./db";

// A booking's live timeline for the customer, built from the activity log
// (every booking, move and status step is logged there with its time). The
// text is written here, on the server, in plain customer wording: the model
// never writes it, and nothing internal (lifts, mechanics' ids) leaks through.

export type TimelineKind =
  | "booked"
  | "moved"
  | "started"
  | "waiting_parts"
  | "resumed"
  | "ready"
  | "note"
  | "cancelled"
  | "restored";

export interface TimelineEvent {
  at: string;
  kind: TimelineKind;
  text: string;
}

export interface Timeline {
  events: TimelineEvent[];
  /** When the timeline last changed (a new step, or a step taken back), or null if never. */
  updatedAt: string | null;
  /** Work on the car has started (and wasn't stepped back): the customer can no longer move or cancel. */
  started: boolean;
}

type Row = { at: string; action: string; target: string; detail: string | null };

const EMPTY: Timeline = { events: [], updatedAt: null, started: false };

/** "Sat 5 Dec, 10:30" from "2026-12-05" and "10:30". */
export function slotLabel(day: string, start?: string | null) {
  const d = new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  return start ? `${d}, ${start}` : d;
}

const DAY_TIME = /(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/;

function build(rows: Row[]): Timeline {
  const events: TimelineEvent[] = [];
  let slot: string | null = null; // the day and time the customer knows, to skip lift-only changes
  let started = false;
  // When the timeline last changed, corrections included: a step taken back is a change
  // too, so updatedAt never goes back in time and pollers notice it.
  let now = "";
  let changedAt: string | null = null;

  const push = (e: TimelineEvent) => {
    events.push(e);
    changedAt = now;
  };
  /** Removes the newest event that matches (a correction or an undo takes back one step). */
  const dropLast = (match: (e: TimelineEvent) => boolean) => {
    for (let i = events.length - 1; i >= 0; i--) {
      if (match(events[i])) {
        events.splice(i, 1);
        changedAt = now;
        return;
      }
    }
  };
  const WORK: TimelineKind[] = ["started", "resumed", "waiting_parts", "ready"];

  for (const r of rows) {
    now = r.at;
    const detail = r.detail ?? "";
    switch (r.action) {
      case "book_job": {
        const m = detail.match(DAY_TIME);
        slot = m ? `${m[1]} ${m[2]}` : null;
        push({ at: r.at, kind: "booked", text: m ? `Booked online for ${slotLabel(m[1], m[2])}` : "Booked online" });
        break;
      }
      case "move_booking": {
        const m = detail.split("->")[1]?.match(DAY_TIME);
        if (m) slot = `${m[1]} ${m[2]}`;
        push({ at: r.at, kind: "moved", text: m ? `You moved it to ${slotLabel(m[1], m[2])}` : "You moved it to another time" });
        break;
      }
      case "undo_move": {
        dropLast((e) => e.kind === "moved" && e.text.startsWith("You moved"));
        const m = detail.split("->")[1]?.match(DAY_TIME);
        if (m) slot = `${m[1]} ${m[2]}`;
        break;
      }
      case "reschedule_job": {
        const m = detail.match(DAY_TIME);
        if (!m) break;
        const next = `${m[1]} ${m[2]}`;
        if (next === slot) break; // only the lift or the mechanic changed: nothing changes for the customer
        slot = next;
        const back = detail.includes("(undo)");
        push({
          at: r.at,
          kind: "moved",
          text: back ? `Moved back to ${slotLabel(m[1], m[2])}` : `The workshop moved it to ${slotLabel(m[1], m[2])}`,
        });
        break;
      }
      case "update_job_status": {
        const m = detail.match(/^(\w+) -> (\w+)(?:: (.+))?$/);
        if (!m) break;
        const [, from, to, note] = m;
        const reversal =
          (from === "in_progress" && to === "scheduled") ||
          (from === "done" && to === "in_progress") ||
          (from === "waiting_parts" && to === "scheduled");
        if (reversal) {
          // A correction ("Not done yet", "Not started yet"): the steps it takes back disappear.
          if (from === "done") dropLast((e) => e.kind === "ready");
          else if (from === "waiting_parts" && !started) dropLast((e) => e.kind === "waiting_parts");
          else {
            // Back to "not started", also from a pause after work began: every work step goes.
            for (let i = events.length - 1; i >= 0; i--) {
              if (WORK.includes(events[i].kind)) {
                events.splice(i, 1);
                changedAt = now;
              }
            }
            started = false;
          }
          break;
        }
        if (to === "in_progress") {
          push({
            at: r.at,
            kind: started ? "resumed" : "started",
            text: started ? "Work resumed" : "Repairs started",
          });
          started = true;
        } else if (to === "waiting_parts") {
          const what = note ? `: ${note}` : "";
          // A pause after work began (also for a job with no logged start, e.g. older data).
          if (from === "in_progress") started = true;
          push({
            at: r.at,
            kind: "waiting_parts",
            text: started ? `Paused, waiting for a part${what}` : `Waiting for a part before we start${what}`,
          });
        } else if (to === "done") {
          started = true;
          push({ at: r.at, kind: "ready", text: "Ready for pickup" });
        }
        break;
      }
      case "job_note":
        if (detail) push({ at: r.at, kind: "note", text: `Update from the workshop: ${detail}` });
        break;
      case "cancel_booking":
        push({ at: r.at, kind: "cancelled", text: "Booking cancelled" });
        break;
      case "undo_cancel": {
        // An undone cancel disappears, like an undone move; "restored" only if there was nothing to take back.
        const before = events.length;
        dropLast((e) => e.kind === "cancelled");
        if (events.length === before) push({ at: r.at, kind: "restored", text: "Booking brought back" });
        break;
      }
      case "undo_book":
        // The customer took a new booking back within 15 minutes: the job is cancelled.
        push({ at: r.at, kind: "cancelled", text: "Booking cancelled" });
        break;
    }
  }
  return { events, updatedAt: changedAt, started };
}

/** Timelines for several jobs in one query, oldest event first. */
export async function timelinesFor(jobIds: string[]): Promise<Map<string, Timeline>> {
  const out = new Map<string, Timeline>();
  if (!jobIds.length) return out;
  const { data, error } = await db()
    .from("activity_log")
    .select("at, action, target, detail")
    .in("target", jobIds)
    .eq("allowed", true)
    .order("at", { ascending: true })
    .order("id", { ascending: true });
  if (error) throw error;
  const byJob = new Map<string, Row[]>();
  for (const r of (data ?? []) as Row[]) {
    const list = byJob.get(r.target) ?? [];
    list.push(r);
    byJob.set(r.target, list);
  }
  for (const id of jobIds) out.set(id, byJob.has(id) ? build(byJob.get(id)!) : EMPTY);
  return out;
}

export async function timelineFor(jobId: string): Promise<Timeline> {
  return (await timelinesFor([jobId])).get(jobId) ?? EMPTY;
}
