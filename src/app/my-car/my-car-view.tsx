"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CopilotSidebar, randomUUID, useAgent, useCopilotKit } from "@copilotkit/react-core/v2";
import { Bell, Car, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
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
      <main className="mx-auto w-full max-w-3xl px-4 py-10">
        <p className="text-sm text-destructive">Your bookings couldn&apos;t load: {error}</p>
        <Button className="mt-3" size="sm" variant="outline" onClick={load}>
          Try again
        </Button>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">My car</h1>
        <p className="text-sm text-muted-foreground">Your bookings and messages from the workshop.</p>
      </header>

      {!data ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : (
        <>
          {data.messages.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Bell className="size-4" aria-hidden /> From the workshop
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {data.messages.map((m) => (
                  <div key={m.id} className="rounded-md border p-2">
                    <p>{m.body}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(m.at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Bookings</h2>
            {data.bookings.length === 0 ? (
              <Card>
                <CardContent className="py-6 text-sm text-muted-foreground">
                  No upcoming bookings.{" "}
                  <Link href="/request" className="font-medium text-foreground underline underline-offset-4">
                    Describe a problem
                  </Link>{" "}
                  to book one.
                </CardContent>
              </Card>
            ) : (
              data.bookings.map((b) => (
                <Card key={b.jobId}>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CardTitle className="text-base">{b.service}</CardTitle>
                      <Badge variant="outline">{STATUS[b.status] ?? b.status}</Badge>
                    </div>
                    <CardDescription className="flex flex-wrap gap-x-4 gap-y-1">
                      <span className="flex items-center gap-1">
                        <Car className="size-3.5" aria-hidden /> {b.car}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="size-3.5" aria-hidden />
                        {b.start ? `${fmtDay(b.day)}, ${b.start}–${b.end}` : "Time to be confirmed"}
                      </span>
                      <span>
                        {b.estimateAccepted ? "Price" : "Up to"} {b.estimateRon} RON
                      </span>
                      <span className="text-xs">Ref. {b.jobId}</span>
                    </CardDescription>
                  </CardHeader>
                  {(b.status === "scheduled" || b.status === "waiting_parts") && (
                    <CardContent>
                      <Button size="sm" variant="outline" disabled={agent.isRunning} onClick={() => askForAnotherTime(b)}>
                        Ask for another time
                      </Button>
                    </CardContent>
                  )}
                </Card>
              ))
            )}
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold">Cars</h2>
            <ul className="text-sm text-muted-foreground">
              {data.cars.map((c) => (
                <li key={c.vehicleId}>
                  {c.car} · {c.plate}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      <CopilotSidebar agentId={FRONTDESK} open={chatOpen} onOpenChange={setChatOpen} />
    </main>
  );
}
