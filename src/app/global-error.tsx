"use client";

import { useEffect } from "react";
import "./globals.css";

// The root layout itself failed, so this replaces it: its own <html> and <body>,
// no header, no providers. Plain markup and the site's CSS only, so it can't fail too.
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en" className="h-full antialiased">
      {/* The layout's font isn't loaded here, so use the system sans. */}
      <body
        className="flex min-h-full flex-col bg-background text-foreground"
        style={{ fontFamily: "ui-sans-serif, system-ui, sans-serif" }}
      >
        <title>Something went wrong · Workshop desk</title>
        <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-16 sm:px-6 sm:py-24">
          <div role="alert" className="flex flex-col items-start gap-5">
            <p className="flex items-center gap-2 font-semibold tracking-tight">
              <span
                aria-hidden
                className="grid size-6 place-items-center rounded-md bg-foreground text-[0.7rem] font-bold text-background"
              >
                W
              </span>
              Workshop desk
            </p>
            <div className="flex flex-col gap-2">
              <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
                Something went wrong on our side
              </h1>
              <p className="max-w-[48ch] text-pretty text-muted-foreground">
                Your bookings are safe; nothing was changed. Try again, and if it keeps happening, come back in a minute.
              </p>
            </div>
            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() => retry()}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground outline-none hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                Try again
              </button>
              {/* A full page load: the client router may be what broke. */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a
                href="/"
                className="inline-flex h-10 items-center justify-center rounded-lg px-4 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                Back to the home page
              </a>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
