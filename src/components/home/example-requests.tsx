import { CalendarClock, CircleCheck, Radio, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDuration, formatPrice, job } from "./catalog";

// Three requests and what the assistant answers: a simple job, a complex problem
// and a status question. Sample data, no API call.
const EXAMPLES = [
  {
    customer: "My left tail light is out. I think it's just the bulb.",
    outcome: "priced",
    reply: "That's on our price list.",
    booking: { job: job("CAT-BULB"), slot: "Tomorrow, 09:30" },
  },
  {
    customer: "There's a knocking noise from the front when I brake slowly.",
    outcome: "mechanic",
    reply: "A noise can have many causes, so we won't guess. A mechanic needs to look at it.",
    booking: { job: job("CAT-DIAG"), slot: "Today, 15:00" },
  },
  {
    customer: "What's the status of my car?",
    outcome: "status",
    reply: "Clutch replacement, Ford Focus 2015: repairs started at 08:05.",
    booking: null,
  },
] as const;

const OUTCOME = {
  priced: {
    label: "Price range right away",
    icon: CircleCheck,
    tone: "text-emerald-700 dark:text-emerald-400",
    rule: "border-emerald-600/25 bg-emerald-50/60 dark:border-emerald-400/20 dark:bg-emerald-400/5",
  },
  mechanic: {
    label: "Goes to a mechanic",
    icon: Wrench,
    tone: "text-amber-700 dark:text-amber-400",
    rule: "border-amber-600/25 bg-amber-50/60 dark:border-amber-400/20 dark:bg-amber-400/5",
  },
  status: {
    label: "Live status",
    icon: Radio,
    tone: "text-sky-700 dark:text-sky-400",
    rule: "border-sky-600/25 bg-sky-50/60 dark:border-sky-400/20 dark:bg-sky-400/5",
  },
} as const;

export function ExampleRequests() {
  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="flex items-baseline justify-between gap-4 text-sm">
        <span className="font-medium">What you get back</span>
        <span className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">
          Example
        </span>
      </figcaption>

      <ol className="flex flex-col gap-4">
        {EXAMPLES.map((ex, i) => {
          const o = OUTCOME[ex.outcome];
          const Icon = o.icon;
          return (
            <li
              key={ex.outcome}
              className="flex flex-col gap-2 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-500 motion-safe:ease-out motion-safe:fill-mode-both"
              style={{ animationDelay: `${150 + i * 250}ms` }}
            >
              <p className="max-w-[85%] self-end rounded-2xl rounded-br-md bg-foreground px-4 py-2.5 text-sm text-pretty text-background">
                {ex.customer}
              </p>

              <div className={cn("max-w-[92%] rounded-2xl rounded-bl-md border px-4 py-3", o.rule)}>
                <p className={cn("flex items-center gap-1.5 text-xs font-medium", o.tone)}>
                  <Icon aria-hidden className="size-3.5" />
                  {o.label}
                </p>
                <p className="mt-1.5 text-sm text-pretty">{ex.reply}</p>
                {ex.booking && (
                  <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 border-t border-current/10 pt-3 text-sm">
                    <dt className="font-medium">{ex.booking.job.name}</dt>
                    <dd className="text-right font-medium tabular-nums">{formatPrice(ex.booking.job)}</dd>
                    <dt className="flex items-center gap-1.5 text-muted-foreground">
                      <CalendarClock aria-hidden className="size-3.5" />
                      First free slot: {ex.booking.slot}
                    </dt>
                    <dd className="text-right text-muted-foreground tabular-nums">
                      {formatDuration(ex.booking.job)}
                    </dd>
                  </dl>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
