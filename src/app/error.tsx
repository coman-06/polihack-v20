"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCw, TriangleAlert } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";

// A page failed to render. The header stays (this sits inside the root layout).
// Never show the error itself: log it for us, and give the visitor a way on.
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-16 sm:px-6 sm:py-24">
      <div role="alert" className="flex flex-col items-start gap-5">
        <span className="grid size-11 place-items-center rounded-xl border border-destructive/30 bg-destructive/5">
          <TriangleAlert aria-hidden className="size-5 text-red-700 dark:text-red-300" />
        </span>
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            Something went wrong on our side
          </h1>
          <p className="max-w-[48ch] text-pretty text-muted-foreground">
            Your bookings are safe; nothing was changed. Try again, and if it keeps happening, come back in a minute.
          </p>
        </div>
        <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
          <Button size="lg" onClick={() => retry()} className="gap-2">
            <RotateCw data-icon="inline-start" aria-hidden />
            Try again
          </Button>
          <Link href="/" className={buttonVariants({ size: "lg", variant: "ghost" })}>
            Back to the home page
          </Link>
        </div>
      </div>
    </main>
  );
}
