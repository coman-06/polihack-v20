import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, MapPinOff } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { currentUser, isStaff } from "@/lib/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Page not found · Workshop desk" };

// A wrong link or an old bookmark: say so plainly, and offer the way back for who is signed in.
export default async function NotFound() {
  const user = await currentUser();
  const next = isStaff(user)
    ? { href: "/workshop", label: "Open the workshop board" }
    : user
      ? { href: "/my-car", label: "Go to My car" }
      : { href: "/assistant", label: "Book a repair" };

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-16 sm:px-6 sm:py-24">
      <div className="flex flex-col items-start gap-5">
        <span className="grid size-11 place-items-center rounded-xl border bg-card">
          <MapPinOff aria-hidden className="size-5 text-muted-foreground" />
        </span>
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-muted-foreground tabular-nums">404</p>
          <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            We couldn&apos;t find that page
          </h1>
          <p className="max-w-[48ch] text-pretty text-muted-foreground">
            The link may be old or mistyped. Nothing about your bookings has changed.
          </p>
        </div>
        <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
          <Link href={next.href} className={cn(buttonVariants({ size: "lg" }), "gap-2")}>
            {next.label}
            <ArrowRight data-icon="inline-end" aria-hidden />
          </Link>
          <Link href="/" className={buttonVariants({ size: "lg", variant: "ghost" })}>
            Back to the home page
          </Link>
        </div>
      </div>
    </main>
  );
}
