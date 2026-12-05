"use client";

import { useRef, useState } from "react";
import { CheckCircle2, CreditCard, Lock, Smartphone, TriangleAlert } from "lucide-react";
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
import { cn } from "@/lib/utils";

// Pay online for a car that is ready. DEMO: no money moves and there are no card fields
// anywhere. In the live version "Pay" hands the customer to the payment provider's own page,
// so card details never reach the workshop, its database or its assistant.

type Method = "card" | "wallet";

const METHODS: { id: Method; label: string; hint: string; Icon: typeof CreditCard }[] = [
  { id: "card", label: "Card", hint: "Visa or Mastercard", Icon: CreditCard },
  { id: "wallet", label: "Phone wallet", hint: "Apple Pay or Google Pay", Icon: Smartphone },
];

const TOUCH = "max-sm:min-h-11";

export function PayOnline({
  jobId,
  what,
  amountRon,
  paid,
  onPaid,
}: {
  jobId: string;
  /** What the booking is: "Oil change, Ford Focus 2015". */
  what: string;
  amountRon: number;
  /** Already paid: show the receipt line instead of the button. */
  paid: boolean;
  /** Called when the dialog closes after a payment, so the page can refresh. */
  onPaid?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState<Method>("card");
  const [step, setStep] = useState<"choose" | "busy" | "paid">("choose");
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<string | null>(null);
  const paidLine = useRef<HTMLParagraphElement>(null);
  const openRef = useRef(false);

  function onOpenChange(next: boolean) {
    setOpen(next);
    openRef.current = next;
    if (next) {
      setStep("choose");
      setError(null);
    } else if (step === "paid") {
      onPaid?.();
    }
  }

  async function pay() {
    setStep("busy");
    setError(null);
    try {
      const r = await fetch(`/api/bookings/${jobId}/pay`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ method }),
      });
      const json = (await r.json().catch(() => ({}))) as { receipt?: string; error?: string };
      if (!r.ok) {
        setError(json.error ?? "The payment couldn't start. Nothing was charged; try again.");
        setStep("choose");
        return;
      }
      setReceipt(json.receipt ?? null);
      setStep("paid");
      // Closed while it was paying: refresh the booking now (the dialog's close won't).
      if (!openRef.current) onPaid?.();
    } catch {
      setError("We couldn't reach the workshop. Nothing was charged; check your connection and try again.");
      setStep("choose");
    }
  }

  const done = paid || step === "paid";

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t px-4 py-2.5",
        done ? "bg-muted/30" : "bg-emerald-500/8",
      )}
    >
      {done ? (
        <p ref={paidLine} tabIndex={-1} className="flex items-center gap-1.5 text-sm outline-none">
          <CheckCircle2 className="size-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden />
          <span>
            <span className="font-medium">Paid online (demo)</span>
            <span className="text-muted-foreground">
              {receipt ? ` · Receipt ${receipt}` : ""} · Just collect the keys.
            </span>
          </span>
        </p>
      ) : (
        <p className="text-sm text-pretty">
          <span className="font-medium">Your car is ready.</span>{" "}
          <span className="text-muted-foreground">Pay now and skip the wait at pickup.</span>
        </p>
      )}

      <Dialog open={open} onOpenChange={onOpenChange}>
        {!done && (
          <DialogTrigger render={<Button size="sm" className={cn("gap-1.5 max-sm:w-full", TOUCH)} />}>
            <CreditCard data-icon="inline-start" aria-hidden />
            Pay {amountRon} RON online<span className="sr-only">: {what}</span>
          </DialogTrigger>
        )}
        {/* Above the chat sidebar (z 1200). */}
        <DialogContent
          finalFocus={() => (step === "paid" ? paidLine.current : true)}
          className="z-[1300] max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md max-sm:[&_[data-slot=dialog-close]]:top-1 max-sm:[&_[data-slot=dialog-close]]:right-1 max-sm:[&_[data-slot=dialog-close]]:size-11"
        >
          {step === "paid" ? (
            <>
              <div className="flex flex-col items-center gap-3 pt-4 text-center">
                <CheckCircle2 className="size-10 text-emerald-600 dark:text-emerald-400" aria-hidden />
                <DialogHeader className="items-center">
                  <DialogTitle className="text-lg">Paid, thank you</DialogTitle>
                  <DialogDescription className="text-pretty">
                    {amountRon} RON for {what}.{receipt && <> Receipt {receipt}.</>} Your car is ready: just collect the
                    keys.
                  </DialogDescription>
                </DialogHeader>
                <p className="rounded-md bg-amber-500/12 px-3 py-1.5 text-xs text-amber-950 dark:text-amber-200">
                  Demo: no money moved.
                </p>
              </div>
              <DialogFooter>
                {/* Plain buttons: DialogClose carries data-slot="dialog-close", which the phone styles size as the corner X. */}
                <Button className={TOUCH} onClick={() => onOpenChange(false)}>
                  Done
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>Pay for your car</DialogTitle>
                <DialogDescription>
                  {what} · Ref. {jobId}
                </DialogDescription>
              </DialogHeader>

              <div className="flex items-baseline justify-between rounded-lg border bg-muted/30 px-3 py-2.5">
                <span className="text-muted-foreground">Total</span>
                <span className="text-xl font-semibold tabular-nums">{amountRon} RON</span>
              </div>

              <fieldset className="grid gap-2" disabled={step === "busy"}>
                <legend className="mb-2 font-medium">How do you want to pay?</legend>
                {METHODS.map(({ id, label, hint, Icon }) => (
                  <label
                    key={id}
                    className="flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors has-checked:border-foreground/60 has-checked:bg-muted/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 max-sm:min-h-11"
                  >
                    <input
                      type="radio"
                      name={`pay-${jobId}`}
                      value={id}
                      checked={method === id}
                      onChange={() => setMethod(id)}
                      className="size-4 accent-foreground dark:scheme-dark"
                    />
                    <Icon className="size-4 text-muted-foreground" aria-hidden />
                    <span className="flex flex-col">
                      <span className="font-medium">{label}</span>
                      <span className="text-xs text-muted-foreground">{hint}</span>
                    </span>
                  </label>
                ))}
              </fieldset>

              <p className="flex gap-2 text-xs text-pretty text-muted-foreground">
                <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                In the live version you enter your card on the payment provider&apos;s secure page, so card details never
                reach the workshop, its records or its assistant.
              </p>
              <p className="rounded-md bg-amber-500/12 px-3 py-2 text-xs text-pretty text-amber-950 dark:text-amber-200">
                <span className="font-medium">Demo: no money moves.</span> Pay marks this booking as paid so you can see
                the whole flow.
              </p>

              {error && (
                <p role="alert" className="flex gap-2 text-sm text-red-700 dark:text-red-300">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                  {error}
                </p>
              )}

              <DialogFooter>
                <Button variant="outline" className={TOUCH} onClick={() => onOpenChange(false)}>
                  Not now
                </Button>
                <Button className={TOUCH} onClick={pay} disabled={step === "busy"}>
                  {step === "busy" ? "Paying…" : `Pay ${amountRon} RON`}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
