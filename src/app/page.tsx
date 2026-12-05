import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, EyeOff, Stethoscope, UserCheck } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { ExampleRequests } from "@/components/home/example-requests";
import { LiveTimeline } from "@/components/home/live-timeline";
import { PriceList } from "@/components/home/price-list";
import { cn } from "@/lib/utils";
import { APP_NAME, TAGLINE } from "@/lib/brand";

export const metadata: Metadata = {
  title: `${APP_NAME}: car repairs booked online`,
  description: TAGLINE,
};

const STEPS = [
  {
    title: "Describe the problem",
    body: "Write what your car is doing, in your own words. No phone call, no queue at the counter.",
  },
  {
    title: "Get a price, or a mechanic",
    body: "A simple job from our price list gets a price range and a free slot right away. Anything else: a mechanic looks at it first. You get no guesses, and no price before a mechanic has seen the car.",
  },
  {
    title: "Pick a time and confirm",
    body: "Choose one of the free slots. Nothing is booked until you click Confirm.",
  },
  {
    title: "Follow your car live",
    body: "My car shows every step, with its time: booked, repairs started, waiting for a part, ready for pickup.",
  },
];

const TRUST = [
  {
    icon: Stethoscope,
    title: "A mechanic, not the website, decides what's wrong.",
    body: "The website only prices jobs from our list. For anything else, the AI prepares suggestions for the mechanic only: likely causes and what to check first.",
  },
  {
    icon: EyeOff,
    title: "The AI never sees your name, phone or number plate.",
    body: "It works with a booking reference and your car's make, model and year. Your contact details stay with the workshop staff.",
  },
  {
    icon: UserCheck,
    title: "Every change to your booking needs a person's OK.",
    body: "If a lift breaks or a part is late, the AI proposes a new plan and the lead mechanic approves it before your time changes.",
  },
];

export default function Home() {
  return (
    <main className="flex flex-1 flex-col selection:bg-amber-200 selection:text-foreground dark:selection:bg-amber-500/40">
      {/* Hero: the promise on the left, both outcomes shown on the right. */}
      <section className="mx-auto grid w-full max-w-6xl gap-12 px-4 pt-10 pb-16 sm:px-6 sm:pt-16 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-16 lg:pt-20 lg:pb-24">
        <div className="flex flex-col gap-6">
          <h1 className="max-w-[18ch] text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl">
            Car servicing and repairs in Cluj&#8209;Napoca, booked online.
          </h1>
          <p className="max-w-[46ch] text-lg text-pretty text-muted-foreground sm:text-xl">
            <span className="text-foreground">{TAGLINE}</span> Simple jobs get a price
            range and a slot straight away. Anything else is seen by a mechanic first.
          </p>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <Link
              href="/assistant"
              className={cn(
                buttonVariants({ size: "lg" }),
                "h-12 gap-2 px-5 text-base has-data-[icon=inline-end]:pr-4",
              )}
            >
              Describe your car problem
              <ArrowRight data-icon="inline-end" aria-hidden className="size-4" />
            </Link>
            <Link
              href="/my-car"
              className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Already booked? Follow your car
            </Link>
          </div>
        </div>

        <ExampleRequests />
      </section>

      {/* How it works */}
      <section aria-labelledby="how" className="border-t">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <h2 id="how" className="text-2xl font-semibold tracking-tight sm:text-3xl">
            How it works
          </h2>
          <div className="mt-8 grid gap-12 lg:grid-cols-[1.25fr_1fr] lg:items-start lg:gap-16">
            <ol className="flex flex-col gap-8">
              {STEPS.map((s, i) => (
                <li key={s.title} className="flex gap-4">
                  <span
                    aria-hidden
                    className="grid size-8 shrink-0 place-items-center rounded-full border text-sm font-medium tabular-nums"
                  >
                    {i + 1}
                  </span>
                  <div className="flex flex-col gap-1.5 pt-0.5">
                    <h3 className="font-medium">{s.title}</h3>
                    <p className="max-w-prose text-sm text-pretty text-muted-foreground sm:text-base">
                      {s.body}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
            <LiveTimeline className="lg:sticky lg:top-24" />
          </div>
        </div>
      </section>

      {/* Price list from the service catalog */}
      <section aria-labelledby="prices" className="border-t">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1.4fr] lg:gap-16 lg:py-20">
          <div className="flex flex-col gap-3">
            <h2 id="prices" className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Common jobs, priced before you book
            </h2>
            <p className="max-w-[44ch] text-pretty text-muted-foreground">
              The range covers different cars and parts. You see it before you pick a slot,
              not after the work is done.
            </p>
          </div>
          <PriceList />
        </div>
      </section>

      {/* Trust */}
      <section aria-labelledby="trust" className="border-t bg-muted/50">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <h2 id="trust" className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Why you can trust it
          </h2>
          <ul className="mt-8 grid gap-8 lg:grid-cols-3 lg:gap-10">
            {TRUST.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-4">
                <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <div className="flex flex-col gap-1.5">
                  <h3 className="font-medium text-pretty">{title}</h3>
                  <p className="max-w-prose text-sm text-pretty text-muted-foreground sm:text-base">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            Workshop staff?{" "}
            <Link href="/workshop" className="font-medium text-foreground underline-offset-4 hover:underline">
              Open the workshop board
            </Link>
          </p>
          <p>
            {APP_NAME} is a PoliHack v.20 demo. All workshop data is fictional.
          </p>
        </div>
      </footer>
    </main>
  );
}
