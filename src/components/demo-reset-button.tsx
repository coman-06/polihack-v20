"use client";

import { useState } from "react";
import { Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

// Lead mechanic only: puts the demo back to a fresh day (same as `npm run seed`).
// The page reloads afterwards so the board and the chat start clean.
export function DemoResetButton() {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function reset() {
    setPending(true);
    setError(null);
    let reason: string;
    /** A refusal (4xx) won't go away by retrying; a server fault or no answer might. */
    let retryable = true;
    try {
      const res = await fetch("/api/demo/reset", { method: "POST" });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; reason?: string; jobs?: number };
      if (res.ok && body.ok) {
        toast.success(`Demo data reset: ${body.jobs ?? 15} jobs on today's board.`);
        window.location.reload();
        return;
      }
      // The route's `reason` is written for people (e.g. "Only the lead mechanic can reset").
      retryable = res.status >= 500;
      reason =
        body.reason ??
        (res.status >= 500 ? `The workshop server had a problem (error ${res.status}).` : `The reset was refused (error ${res.status}).`);
    } catch {
      // fetch itself failed: no answer from the server.
      reason = "The workshop server didn't answer. Check the connection.";
    }
    const message = `${reason} Nothing was reset${retryable ? "; try again" : ""}.`;
    setError(message);
    toast.error("Couldn't reset the demo data", { id: "demo-reset", description: message });
    setPending(false);
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <DialogTrigger
        render={
          <Button variant="outline" size="sm">
            <RotateCcw data-icon="inline-start" aria-hidden />
            Reset demo data
          </Button>
        }
      />
      <DialogContent className="z-[1300] [--ring:oklch(0.269_0_0)] sm:max-w-md dark:[--ring:oklch(0.922_0_0)]">
        <DialogHeader>
          <DialogTitle>Reset the demo data?</DialogTitle>
          <DialogDescription>
            Today&apos;s board goes back to the starting plan: every re-plan, booking, outage, customer message and activity
            log entry from the demo is removed. All data is fictional.
          </DialogDescription>
        </DialogHeader>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={reset} disabled={pending}>
            {pending ? <Loader2 data-icon="inline-start" className="animate-spin" aria-hidden /> : <RotateCcw data-icon="inline-start" aria-hidden />}
            {pending ? "Resetting…" : "Reset"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
