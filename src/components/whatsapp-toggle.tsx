"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCheck, CircleAlert, Loader2, MessageCircle, RotateCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

// WhatsApp status updates (#185): a paid add-on the workshop buys. The agent may use the
// customer's phone number only after two confirmations (the sign-up box, then a tap on
// the link in the WhatsApp message), and the customer can stop at any time.
// `enabled: false` means the workshop hasn't bought the add-on: show nothing about WhatsApp.

export type WhatsAppState = "off" | "pending" | "confirmed" | "opted_out";
export interface WhatsAppStatus {
  enabled: boolean;
  state: WhatsAppState;
  trialOnly: boolean;
}
type Action = "enable" | "disable" | "resend";

const API = "/api/whatsapp";

/** GET (no action) or POST an action. Throws an Error whose message is safe to show. */
export async function whatsapp(action?: Action): Promise<WhatsAppStatus> {
  let res: Response;
  try {
    res = await fetch(API, {
      method: action ? "POST" : "GET",
      cache: "no-store",
      headers: action ? { "content-type": "application/json" } : undefined,
      body: action ? JSON.stringify({ action }) : undefined,
    });
  } catch {
    throw new Error("We couldn't reach the workshop. Check your connection and try again.");
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok || typeof body?.enabled !== "boolean") {
    // The server's reasons are fixed sentences (e.g. "Wait a few minutes before asking for another link").
    const reason = typeof body?.error === "string" && body.error ? body.error.replace(/\.?$/, ".") : null;
    throw new Error(reason ?? "Something went wrong on our side. Try again in a moment.");
  }
  return body as WhatsAppStatus;
}

const DONE: Record<Action, (s: WhatsAppStatus) => { title: string; description: string }> = {
  enable: () => ({
    title: "Check WhatsApp",
    description: "We've sent a message to your phone. Tap the link in it to confirm, and your updates start.",
  }),
  resend: () => ({ title: "New link sent", description: "Check WhatsApp and tap the link in the newest message." }),
  disable: (s) =>
    s.state === "off" || s.state === "opted_out"
      ? { title: "WhatsApp updates are off", description: "You'll still see every update on My car." }
      : { title: "Done", description: "Your WhatsApp settings are saved." },
};

/* ------------------------------------------------------------------ Account */

type Load = { status: WhatsAppStatus | null; error: string | null; loading: boolean };
const Ctx = createContext<(Load & { set: (s: WhatsAppStatus) => void; reload: () => void }) | null>(null);

/**
 * Loads the customer's WhatsApp status once and shares it with the row's line and buttons
 * (they sit in a server-rendered SettingRow). With `hideWhenDisabled`, nothing renders while
 * the add-on isn't bought; a neutral skeleton shows while it's loading.
 */
export function WhatsAppProvider({
  hideWhenDisabled = false,
  children,
}: {
  hideWhenDisabled?: boolean;
  children: React.ReactNode;
}) {
  const [load, setLoad] = useState<Load>({ status: null, error: null, loading: true });
  const fetchStatus = useCallback(
    () =>
      whatsapp().then(
        (status) => setLoad({ status, error: null, loading: false }),
        (e: Error) => setLoad({ status: null, error: e.message, loading: false }),
      ),
    [],
  );
  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);
  const reload = useCallback(() => {
    setLoad((l) => ({ ...l, loading: true, error: null }));
    fetchStatus();
  }, [fetchStatus]);
  const set = useCallback((status: WhatsAppStatus) => setLoad({ status, error: null, loading: false }), []);

  if (hideWhenDisabled) {
    if (load.loading && !load.status) {
      return (
        <div aria-busy="true" className="flex flex-col gap-3">
          <Skeleton className="h-6 w-48" />
          <div aria-hidden className="flex items-center gap-3 rounded-xl border bg-card px-4 py-4">
            <Skeleton className="size-5 rounded" />
            <Skeleton className="h-4 w-56" />
            <Skeleton className="ml-auto h-8 w-24 rounded-md" />
          </div>
        </div>
      );
    }
    // Couldn't ask: we don't know whether the add-on exists, so don't name it.
    if (load.error) return <SettingsError message={load.error} onRetry={reload} />;
    if (!load.status?.enabled) return null;
  }
  return <Ctx.Provider value={{ ...load, set, reload }}>{children}</Ctx.Provider>;
}

function SettingsError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="flex items-start gap-2 text-pretty">
        <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-red-700 dark:text-red-300" />
        <span>
          <span className="font-medium">Your message settings couldn&apos;t load.</span> {message}
        </span>
      </p>
      <Button variant="outline" onClick={onRetry} className="h-11 shrink-0 sm:h-8">
        <RotateCw data-icon="inline-start" aria-hidden />
        Try again
      </Button>
    </div>
  );
}

const LINE: Record<WhatsAppState, string> = {
  off: "Off. Turn them on and we'll send a WhatsApp message asking you to confirm.",
  pending: "Check WhatsApp to confirm: tap the link in the message we sent you.",
  confirmed: "On. Updates about your repair arrive on WhatsApp as well as on My car.",
  opted_out: "Off: you stopped them. You can turn them on again at any time.",
};

/** The row's sentence: what's true now. Read out when it changes. */
export function WhatsAppLine() {
  const ctx = useContext(Ctx);
  if (!ctx?.status) return <>Loading…</>;
  return (
    <span role="status" className="block">
      {LINE[ctx.status.state]}
      {ctx.status.trialOnly && " In a trial: only the workshop's test phone receives them."}
    </span>
  );
}

/** The row's buttons, one set per state. */
export function WhatsAppToggle() {
  const ctx = useContext(Ctx);
  const [busy, setBusy] = useState<Action | null>(null);
  if (!ctx) return null;
  if (!ctx.status) {
    return ctx.error ? (
      <Button variant="outline" size="sm" onClick={ctx.reload}>
        <RotateCw data-icon="inline-start" aria-hidden />
        Try again
      </Button>
    ) : (
      <Skeleton className="h-8 w-24 rounded-md" />
    );
  }
  const { state } = ctx.status;

  async function run(action: Action) {
    setBusy(action);
    try {
      const next = await whatsapp(action);
      ctx!.set(next);
      const done = DONE[action](next);
      toast.success(done.title, { id: "whatsapp", description: done.description });
    } catch (e) {
      toast.error("That didn't work", { id: "whatsapp", description: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  const btn = (action: Action, label: string, busyLabel: string, variant: "default" | "outline" | "ghost") => (
    <Button key={action} size="sm" variant={variant} onClick={() => run(action)} disabled={busy !== null}>
      {busy === action ? <Loader2 data-icon="inline-start" aria-hidden className="animate-spin" /> : null}
      {busy === action ? busyLabel : label}
    </Button>
  );

  return (
    <div className="flex flex-wrap gap-2">
      {state === "off" && btn("enable", "Turn on", "Turning on…", "default")}
      {state === "opted_out" && btn("enable", "Turn on again", "Turning on…", "default")}
      {state === "pending" && (
        <>
          {btn("resend", "Send again", "Sending…", "outline")}
          {btn("disable", "Cancel", "Cancelling…", "ghost")}
        </>
      )}
      {state === "confirmed" && btn("disable", "Turn off", "Turning off…", "outline")}
    </div>
  );
}

/** The lead's read-only line: is the paid add-on active? */
export function WhatsAppAddonStatus() {
  const ctx = useContext(Ctx);
  if (!ctx || ctx.loading) return <Skeleton className="h-6 w-24 rounded-full" />;
  if (!ctx.status) {
    return (
      <Button variant="outline" size="sm" onClick={ctx.reload}>
        <RotateCw data-icon="inline-start" aria-hidden />
        Couldn&apos;t check. Try again
      </Button>
    );
  }
  const on = ctx.status.enabled;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-sm font-medium",
        on
          ? "border-emerald-600/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
          : "text-muted-foreground",
      )}
    >
      <span aria-hidden className={cn("size-1.5 rounded-full", on ? "bg-emerald-600" : "bg-muted-foreground/60")} />
      {on ? (ctx.status.trialOnly ? "Active (trial)" : "Active") : "Not set up"}
    </span>
  );
}

/* ------------------------------------------------------------------ My car */

/**
 * One line in the header of My car's "From the workshop" card. The page polls /api/my-car,
 * which carries `whatsapp: { enabled, state }`; after a change, `onChange` reloads it.
 */
export function WhatsAppCardLine({
  whatsapp: wa,
  onChange,
}: {
  whatsapp: { enabled: boolean; state: WhatsAppState } | undefined;
  onChange: () => void;
}) {
  const [busy, setBusy] = useState(false);
  if (!wa?.enabled) return null;

  async function turnOff() {
    setBusy(true);
    try {
      await whatsapp("disable");
      toast.success("WhatsApp updates are off", { id: "whatsapp", description: "You'll still see every update here." });
      onChange();
    } catch (e) {
      toast.error("That didn't work", { id: "whatsapp", description: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  const link =
    "rounded-sm font-medium text-foreground underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:-my-3 max-sm:inline-flex max-sm:min-h-11 max-sm:items-center";

  return (
    <p className="flex basis-full flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
      <MessageCircle aria-hidden className="size-3.5 shrink-0" />
      {wa.state === "confirmed" ? (
        <>
          WhatsApp updates: on ·
          <button type="button" onClick={turnOff} disabled={busy} className={cn(link, "disabled:opacity-60")}>
            {busy ? "Turning off…" : "Turn off"}
          </button>
        </>
      ) : wa.state === "pending" ? (
        <>Waiting for your confirmation on WhatsApp</>
      ) : (
        <Link href="/account#whatsapp" className={link}>
          Get these on WhatsApp
        </Link>
      )}
    </p>
  );
}

/** "Also sent on WhatsApp", on a message the notifier delivered. */
export function SentOnWhatsApp() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-600/25 bg-emerald-500/10 px-1.5 py-px text-xs font-medium text-emerald-800 dark:text-emerald-300">
      <CheckCheck aria-hidden className="size-3" />
      Also sent on WhatsApp
    </span>
  );
}
