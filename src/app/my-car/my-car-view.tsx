"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CopilotSidebar, randomUUID, useAgent, useCopilotKit } from "@copilotkit/react-core/v2";
import { ArrowRight, Bell, CalendarClock, CalendarPlus, Car, Clock, RotateCw, TriangleAlert } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { BookingTimeline } from "@/components/booking-timeline";
import { CancelBooking } from "@/components/car-status-card";
import { FRONTDESK, fmtDay } from "@/components/frontdesk-tools";
import { PayOnline } from "@/components/pay-online";
import { CHAT_INPUT, CHAT_MESSAGE_VIEW } from "@/app/assistant/chat-slots";
import { CHAT_TOUCH } from "@/app/assistant/chat-slots";
import { SentOnWhatsApp, WhatsAppCardLine, type WhatsAppState } from "@/components/whatsapp-toggle";

interface Booking {
  jobId: string;
  car: string;
  service: string;
  day: string;
  start: string | null;
  end: string | null;
  status: string;
  estimateRon: number;
  estimateAccepted: boolean;
  canMove?: boolean;
  canCancel?: boolean;
  canPay?: boolean;
  paid?: boolean;
}
interface MyCar {
  firstName: string;
  cars: { vehicleId: string; car: string; plate: string }[];
  bookings: Booking[];
  messages: {
    id: string;
    jobId: string | null;
    body: string;
    at: string;
    whatsappState?: "sent" | "failed" | "skipped" | null;
  }[];
  // From #185. `enabled: false`: the workshop hasn't bought the add-on, so nothing about WhatsApp shows.
  whatsapp?: { enabled: boolean; state: WhatsAppState };
}

const STATUS: Record<string, string> = {
  scheduled: "Booked",
  in_progress: "In the workshop",
  waiting_parts: "Waiting for parts",
  done: "Ready",
};

type LoadError = "network" | "server" | "signed-out";

const LOAD_ERROR: Record<LoadError, { title: string; body: string }> = {
  network: {
    title: "We couldn't reach the workshop",
    body: "Check your connection and try again. Your bookings are safe; nothing changed.",
  },
  server: {
    title: "Your bookings couldn't load",
    body: "Something went wrong on our side. Try again in a moment; your bookings are safe.",
  },
  "signed-out": {
    title: "You're signed out",
    body: "Sign in again to see your bookings and the workshop's messages.",
  },
};

// Small shadcn buttons are 28-32 px: on a phone they get a 44 px target.
const TOUCH = "max-sm:min-h-11";

const when = (b: Booking) => (b.start ? `${fmtDay(b.day)}, ${b.start}` : "a time to be confirmed");

/** One sentence on what changed since the last refresh: moved, new status, new or gone. Empty when nothing did. */
function changes(before: Map<string, Booking>, now: Booking[]): string {
  const said: string[] = [];
  for (const b of now) {
    const old = before.get(b.jobId);
    if (!old) said.push(`New booking: ${b.service}, ${when(b)}.`);
    else if (old.day !== b.day || old.start !== b.start) said.push(`${b.service} moved to ${when(b)}.`);
    else if (old.status !== b.status) said.push(`${b.service}: ${STATUS[b.status] ?? b.status}.`);
  }
  const ids = new Set(now.map((b) => b.jobId));
  for (const old of before.values()) if (!ids.has(old.jobId)) said.push(`${old.service} is no longer booked.`);
  return said.join(" ");
}

/** A message from the last 24 hours counts as new. */
const isFresh = (m: { at: string }) => Date.now() - new Date(m.at).getTime() < 24 * 60 * 60 * 1000;

export function MyCarView() {
  const { agent } = useAgent({ agentId: FRONTDESK });
  const { copilotkit } = useCopilotKit();
  const [data, setData] = useState<MyCar | null>(null);
  const [error, setError] = useState<LoadError | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  // What changed in the bookings since the last refresh, read out once (role="status").
  const [news, setNews] = useState("");
  const seen = useRef<Map<string, Booking> | null>(null);

  // The closed sidebar is hidden from screen readers but its input and buttons stay
  // in the Tab order (axe: aria-hidden-focus). Make it inert while closed.
  useEffect(() => {
    sidebarRef.current?.querySelector("aside")?.toggleAttribute("inert", !chatOpen);
  }, [chatOpen, data]);

  // Escape closes the chat panel (CopilotKit's doesn't), wherever the focus is: after "Ask for another time"
  // it stays on that button.
  useEffect(() => {
    if (!chatOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      // A dialog or menu on top of the page closes first.
      if (document.querySelector("[role=dialog][data-open], [role=menu]")) return;
      setChatOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chatOpen]);

  useEffect(() => {
    // Opened another way (the chat's own button): that button gets the focus back.
    if (chatOpen && !opener.current && document.activeElement instanceof HTMLElement && document.activeElement !== document.body)
      opener.current = document.activeElement;
    if (chatOpen) {
      // Land in the chat's text box, so a keyboard user can type at once (the panel stops being inert first).
      const t = setTimeout(() => sidebarRef.current?.querySelector<HTMLElement>("aside textarea")?.focus(), 50);
      return () => clearTimeout(t);
    }
    if (!opener.current) return;
    const back = opener.current;
    opener.current = null;
    // "Ask for another time" is disabled while the agent answers (or gone after a cancel) and can't take
    // the focus: the chat's own button can.
    if (back.isConnected && !back.matches(":disabled")) back.focus();
    else sidebarRef.current?.querySelector<HTMLElement>("[data-slot=chat-toggle-button]")?.focus();
  }, [chatOpen]);

  // Never shows the raw error: a friendly message for each kind of failure.
  const load = useCallback(
    () =>
      fetch("/api/my-car", { cache: "no-store" })
        .then(async (r): Promise<LoadError | MyCar> =>
          r.status === 401 ? "signed-out" : r.ok ? ((await r.json()) as MyCar) : "server",
        )
        .catch((): LoadError => "network")
        .then((result) => {
          if (typeof result === "string") return setError(result);
          if (seen.current) {
            const said = changes(seen.current, result.bookings);
            if (said) setNews(said);
          }
          seen.current = new Map(result.bookings.map((b) => [b.jobId, b]));
          setData(result);
          setError(null);
        }),
    [],
  );

  async function retry() {
    setRetrying(true);
    await load();
    setRetrying(false);
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 10_000);
    return () => clearInterval(t);
  }, [load]);

  // /my-car#J-107 (from the agent's open_my_car): the bookings arrive after the page,
  // so scroll to the one named in the hash once they're there.
  const scrolledFor = useRef<string | null>(null);
  useEffect(() => {
    const hash = decodeURIComponent(window.location.hash.slice(1));
    if (!data || !hash || scrolledFor.current === hash) return;
    const el = document.getElementById(hash);
    if (!el) return;
    scrolledFor.current = hash;
    el.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    el.focus({ preventScroll: true });
  }, [data]);

  async function askForAnotherTime(b: Booking, from: HTMLElement) {
    opener.current = from;
    setChatOpen(true);
    agent.addMessage({
      id: randomUUID(),
      role: "user",
      content: `I'd like another time for booking ${b.jobId} (${b.service}, ${b.car}, now ${b.start ? `${fmtDay(b.day)} ${b.start}` : "not scheduled"}).`,
    });
    try {
      await copilotkit.runAgent({ agent });
    } catch {
      // The chat shows its own error; the page stays as it is.
    }
    load();
  }

  if (error && !data) {
    const copy = LOAD_ERROR[error];
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-10 sm:px-6 sm:py-14 [--muted-foreground:oklch(0.44_0_0)] dark:[--muted-foreground:oklch(0.708_0_0)]">
        <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-dashed bg-card px-6 py-14 text-center">
          <TriangleAlert className="size-8 text-red-700 dark:text-red-300" aria-hidden />
          <div>
            <h1 className="font-medium">{copy.title}</h1>
            <p className="mt-1 max-w-[44ch] text-sm text-pretty text-muted-foreground">{copy.body}</p>
          </div>
          {error === "signed-out" ? (
            <Link href="/sign-in?next=/my-car" className={cn(buttonVariants({ size: "sm" }), TOUCH)}>
              Sign in again
            </Link>
          ) : (
            <Button size="sm" variant="outline" className={TOUCH} onClick={retry} disabled={retrying}>
              <RotateCw data-icon="inline-start" aria-hidden className={cn(retrying && "animate-spin")} />
              {retrying ? "Trying again…" : "Try again"}
            </Button>
          )}
        </div>
      </main>
    );
  }

  const fresh = data ? data.messages.filter(isFresh) : [];

  return (
    // Projector: a darker muted grey on this page (7.6:1 on white, 4.9:1 washed out, instead of 4.7:1 and 3.4:1).
    // The chat panel starts below the site header (57 px), as on the board, so the theme toggle and
    // Sign out stay in reach with the chat open; the header reads data-chat-below-header to span the page.
    <main
      data-chat-below-header
      className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 pt-8 pb-12 sm:px-6 sm:pt-12 [--muted-foreground:oklch(0.44_0_0)] dark:[--muted-foreground:oklch(0.708_0_0)] [html:not(.dark)_&_[data-copilotkit]]:[--muted-foreground:oklch(0.44_0_0)]! [&_[data-copilot-sidebar]]:top-[3.5625rem]! [&_[data-copilot-sidebar]]:h-[calc(100dvh-3.5625rem)]! [&_[data-copilot-sidebar]]:max-h-[calc(100dvh-3.5625rem)]!"
    >
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium text-muted-foreground">My car</p>
        <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
          {data ? `Hello, ${data.firstName}` : "Your bookings"}
        </h1>
        <p className="max-w-[56ch] text-pretty text-muted-foreground">
          Follow your bookings here. If the workshop has to change a time, you&apos;ll see it on this page and can ask for
          another one.
        </p>
      </header>

      <p role="status" className="sr-only">
        {news}
      </p>

      {data && error && (
        // A later refresh failed: keep what we have, and say so.
        <div
          role="status"
          className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-sm"
        >
          <TriangleAlert className="size-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden />
          <p className="min-w-0 flex-1 text-pretty">
            {error === "signed-out"
              ? "You're signed out, so this page can't update."
              : "We couldn't refresh this page. You're seeing your bookings as they were a moment ago."}
          </p>
          {error === "signed-out" ? (
            <Link href="/sign-in?next=/my-car" className={cn(buttonVariants({ size: "sm", variant: "outline" }), TOUCH)}>
              Sign in again
            </Link>
          ) : (
            <Button size="sm" variant="outline" className={TOUCH} onClick={retry} disabled={retrying}>
              <RotateCw data-icon="inline-start" aria-hidden className={cn(retrying && "animate-spin")} />
              {retrying ? "Trying again…" : "Try again"}
            </Button>
          )}
        </div>
      )}

      {!data ? (
        <MyCarSkeleton />
      ) : (
        <>
          {data.messages.length > 0 && (
            <section
              aria-labelledby="messages"
              className={cn(
                "overflow-hidden rounded-xl border bg-card shadow-xs",
                fresh.length > 0 && "border-amber-500/40 ring-1 ring-amber-500/20",
              )}
            >
              <div
                className={cn(
                  "flex flex-wrap items-center gap-x-2 gap-y-1 border-b px-4 py-3",
                  fresh.length > 0 ? "bg-amber-500/10" : "bg-muted/40",
                )}
              >
                <Bell
                  className={cn("size-4", fresh.length > 0 ? "text-amber-700 dark:text-amber-300" : "text-muted-foreground")}
                  aria-hidden
                />
                <h2 id="messages" className="font-semibold">
                  From the workshop
                </h2>
                {fresh.length > 0 && (
                  <span className="ml-auto rounded-full bg-amber-400 px-2 py-0.5 text-xs font-medium text-amber-950">
                    {fresh.length} new
                  </span>
                )}
                <WhatsAppCardLine whatsapp={data.whatsapp} onChange={load} />
              </div>
              <ul className="divide-y">
                {data.messages.map((m) => (
                  <li key={m.id} className="flex gap-3 px-4 py-3 text-sm">
                    <span
                      aria-hidden
                      className={cn("mt-1.5 size-2 shrink-0 rounded-full", isFresh(m) ? "bg-amber-500" : "bg-transparent")}
                    />
                    <div className="min-w-0">
                      <p className={cn("text-pretty", isFresh(m) && "font-medium")}>{m.body}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                        <span>
                          {new Date(m.at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                          {m.jobId && <> · Ref. {m.jobId}</>}
                          {isFresh(m) && <span className="sr-only"> (new)</span>}
                        </span>
                        {data.whatsapp?.enabled && m.whatsappState === "sent" && <SentOnWhatsApp />}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="bookings" className="flex flex-col gap-3">
            <h2 id="bookings" className="text-xl font-semibold tracking-tight">
              Bookings
            </h2>
            {data.bookings.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed bg-card px-6 py-12 text-center">
                <CalendarPlus className="size-8 text-muted-foreground" aria-hidden />
                <div>
                  <p className="font-medium">No bookings yet</p>
                  <p className="mt-1 max-w-[40ch] text-sm text-pretty text-muted-foreground">
                    Tell us what your car is doing. Simple jobs get a price and a slot straight away.
                  </p>
                </div>
                <Link href="/assistant" className={cn(buttonVariants({ size: "sm" }), "gap-1.5", TOUCH)}>
                  Describe a problem
                  <ArrowRight data-icon="inline-end" aria-hidden />
                </Link>
              </div>
            ) : (
              <ul className="flex flex-col gap-3">
                {data.bookings.map((b) => (
                  <li
                    key={b.jobId}
                    id={b.jobId}
                    tabIndex={-1}
                    className="scroll-mt-20 overflow-hidden rounded-xl border bg-card shadow-xs outline-none target:ring-2 target:ring-sky-600/60 focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold text-pretty">{b.service}</h3>
                          <StatusPill status={b.status} />
                        </div>
                        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                          <Car className="size-3.5 shrink-0" aria-hidden /> {b.car}
                          <span className="text-[0.8125rem]">· Ref. {b.jobId}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2 text-sm sm:flex-col sm:items-end sm:gap-0.5 sm:text-right">
                        <span className="flex items-center gap-1.5 font-medium tabular-nums">
                          <Clock className="size-3.5 text-muted-foreground sm:hidden" aria-hidden />
                          {b.start ? `${fmtDay(b.day)}, ${b.start}–${b.end}` : "Time to be confirmed"}
                        </span>
                        <span className="text-muted-foreground tabular-nums">
                          {b.paid ? "Paid" : b.estimateAccepted || b.status === "done" ? "Price" : "Up to"} {b.estimateRon} RON
                        </span>
                      </div>
                    </div>
                    <BookingTimeline
                      jobId={b.jobId}
                      limit={3}
                      // A new status from the timeline: refresh the pill and the buttons now, not in 10 s.
                      onChange={(l) => {
                        if (l.status && l.status !== b.status) load();
                      }}
                      // This page's own refresh saw a new status (e.g. "Not done yet"): look again.
                      wake={b.status}
                      className="border-t px-4 py-3"
                    />
                    {(b.canMove || b.canCancel) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/30 px-4 py-2.5">
                        <p className="text-xs text-muted-foreground">Doesn&apos;t suit you?</p>
                        {/* Cancel booking and its "Yes, cancel" / "Keep it" come from the shared CancelBooking: 44 px here too. */}
                        <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:[&_button]:min-h-11 max-sm:[&>*]:flex-1">
                          {b.canCancel && (
                            <CancelBooking jobId={b.jobId} what={`${b.service}, ${b.car}`} onChange={() => load()} />
                          )}
                          {b.canMove && (
                            <Button
                              size="sm"
                              variant="outline"
                              className={TOUCH}
                              disabled={agent.isRunning}
                              onClick={(e) => askForAnotherTime(b, e.currentTarget)}
                            >
                              <CalendarClock data-icon="inline-start" aria-hidden />
                              Ask for another time
                            </Button>
                          )}
                        </div>
                      </div>
                    )}
                    {(b.canPay || b.paid) && (
                      <PayOnline
                        jobId={b.jobId}
                        what={`${b.service}, ${b.car}`}
                        amountRon={b.estimateRon}
                        paid={!!b.paid}
                        onPaid={() => load()}
                      />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {data.cars.length > 0 && (
            <section aria-labelledby="cars" className="flex flex-col gap-3">
              <h2 id="cars" className="text-xl font-semibold tracking-tight">
                {data.cars.length === 1 ? "Your car" : "Your cars"}
              </h2>
              <ul className="flex flex-wrap gap-2">
                {data.cars.map((c) => (
                  <li key={c.vehicleId} className="flex items-center gap-3 rounded-lg border bg-card px-3 py-2 text-sm">
                    <Car className="size-4 text-muted-foreground" aria-hidden />
                    <span className="font-medium">{c.car}</span>
                    {c.plate && (
                      <span className="rounded border border-foreground/20 px-1.5 py-0.5 font-mono text-xs tracking-wide uppercase">
                        {c.plate}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <div
        ref={sidebarRef}
        className={cn("contents max-sm:[&_aside_button[aria-label='Close']]:size-11", CHAT_TOUCH)}
      >
        <CopilotSidebar
          agentId={FRONTDESK}
          open={chatOpen}
          onOpenChange={setChatOpen}
          messageView={CHAT_MESSAGE_VIEW}
          input={CHAT_INPUT}
          // Not CopilotKit's "CopilotKit Chat" / "Copilot chat sidebar", which screen readers read too.
          labels={{ modalHeaderTitle: "Workshop assistant", sidebarLabel: "Workshop assistant" }}
        />
      </div>
    </main>
  );
}

const STATUS_TONE: Record<string, string> = {
  scheduled: "bg-sky-500/12 text-sky-900 dark:text-sky-300",
  in_progress: "bg-violet-500/12 text-violet-900 dark:text-violet-300",
  waiting_parts: "bg-amber-500/15 text-amber-900 dark:text-amber-300",
  done: "bg-emerald-500/15 text-emerald-900 dark:text-emerald-300",
};

function StatusPill({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[0.8125rem] font-medium",
        STATUS_TONE[status] ?? "bg-muted text-muted-foreground",
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {STATUS[status] ?? status}
    </span>
  );
}

function MyCarSkeleton() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3">
      <span className="sr-only">Loading your bookings…</span>
      <Skeleton className="h-6 w-28" />
      {[0, 1].map((i) => (
        <div key={i} className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:justify-between">
          <div className="flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
            <Skeleton className="h-4 w-56 max-w-full" />
          </div>
          <div className="space-y-2 sm:items-end">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-4 w-24 sm:ml-auto" />
          </div>
        </div>
      ))}
    </div>
  );
}
