import { CalendarClock, CircleCheck, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatPrice, job } from "./catalog";

// Two requests and what the assistant answers: a job from the price list, and a
// problem that goes to a mechanic. Sample data, no API call.
const EXAMPLES = [
  {
    customer: "My left tail light is out. I think it's just the bulb.",
    outcome: "priced",
    reply: "That's on our price list.",
    booking: { job: job("CAT-BULB"), slot: "Tomorrow, 09:30" },
  },
  {
    customer: "There's a knocking noise from the front when I brake.",
    outcome: "mechanic",
    reply: "We won't guess at a noise. A mechanic will take a look.",
    booking: { job: job("CAT-DIAG"), slot: "Today, 15:00" },
  },
] as const;

const OUTCOME = {
  priced: {
    label: "Price right away",
    icon: CircleCheck,
    tone: "text-emerald-700 dark:text-emerald-400",
    rule: "border-emerald-600/25 bg-emerald-50 dark:border-emerald-400/20 dark:bg-emerald-400/10",
  },
  mechanic: {
    label: "A mechanic takes a look",
    icon: Wrench,
    tone: "text-amber-800 dark:text-amber-400",
    rule: "border-amber-600/30 bg-amber-50 dark:border-amber-400/20 dark:bg-amber-400/10",
  },
} as const;

export function ExampleRequests() {
  return (
    <figure className="rounded-[1.5rem] bg-background p-4 text-foreground shadow-[0_28px_56px_-24px_oklch(0.28_0.07_46/0.55)] ring-1 ring-amber-950/10 selection:bg-amber-200 selection:text-foreground sm:p-5 dark:bg-card dark:ring-white/10 dark:selection:bg-amber-500/40">
      <figcaption className="flex items-center gap-3 border-b pb-3.5">
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-amber-400 text-amber-950">
          <Wrench className="size-4.5" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-sm font-medium">Workshop assistant</span>
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span aria-hidden className="size-1.5 rounded-full bg-emerald-500" />
            Online now
          </span>
        </span>
        <span className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">Example</span>
      </figcaption>

      <ol className="flex flex-col gap-4 pt-4">
        {EXAMPLES.map((ex, i) => {
          const o = OUTCOME[ex.outcome];
          const Icon = o.icon;
          return (
            <li
              key={ex.outcome}
              className="flex flex-col gap-2 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-500 motion-safe:ease-out motion-safe:fill-mode-both"
              style={{ animationDelay: `${200 + i * 450}ms` }}
            >
              <p className="max-w-[85%] self-end rounded-2xl rounded-br-md bg-foreground px-4 py-2.5 text-sm text-pretty text-background">
                {ex.customer}
              </p>

              <div className={cn("max-w-[92%] rounded-2xl rounded-bl-md border px-4 py-3", o.rule)}>
                <p className={cn("flex items-center gap-1.5 text-xs font-medium", o.tone)}>
                  <Icon aria-hidden className="size-3.5" />
                  {o.label}
                </p>
                <p className="mt-1 text-sm text-pretty">{ex.reply}</p>
                <dl className="mt-2.5 grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 border-t border-current/10 pt-2.5 text-sm">
                  <dt className="font-medium">{ex.booking.job.name}</dt>
                  <dd className="text-right font-semibold tabular-nums">{formatPrice(ex.booking.job)}</dd>
                  <dt className="col-span-2 flex items-center gap-1.5 text-muted-foreground">
                    <CalendarClock aria-hidden className="size-3.5" />
                    First free slot: {ex.booking.slot}
                  </dt>
                </dl>
              </div>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
