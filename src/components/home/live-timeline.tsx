import { CalendarCheck, Car, PackageSearch, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";

// A static picture of the My car timeline, with sample data: no API call. The
// wording matches the real timeline's events (Booked online, Repairs started,
// Paused, waiting for a part).
const EVENTS = [
  { at: "Thu 3 Dec, 16:40", text: "Booked online for Sat 5 Dec, 08:00", icon: CalendarCheck },
  { at: "Sat 5 Dec, 08:05", text: "Repairs started", icon: Wrench },
  { at: "Sat 5 Dec, 09:40", text: "Paused, waiting for a part", icon: PackageSearch },
] as const;

export function LiveTimeline({ className }: { className?: string }) {
  return (
    <figure className={cn("flex flex-col gap-3", className)}>
      <figcaption className="flex items-baseline justify-between gap-4 text-sm">
        <span className="font-medium">On My car</span>
        <span className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">Example</span>
      </figcaption>

      <div className="overflow-hidden rounded-2xl border bg-card shadow-xs">
        <div className="flex items-center gap-3 border-b px-4 py-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted">
            <Car aria-hidden className="size-4.5 text-muted-foreground" />
          </span>
          <div className="min-w-0">
            <p className="font-medium">Clutch replacement</p>
            <p className="text-sm text-muted-foreground">Ford Focus 2015</p>
          </div>
        </div>

        <ol className="flex flex-col px-4 py-4" aria-label="What happened to the car, newest last">
          {EVENTS.map(({ at, text, icon: Icon }, i) => {
            const latest = i === EVENTS.length - 1;
            return (
              <li key={at} className="relative flex gap-3 pb-5 last:pb-0">
                {!latest && (
                  <span aria-hidden className="absolute top-8 bottom-0 left-[0.9375rem] w-px bg-border" />
                )}
                <span
                  className={cn(
                    "relative grid size-8 shrink-0 place-items-center rounded-full border bg-background",
                    latest && "border-amber-600/40 bg-amber-50 text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300",
                  )}
                >
                  <Icon aria-hidden className="size-4" />
                </span>
                <div className="flex min-w-0 flex-col gap-0.5 pt-1">
                  <p className={cn("text-sm text-pretty", latest && "font-medium")}>
                    {text}
                    {latest && (
                      <span className="ml-2 inline-flex items-center rounded-full bg-amber-400 px-1.5 py-px align-[0.1em] text-[0.6875rem] font-medium text-amber-950">
                        Latest
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground tabular-nums">{at}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </figure>
  );
}
