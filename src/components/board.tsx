"use client";

import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";

// Minimal board for the skeleton: one row per lift, 08:00-18:00.
// The polished board is a teammate's issue; keep its props and data shape.

interface Job {
  id: string;
  vehicle: string;
  customerName: string;
  work: string;
  start: string | null;
  end: string | null;
  liftId: string | null;
  mechanicId: string | null;
  status: string;
}
interface Plan {
  day: string;
  lifts: { id: string; name: string; kind: string }[];
  mechanics: { id: string; name: string }[];
  outages: { liftId: string; fromDay: string; untilDay: string; reason: string }[];
  jobs: Job[];
}

const DAY_START = 8 * 60;
const DAY_END = 18 * 60;
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const pct = (t: string) => ((toMin(t) - DAY_START) / (DAY_END - DAY_START)) * 100;

export function Board() {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/board")
        .then(async (r) => (r.ok ? r.json() : Promise.reject((await r.json()).error)))
        .then((p) => alive && (setPlan(p), setError(null)))
        .catch((e) => alive && setError(String(e)));
    load();
    const t = setInterval(load, 4000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  if (error && !plan) return <p className="text-sm text-destructive">The board couldn&apos;t load: {error}</p>;
  if (!plan)
    return (
      <div className="space-y-3">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );

  const mechName = (id: string | null) => plan.mechanics.find((m) => m.id === id)?.name ?? "";
  const hours = Array.from({ length: 11 }, (_, i) => 8 + i);

  return (
    <div className="space-y-2">
      <div className="relative ml-28 h-5 text-xs text-muted-foreground">
        {hours.map((h) => (
          <span key={h} className="absolute -translate-x-1/2" style={{ left: `${((h * 60 - DAY_START) / (DAY_END - DAY_START)) * 100}%` }}>
            {String(h).padStart(2, "0")}:00
          </span>
        ))}
      </div>
      {plan.lifts.map((lift) => {
        const out = plan.outages.find((o) => o.liftId === lift.id && o.fromDay <= plan.day && plan.day <= o.untilDay);
        const jobs = plan.jobs.filter((j) => j.liftId === lift.id && j.start && j.end);
        return (
          <div key={lift.id} className="flex items-stretch gap-2">
            <div className="w-26 shrink-0 text-sm">
              <p className="font-medium">{lift.name}</p>
              <p className="text-xs text-muted-foreground">{lift.kind}</p>
            </div>
            <div className={`relative h-16 flex-1 rounded-md border ${out ? "bg-destructive/10" : "bg-muted/30"}`}>
              {out && (
                <span className="absolute inset-0 grid place-items-center text-xs text-destructive">
                  Out of service until {out.untilDay}
                </span>
              )}
              {jobs.map((j) => (
                <div
                  key={j.id}
                  className="absolute top-1 bottom-1 overflow-hidden rounded border bg-background px-1.5 py-0.5 text-[11px] leading-tight shadow-xs"
                  style={{ left: `${pct(j.start!)}%`, width: `${pct(j.end!) - pct(j.start!)}%` }}
                  title={`${j.id} ${j.vehicle} · ${j.customerName} · ${j.work} · ${j.start}-${j.end} · ${mechName(j.mechanicId)}`}
                >
                  <p className="truncate font-medium">{j.vehicle}</p>
                  <p className="truncate text-muted-foreground">{j.work}</p>
                  <p className="truncate text-muted-foreground">{mechName(j.mechanicId)}</p>
                </div>
              ))}
            </div>
          </div>
        );
      })}
      {plan.jobs.length === 0 && <p className="text-sm text-muted-foreground">No jobs booked for {plan.day}.</p>}
    </div>
  );
}
