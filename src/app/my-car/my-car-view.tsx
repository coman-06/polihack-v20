"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CopilotSidebar, randomUUID, useAgent, useCopilotKit } from "@copilotkit/react-core/v2";
import { ArrowRight, Bell, CalendarClock, CalendarPlus, Car, Clock, RotateCw, TriangleAlert } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { FRONTDESK, fmtDay, useFrontDeskTools } from "@/components/frontdesk-tools";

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
}
interface MyCar {
  firstName: string;
  cars: { vehicleId: string; car: string; plate: string }[];
  bookings: Booking[];
  messages: { id: string; jobId: string | null; body: string; at: string }[];
}

const STATUS: Record<string, string> = {
  scheduled: "Booked",
  in_progress: "In the workshop",
  waiting_parts: "Waiting for parts",
  done: "Ready",
};

/** A message from the last 24 hours counts as new. */
const isFresh = (m: { at: string }) => Date.now() - new Date(m.at).getTime() < 24 * 60 * 60 * 1000;

export function MyCarView() {
  useFrontDeskTools();
  const { agent } = useAgent({ agentId: FRONTDESK });
  const { copilotkit } = useCopilotKit();
  const [data, setData] = useState<MyCar | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);

  const load = useCallback(
    () =>
      fetch("/api/my-car")
        .then(async (r) => (r.ok ? r.json() : Promise.reject((await r.json()).error)))
        .then((d) => (setData(d), setError(null)))
        .catch((e) => setError(String(e))),
    [],
  );

  useEffect(() => {
    load();
    const t = setInterval(load, 10_000);
    return () => clearInterval(t);
  }, [load]);

  async function askForAnotherTime(b: Booking) {
    setChatOpen(true);
    agent.addMessage({
      id: randomUUID(),
      role: "user",
      content: `I'd like another time for booking ${b.jobId} (${b.service}, ${b.car}, now ${b.start ? `${fmtDay(b.day)} ${b.start}` : "not scheduled"}).`,
    });
    await copilotkit.runAgent({ agent });
    load();
  }

  if (error && !data) {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-10 sm:px-6 sm:py-14">
        <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-dashed bg-card px-6 py-14 text-center">
          <TriangleAlert className="size-8 text-destructive" aria-hidden />
          <div>
            <p className="font-medium">Your bookings couldn&apos;t load</p>
            <p className="mt-1 text-sm text-muted-foreground">Check your connection and try again. Your bookings are safe.</p>
            <p className="mt-1 font-mono text-xs text-muted-foreground/80">{error}</p>
          </div>
          <Button size="sm" variant="outline" onClick={load}>
            <RotateCw data-icon="inline-start" />
            Try again
          </Button>
        </div>
      </main>
    );
  }

  const fresh = data ? data.messages.filter(isFresh) : [];

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 pt-8 pb-12 sm:px-6 sm:pt-12">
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
                  "flex items-center gap-2 border-b px-4 py-3",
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
                  <span className="ml-auto rounded-full bg-amber-500 px-2 py-0.5 text-xs font-medium text-white dark:text-amber-950">
                    {fresh.length} new
                  </span>
                )}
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
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {new Date(m.at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                        {m.jobId && <> · Ref. {m.jobId}</>}
                        {isFresh(m) && <span className="sr-only"> (new)</span>}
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
                <Link href="/request" className={cn(buttonVariants({ size: "sm" }), "gap-1.5")}>
                  Describe a problem
                  <ArrowRight data-icon="inline-end" aria-hidden />
                </Link>
              </div>
            ) : (
              <ul className="flex flex-col gap-3">
                {data.bookings.map((b) => (
                  <li key={b.jobId} className="overflow-hidden rounded-xl border bg-card shadow-xs">
                    <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold text-pretty">{b.service}</h3>
                          <StatusPill status={b.status} />
                        </div>
                        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                          <Car className="size-3.5 shrink-0" aria-hidden /> {b.car}
                          <span className="text-xs">· Ref. {b.jobId}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2 text-sm sm:flex-col sm:items-end sm:gap-0.5 sm:text-right">
                        <span className="flex items-center gap-1.5 font-medium tabular-nums">
                          <Clock className="size-3.5 text-muted-foreground sm:hidden" aria-hidden />
                          {b.start ? `${fmtDay(b.day)}, ${b.start}–${b.end}` : "Time to be confirmed"}
                        </span>
                        <span className="text-muted-foreground tabular-nums">
                          {b.estimateAccepted ? "Price" : "Up to"} {b.estimateRon} RON
                        </span>
                      </div>
                    </div>
                    {(b.status === "scheduled" || b.status === "waiting_parts") && (
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/30 px-4 py-2.5">
                        <p className="text-xs text-muted-foreground">Doesn&apos;t suit you?</p>
                        <Button size="sm" variant="outline" disabled={agent.isRunning} onClick={() => askForAnotherTime(b)}>
                          <CalendarClock data-icon="inline-start" />
                          Ask for another time
                        </Button>
                      </div>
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

      <CopilotSidebar agentId={FRONTDESK} open={chatOpen} onOpenChange={setChatOpen} />
    </main>
  );
}

const STATUS_TONE: Record<string, string> = {
  scheduled: "bg-sky-500/12 text-sky-800 dark:text-sky-300",
  in_progress: "bg-violet-500/12 text-violet-800 dark:text-violet-300",
  waiting_parts: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  done: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
};

function StatusPill({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium",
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
    <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading your bookings">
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
