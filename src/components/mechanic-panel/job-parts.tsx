"use client";

import { useEffect, useState } from "react";
import {
  CircleCheck,
  CircleX,
  ExternalLink,
  Info,
  PackageCheck,
  PackageOpen,
  RotateCw,
  Search,
  TriangleAlert,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

// The parts report for a job that isn't a diagnostic (GET /api/jobs/{id}/parts): for each part
// the job uses, whether we have it for this car, and if not, offers from parts shops and
// second-hand ads. Nothing is bought here: the links open the shop or the ad. Staff only.
// Explicit colours, like the suggestions block next to it.

type Listing = {
  title: string;
  priceText: string | null;
  url: string;
  site: string;
  kind?: "new" | "used";
};

export interface PartsReport {
  jobId: string;
  vehicle: string;
  service: string;
  generatedAt: string;
  allReady: boolean;
  parts: {
    need: string;
    ready: boolean;
    inStock: {
      partId: string;
      name: string;
      stock: number;
      priceRon: number;
    }[];
    buy: null | {
      status: "ok" | "unavailable";
      searchedAt: string;
      listings: Listing[];
      /** A search that didn't answer: "used" (OLX, Publi24, Autovit) or "new" (eMAG, PieseAuto). */
      missed?: ("used" | "new")[];
      searchLinks: { site: string; url: string }[];
    };
  }[];
}

/** Up to 3 offers per group: enough to compare, short enough for the job list. */
const MAX_PER_GROUP = 3;

const ron = (n: number) => `${new Intl.NumberFormat("en-GB").format(n)} RON`;

/** "14:05", in the workshop's time zone. */
const clock = (iso: string) =>
  Number.isNaN(Date.parse(iso))
    ? null
    : new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Europe/Bucharest",
      }).format(new Date(iso));

/** Only https links leave the app: a bad URL in a report must not become a javascript: or plain http link. */
const safeUrl = (u: string) => {
  try {
    const url = new URL(u);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
};

function parseReport(raw: unknown): PartsReport | { error: string } | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.error === "string") return { error: o.error };
  if (!Array.isArray(o.parts)) return null;
  // A part without its stock list can't be shown: leave it out rather than break the page.
  const parts = o.parts.filter(
    (p): p is PartsReport["parts"][number] =>
      !!p && typeof p === "object" && typeof (p as { need?: unknown }).need === "string" && Array.isArray((p as { inStock?: unknown }).inStock),
  );
  return { ...(o as unknown as PartsReport), parts };
}

function ListingRow({ listing }: { listing: Listing }) {
  const href = safeUrl(listing.url);
  return (
    <li className="flex items-center gap-2 py-1.5 max-sm:flex-wrap">
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-pretty" title={listing.title}>
          {listing.title}
        </p>
        <p className="text-xs text-foreground/70">
          <span className={cn("tabular-nums", listing.priceText && "font-semibold text-foreground")}>
            {listing.priceText ?? "Price on the site"}
          </span>
          <span aria-hidden> · </span>
          {listing.site}
        </p>
      </div>
      {href && (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${listing.title} on ${listing.site} (new tab)`}
          className={cn(buttonVariants({ size: "xs", variant: "outline" }), "shrink-0 max-sm:h-11 max-sm:px-3")}
        >
          Open
          <ExternalLink data-icon="inline-end" aria-hidden />
        </a>
      )}
    </li>
  );
}

function OfferGroup({ label, listings }: { label: string; listings: Listing[] }) {
  if (!listings.length) return null;
  return (
    <div>
      <p className="text-xs font-semibold tracking-wide text-foreground/70 uppercase">{label}</p>
      <ul className="divide-y">
        {listings.slice(0, MAX_PER_GROUP).map((l, i) => (
          // Two offers can share one URL (a page that lists several ads).
          <ListingRow key={`${i}-${l.url}`} listing={l} />
        ))}
      </ul>
    </div>
  );
}

function PartItem({ part }: { part: PartsReport["parts"][number] }) {
  const inStock = part.inStock.filter((p) => p.stock > 0);
  const empty = part.inStock.filter((p) => p.stock <= 0);
  const buy = part.buy;
  // Only offers the mechanic can open, before the 3-per-group cut. Older saved reports have no
  // kind: their listings were all shop offers, so they count as new.
  const openable = buy?.listings.filter((l) => safeUrl(l.url)) ?? [];
  const offersNew = openable.filter((l) => l.kind !== "used");
  const offersUsed = openable.filter((l) => l.kind === "used");
  const missed = buy?.missed ?? [];
  const links = (buy?.searchLinks ?? []).map((l) => ({ ...l, href: safeUrl(l.url) })).filter((l) => l.href);

  return (
    <li className="space-y-1.5 py-2.5 first:pt-0 last:pb-0">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-medium">{part.need}</span>
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-2 py-px text-xs font-semibold",
            part.ready
              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
              : "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300",
          )}
        >
          {part.ready ? <CircleCheck className="size-3.5" aria-hidden /> : <CircleX className="size-3.5" aria-hidden />}
          {part.ready ? "In stock" : "Not in stock for this car"}
        </span>
      </p>

      {(part.ready ? inStock : empty).length > 0 && (
        <ul className="space-y-0.5 text-foreground/80">
          {(part.ready ? inStock : empty).map((p) => (
            <li key={p.partId} className="flex items-baseline gap-2">
              <span className="min-w-0 flex-1 text-pretty">
                {p.name} <span className="text-xs text-foreground/60">{p.partId}</span>
              </span>
              <span className="shrink-0 text-xs tabular-nums">
                {p.stock} in stock · {ron(p.priceRon)}
              </span>
            </li>
          ))}
        </ul>
      )}

      {!part.ready && buy && (
        <div className="space-y-2">
          {buy.status === "unavailable" ? (
            <p className="flex items-start gap-1.5 text-foreground/75">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden />
              Couldn&apos;t search the shops right now.
            </p>
          ) : (
            <>
              <OfferGroup label="New" listings={offersNew} />
              <OfferGroup label="Second-hand" listings={offersUsed} />
              {missed.map((kind) => (
                <p key={kind} className="flex items-start gap-1.5 text-foreground/75">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden />
                  {kind === "new"
                    ? "Couldn't search eMAG and PieseAuto right now."
                    : "Couldn't search OLX, Publi24 and Autovit right now."}
                </p>
              ))}
              {offersNew.length + offersUsed.length === 0 && missed.length === 0 && (
                <p className="text-foreground/75">No offers found for this car.</p>
              )}
              {offersNew.length + offersUsed.length > 0 && (
                <p className="flex items-start gap-1.5 text-xs text-foreground/70">
                  <Info className="mt-px size-3.5 shrink-0" aria-hidden />
                  Live web results; check the offer before buying.
                </p>
              )}
            </>
          )}
          {links.length > 0 && (
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              {links.map((l) => (
                <a
                  key={l.href}
                  href={l.href!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-sm font-medium text-foreground/80 underline underline-offset-2 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none max-sm:min-h-11"
                >
                  <Search className="size-3.5" aria-hidden />
                  Search on {l.site}
                  <span className="sr-only"> (new tab)</span>
                </a>
              ))}
            </p>
          )}
        </div>
      )}
    </li>
  );
}

/** True when a missing part's shop search didn't answer: the saved report keeps saying so until searched again. */
const searchFailed = (report: PartsReport) =>
  report.parts.some((p) => !p.ready && p.buy && (p.buy.status === "unavailable" || (p.buy.missed?.length ?? 0) > 0));

/**
 * The report itself: a one-line summary, then each part. With onSearchAgain, a report whose
 * shop search failed offers to search again (a new live search, saved as a new report).
 */
export function PartsReportView({ report, onSearchAgain }: { report: PartsReport; onSearchAgain?: () => void }) {
  const checked = clock(report.generatedAt);
  if (report.parts.length === 0) {
    return (
      <p className="flex items-center gap-2 text-sm text-foreground/75">
        <PackageOpen className="size-4 shrink-0" aria-hidden />
        This job needs no parts from stock.
      </p>
    );
  }
  const missing = report.parts.filter((p) => !p.ready).length;
  return (
    <div className="space-y-2.5 text-sm">
      <p
        className={cn(
          "flex items-center gap-1.5 font-medium",
          report.allReady ? "text-emerald-800 dark:text-emerald-300" : "text-amber-800 dark:text-amber-300",
        )}
      >
        {report.allReady ? (
          <PackageCheck className="size-4 shrink-0" aria-hidden />
        ) : (
          <TriangleAlert className="size-4 shrink-0" aria-hidden />
        )}
        {report.allReady
          ? "All parts in stock"
          : `${missing} of ${report.parts.length} ${report.parts.length === 1 ? "part" : "parts"} to order`}
      </p>
      <ul className="divide-y">
        {report.parts.map((p, i) => (
          // Two parts can share a name ("Brake pads, front" and "…, rear" both show as "Brake pads").
          <PartItem key={`${i}-${p.need}`} part={p} />
        ))}
      </ul>
      {onSearchAgain && searchFailed(report) && (
        <Button size="xs" variant="outline" className="max-sm:h-11 max-sm:px-3" onClick={onSearchAgain}>
          <RotateCw data-icon="inline-start" aria-hidden />
          Search the shops again
        </Button>
      )}
      {checked && (
        <p className="border-t pt-2 text-xs text-foreground/70">
          Checked at {checked} for the {report.vehicle}. Nothing is bought here: the links open the shop or the ad.
        </p>
      )}
    </div>
  );
}

function PartsSkeleton({ searching }: { searching?: boolean }) {
  return (
    <div role="status" aria-busy="true" className="space-y-2">
      {searching ? (
        <p className="text-xs text-foreground/70">Searching the shops again: this takes about 20 seconds…</p>
      ) : (
        <span className="sr-only">Checking the parts for this job…</span>
      )}
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-3.5 w-full" />
      <Skeleton className="h-3.5 w-3/4" />
      <Skeleton className="h-3.5 w-2/3" />
    </div>
  );
}

type State =
  | { kind: "loading"; searching?: boolean }
  | { kind: "ok"; report: PartsReport }
  | { kind: "error"; message: string };

/** The parts report for one job in My jobs, loaded when the block is opened. */
export function JobPartsBlock({ jobId }: { jobId: string }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  // Each load; fresh asks the server for a new live search instead of the saved report.
  const [load, setLoad] = useState({ attempt: 0, fresh: false });

  useEffect(() => {
    let alive = true;
    const url = `/api/jobs/${encodeURIComponent(jobId)}/parts${load.fresh ? "?fresh=1" : ""}`;
    fetch(url, { cache: "no-store" })
      .then(async (r) => {
        const body = parseReport(await r.json().catch(() => null));
        if (!alive) return;
        if (r.status === 401)
          return setState({
            kind: "error",
            message: "You've been signed out. Sign in again to see the parts.",
          });
        if (r.ok && body && !("error" in body)) return setState({ kind: "ok", report: body });
        // The server's refusals are whole sentences ("No job J-999.", "Couldn't load the parts report").
        setState({
          kind: "error",
          message:
            body && "error" in body ? `${body.error.replace(/[.\s]+$/, "")}.` : "Couldn't load the parts right now.",
        });
      })
      .catch(
        () =>
          alive &&
          setState({
            kind: "error",
            message: "Couldn't reach the workshop server.",
          }),
      );
    return () => {
      alive = false;
    };
  }, [jobId, load]);

  if (state.kind === "loading") return <PartsSkeleton searching={state.searching} />;
  if (state.kind === "error") {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        <p className="flex min-w-0 flex-1 items-start gap-1.5 text-red-700 dark:text-red-400">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{state.message}</span>
        </p>
        <Button
          size="xs"
          variant="outline"
          className="max-sm:h-11 max-sm:px-3"
          onClick={() => {
            // A plain retry: the saved report if there is one, no new search.
            setState({ kind: "loading" });
            setLoad((l) => ({ attempt: l.attempt + 1, fresh: false }));
          }}
        >
          <RotateCw data-icon="inline-start" aria-hidden />
          Try again
        </Button>
      </div>
    );
  }
  return (
    <PartsReportView
      report={state.report}
      onSearchAgain={() => {
        setState({ kind: "loading", searching: true });
        setLoad((l) => ({ attempt: l.attempt + 1, fresh: true }));
      }}
    />
  );
}
