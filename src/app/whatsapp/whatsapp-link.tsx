"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, BellOff, Car, CircleAlert, CircleCheck, Clock, Link2Off, Loader2, MessageCircle } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export type LinkAction = "confirm" | "stop";
export type LinkStatus = "valid" | "done" | "expired" | "invalid";

// What the person sees for each link and state. "just" = they tapped the button on this page.
type Shown = LinkStatus | "just";
type Copy = { icon: typeof Car; tone: "ok" | "info" | "warn"; title: string; body: (car: string) => string };

const COPY: Record<LinkAction, Record<Shown, Copy>> = {
  confirm: {
    valid: {
      icon: MessageCircle,
      tone: "info",
      title: "Confirm WhatsApp updates",
      body: (car) =>
        `Tap the button to get updates about your ${car} on WhatsApp. Our AI assistant will use your phone number only to send them, and you can stop at any time.`,
    },
    just: {
      icon: CircleCheck,
      tone: "ok",
      title: "You're all set",
      body: (car) =>
        `Updates about your ${car} will arrive on WhatsApp. To stop them, tap the stop link in any message or turn them off on your account.`,
    },
    done: {
      icon: CircleCheck,
      tone: "ok",
      title: "You're all set",
      body: () => "You've already confirmed: WhatsApp updates are on. Nothing more to do here.",
    },
    expired: {
      icon: Clock,
      tone: "warn",
      title: "This link has expired",
      body: () => "Confirmation links work for a limited time. Sign in and send yourself a new one from your account.",
    },
    invalid: {
      icon: Link2Off,
      tone: "warn",
      title: "This link doesn't work",
      body: () =>
        "It may be cut short or mistyped. Open it again from the WhatsApp message, or manage your updates from your account.",
    },
  },
  stop: {
    valid: {
      icon: BellOff,
      tone: "info",
      title: "Stop WhatsApp updates",
      body: (car) =>
        `Tap the button and we'll stop sending updates about your ${car} on WhatsApp. The AI assistant won't use your phone number any more. You'll still see every update on My car.`,
    },
    just: {
      icon: CircleCheck,
      tone: "ok",
      title: "WhatsApp updates are off",
      body: () => "We won't send you any more WhatsApp messages. You'll still see every update on My car.",
    },
    done: {
      icon: CircleCheck,
      tone: "ok",
      title: "Updates are already off",
      body: () => "We won't send you WhatsApp messages. You can turn them on again from your account.",
    },
    expired: {
      icon: Clock,
      tone: "warn",
      title: "This link has expired",
      body: () => "You can still stop WhatsApp updates: sign in and turn them off on your account. It takes one tap.",
    },
    invalid: {
      icon: Link2Off,
      tone: "warn",
      title: "This link doesn't work",
      body: () =>
        "It may be cut short or mistyped. Open it again from the WhatsApp message, or turn updates off on your account.",
    },
  },
};

const BUTTON: Record<LinkAction, { label: string; busy: string }> = {
  confirm: { label: "Confirm WhatsApp updates", busy: "Confirming…" },
  stop: { label: "Stop WhatsApp updates", busy: "Stopping…" },
};

const TONE = {
  ok: "border-emerald-600/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  info: "bg-card text-foreground",
  warn: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
} as const;

/**
 * The page a WhatsApp link opens. Opening it changes nothing (link previews open links):
 * only the one button POSTs the token.
 */
export function WhatsAppLink({
  action,
  status,
  car,
  token,
}: {
  action: LinkAction;
  status: LinkStatus;
  car: string | null;
  token: string;
}) {
  const [shown, setShown] = useState<Shown>(status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  // The heading changes under the button, which disappears: move focus there, so it's read out.
  useEffect(() => {
    if (shown === "just") headingRef.current?.focus();
  }, [shown]);
  const copy = COPY[action][shown];
  const Icon = copy.icon;
  const carName = car ?? "car";

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/whatsapp/${action}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body?.ok !== true) {
        setError(
          typeof body?.error === "string" && body.error
            ? body.error.replace(/\.?$/, ".")
            : "Something went wrong on our side. Try again in a moment.",
        );
        return;
      }
      setShown("just");
    } catch {
      setError("We couldn't reach the workshop. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <LinkShell>
      <span className={cn("grid size-12 place-items-center rounded-2xl border", TONE[copy.tone])}>
        <Icon aria-hidden className="size-6" />
      </span>
      <div className="flex flex-col gap-3">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-2xl leading-tight font-semibold tracking-tight text-balance outline-none sm:text-3xl"
        >
          {copy.title}
        </h1>
        {car && (shown === "valid" || shown === "just") && (
          <p className="inline-flex items-center gap-2 self-start rounded-full border bg-card px-3 py-1 text-sm font-medium">
            <Car aria-hidden className="size-4 text-muted-foreground" />
            {car}
          </p>
        )}
        <p className="text-pretty text-muted-foreground">{copy.body(carName)}</p>
      </div>

      {shown === "valid" && (
        <div className="flex flex-col gap-3">
          {error && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-red-800 dark:text-red-300"
            >
              <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              <span className="text-pretty">
                <span className="font-medium">
                  {action === "confirm" ? "We couldn't confirm just now." : "We couldn't stop them just now."}
                </span>{" "}
                {error}
              </span>
            </p>
          )}
          <Button
            size="lg"
            variant={action === "stop" ? "outline" : "default"}
            onClick={send}
            disabled={busy}
            className="h-12 w-full gap-2 text-base sm:h-11 sm:w-auto sm:self-start sm:text-sm"
          >
            {busy && <Loader2 aria-hidden className="animate-spin" />}
            {busy ? BUTTON[action].busy : error ? "Try again" : BUTTON[action].label}
          </Button>
        </div>
      )}

      {shown !== "valid" && (
        <div className="flex flex-col gap-2 sm:flex-row">
          {shown === "expired" || shown === "invalid" ? (
            <Link href="/account#whatsapp" className={cn(buttonVariants({ size: "lg" }), "h-12 gap-2 text-base sm:h-11 sm:text-sm")}>
              {shown === "expired" && action === "confirm" ? "Send a new link" : "Open your account"}
              <ArrowRight data-icon="inline-end" aria-hidden />
            </Link>
          ) : (
            <Link href="/my-car" className={cn(buttonVariants({ size: "lg" }), "h-12 gap-2 text-base sm:h-11 sm:text-sm")}>
              Go to My car
              <ArrowRight data-icon="inline-end" aria-hidden />
            </Link>
          )}
        </div>
      )}

      {(shown === "expired" || shown === "invalid") && (
        <p className="text-sm text-muted-foreground">You&apos;ll be asked to sign in first if you aren&apos;t already.</p>
      )}
    </LinkShell>
  );
}

function LinkShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 py-10 sm:justify-center sm:py-20">
      <div className="flex flex-col gap-6">{children}</div>
      <p className="mt-10 text-sm text-pretty text-muted-foreground">
        How we use your phone number:{" "}
        <Link
          href="/terms#whatsapp"
          className="rounded-sm font-medium text-foreground underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:inline-flex max-sm:min-h-11 max-sm:items-center"
        >
          terms and privacy
        </Link>
        .
      </p>
    </main>
  );
}

/** While the server checks the link. */
export function WhatsAppLinkSkeleton() {
  return (
    <LinkShell>
      <div aria-busy="true" className="flex flex-col gap-6">
        <p role="status" className="sr-only">
          Checking your link…
        </p>
        <Skeleton className="size-12 rounded-2xl" />
        <div className="flex flex-col gap-3">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-7 w-32 rounded-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
        </div>
        <Skeleton className="h-12 w-full rounded-lg sm:h-11 sm:w-56" />
      </div>
    </LinkShell>
  );
}

/** The server couldn't check the link (database down): nothing changed, try again. */
export function WhatsAppLinkError() {
  return (
    <LinkShell>
      <span className={cn("grid size-12 place-items-center rounded-2xl border", TONE.warn)}>
        <CircleAlert aria-hidden className="size-6" />
      </span>
      <div role="alert" className="flex flex-col gap-3">
        <h1 className="text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-3xl">
          We couldn&apos;t check this link
        </h1>
        <p className="text-pretty text-muted-foreground">
          Something went wrong on our side. Nothing has changed: try again in a moment.
        </p>
      </div>
      <Button
        size="lg"
        onClick={() => window.location.reload()}
        className="h-12 w-full text-base sm:h-11 sm:w-auto sm:self-start sm:text-sm"
      >
        Try again
      </Button>
    </LinkShell>
  );
}
