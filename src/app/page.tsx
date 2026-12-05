import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ExampleRequests } from "@/components/home/example-requests";
import { LiveTimeline } from "@/components/home/live-timeline";
import { PriceList } from "@/components/home/price-list";
import { APP_NAME, TAGLINE } from "@/lib/brand";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: `${APP_NAME}: car repairs booked online`,
  description: TAGLINE,
};

// Text links on the white sections: dark ink, a brand-colour underline that fills on hover.
// min-h-11 gives a 44 px tap target; the negative margin keeps the layout unchanged.
const inlineLink =
  "-my-2.5 inline-flex min-h-11 items-center gap-1.5 rounded-sm font-medium underline decoration-brand-accent decoration-2 underline-offset-[6px] outline-none transition-colors hover:decoration-foreground focus-visible:ring-3 focus-visible:ring-ring/50";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col selection:bg-brand-tint selection:text-foreground">
      {/* Hero: one brand-colour block, the promise and one action on the left, a real-looking chat on the right. */}
      <section className="px-2 pt-2 sm:px-4 sm:pt-4">
        <div className="mx-auto w-full max-w-7xl overflow-hidden rounded-[1.75rem] bg-brand text-brand-ink selection:bg-brand-ink! selection:text-brand! sm:rounded-[2.25rem]">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 pt-10 pb-6 sm:px-10 sm:pt-14 sm:pb-10 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-14 lg:py-12">
            <div className="flex flex-col gap-6 lg:gap-7">
              <h1 className="max-w-[12ch] text-[3.25rem] leading-[0.95] font-semibold tracking-[-0.035em] text-balance sm:text-7xl lg:text-[5.25rem]">
                Car trouble? Just tell us.
              </h1>
              <p className="max-w-[30ch] text-lg leading-snug text-pretty text-brand-ink-muted sm:text-xl">
                Servicing and repairs in Cluj&#8209;Napoca, with clear prices and online booking.
              </p>
              <div className="flex flex-col items-start gap-4 pt-1 sm:flex-row sm:items-center sm:gap-6 lg:flex-col lg:items-start lg:gap-4 xl:flex-row xl:items-center xl:gap-6">
                <Link
                  href="/assistant"
                  className="group inline-flex h-14 items-center gap-2.5 rounded-full whitespace-nowrap bg-brand-cta pr-5 pl-6 text-base font-medium text-brand-cta-ink shadow-[0_10px_24px_-10px_oklch(0_0_0/0.45)] outline-none transition-[background-color,box-shadow,translate] hover:bg-brand-cta/90 hover:shadow-[0_14px_28px_-10px_oklch(0_0_0/0.5)] focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-brand-ink focus-visible:outline-solid active:translate-y-px"
                >
                  Describe your car problem
                  <ArrowRight
                    aria-hidden
                    className="size-5 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                  />
                </Link>
                <Link
                  href="/my-car"
                  className="-mx-1.5 -my-2.5 inline-flex min-h-11 items-center rounded-md px-1.5 text-base font-medium whitespace-nowrap underline decoration-brand-ink/40 decoration-2 underline-offset-[6px] outline-none transition-colors hover:decoration-brand-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ink focus-visible:outline-solid"
                >
                  Already booked? Follow your car
                </Link>
              </div>
            </div>

            <ExampleRequests />
          </div>
        </div>
      </section>

      {/* Prices: the heading and the action on one line, the jobs fill the width below. */}
      <section aria-labelledby="prices">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 py-16 sm:px-10 lg:gap-10 lg:py-24">
          <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-end sm:justify-between sm:gap-10">
            <h2 id="prices" className="max-w-[14ch] text-4xl leading-[1.02] font-semibold tracking-[-0.03em] text-balance sm:text-5xl">
              The price, before you book.
            </h2>
            <Link href="/assistant" className={cn(inlineLink, "shrink-0 sm:mb-1.5")}>
              Get a slot for one of these
              <ArrowRight aria-hidden className="size-4" />
            </Link>
          </div>
          <PriceList />
        </div>
      </section>

      {/* Live status: the My car timeline, shown, not explained. */}
      <section aria-labelledby="live" className="px-2 pb-2 sm:px-4 sm:pb-4">
        <div className="mx-auto w-full max-w-7xl rounded-[1.75rem] bg-muted sm:rounded-[2.25rem] dark:bg-muted/60">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-10 lg:grid-cols-[1.35fr_1fr] lg:items-center lg:gap-16 lg:py-20">
            <LiveTimeline className="order-2 lg:order-1" />
            <div className="order-1 flex flex-col items-start gap-5 lg:order-2">
              <h2 id="live" className="max-w-[13ch] text-4xl leading-[1.02] font-semibold tracking-[-0.03em] text-balance sm:text-5xl">
                Watch your car get fixed.
              </h2>
              <Link href="/my-car" className={inlineLink}>
                Follow your car
                <ArrowRight aria-hidden className="size-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer>
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-5 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-10">
          <p>
            Workshop staff?{" "}
            <Link
              href="/workshop"
              className="-my-3 inline-flex min-h-11 items-center rounded-sm font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              Open the workshop board
            </Link>
          </p>
          <p>{APP_NAME} is a PoliHack v.20 demo. All workshop data is fictional.</p>
        </div>
      </footer>
    </main>
  );
}
