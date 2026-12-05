"use client";

import { useState, type MouseEvent } from "react";
import { ToolCallStatus, useRenderTool } from "@copilotkit/react-core/v2";
import { z } from "zod";
import {
  CircleAlert,
  CircleCheck,
  CircleX,
  ExternalLink,
  Globe,
  Loader2,
  Package,
  RotateCw,
  SearchX,
  ShoppingCart,
  Warehouse,
} from "lucide-react";
import { partAdHref } from "@/components/activity-log/part-ad";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

// The workshop agent's find_part tool, drawn as a card in the staff chat: our own stock,
// then second-hand ads from OLX, Publi24 and Autovit and new offers from eMAG and PieseAuto,
// found live by the server. The server keeps
// only links that came back from the search. Nothing is bought here: "Buy on OLX" opens the
// ad, the mechanic buys on the site, and the app records that choice for the lead mechanic.
// Explicit colours: inside the chat sidebar CopilotKit redefines --destructive.

const AGENT = "workshop";
const MAX_LISTINGS = 6;

interface FindPartResult {
  query: string;
  for: { jobId: string; vehicle: string } | null;
  inStock: { partId: string; name: string; stock: number; priceRon: number }[];
  web: {
    status: "ok" | "saved" | "unavailable";
    searchedAt: string;
    listings: { title: string; priceText: string | null; url: string; site: string; kind?: "used" | "new" }[];
    missed?: ("used" | "new")[];
  };
}

/** The tool's result, or the server's own error sentence, or null when it can't be read. */
function parse(result: string | undefined): FindPartResult | { error: string } | null {
  if (!result) return null;
  try {
    const r = JSON.parse(result);
    if (r && typeof r.error === "string") return { error: r.error };
    if (!r || !Array.isArray(r.inStock) || !r.web || !Array.isArray(r.web.listings)) return null;
    return r as FindPartResult;
  } catch {
    return null;
  }
}

const ron = (n: number) => `${new Intl.NumberFormat("en-GB").format(n)} RON`;

/** "14:05", in the workshop's time zone. */
const clock = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bucharest" }).format(new Date(iso));

/** "Sat 5 Dec, 12:31". */
const dayAndTime = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bucharest",
  }).format(new Date(iso));

const validDate = (iso: string) => !Number.isNaN(Date.parse(iso));

/** Only web links leave the chat; anything else is shown without a link. */
const safeUrl = (url: string) => {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch {
    return null;
  }
};

/** `label` names the card for screen readers ("Parts for J-110"), so several cards in one chat differ. */
function Shell({ children, busy, label }: { children: React.ReactNode; busy?: boolean; label: string }) {
  return (
    <section
      aria-busy={busy || undefined}
      aria-label={label}
      className="my-1.5 w-full max-w-md overflow-hidden rounded-lg border bg-card text-sm text-card-foreground shadow-xs"
    >
      {children}
    </section>
  );
}

function Header({ title, sub }: { title: React.ReactNode; sub?: string }) {
  return (
    <header className="flex items-start gap-2 border-b bg-muted/40 px-3 py-2">
      <Package className="mt-0.5 size-4 shrink-0 text-foreground/70" aria-hidden />
      <div className="min-w-0">
        <p className="font-semibold leading-snug text-pretty">{title}</p>
        {sub && <p className="truncate text-xs text-foreground/70">{sub}</p>}
      </div>
    </header>
  );
}

function SectionTitle({ icon: Icon, children }: { icon: typeof Package; children: React.ReactNode }) {
  return (
    <h3 className="mb-1 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-foreground/70 uppercase">
      <Icon className="size-3.5" aria-hidden />
      {children}
    </h3>
  );
}

function Searching({ query, jobId }: { query?: string; jobId?: string }) {
  return (
    <Shell busy label={jobId ? `Parts for ${jobId}` : "Parts"}>
      <Header title={jobId ? `Parts for ${jobId}` : "Parts"} sub={query} />
      <div className="space-y-2 px-3 py-2.5">
        <p role="status" className="flex items-center gap-2 text-foreground/75">
          <Loader2 className="size-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden />
          Searching OLX, Publi24, Autovit, eMAG and PieseAuto…
        </p>
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    </Shell>
  );
}

function StockRow({ part }: { part: FindPartResult["inStock"][number] }) {
  const out = part.stock <= 0;
  return (
    <li className="flex items-start gap-2 py-1.5">
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 leading-snug font-medium text-pretty" title={part.name}>
          {part.name}
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="text-xs text-foreground/60">{part.partId}</span>
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold",
              out
                ? "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300"
                : "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
            )}
          >
            {out ? <CircleX className="size-3.5" aria-hidden /> : <CircleCheck className="size-3.5" aria-hidden />}
            {out ? "Out of stock" : `${part.stock} in stock`}
          </span>
        </span>
      </span>
      <span className="shrink-0 text-right leading-snug font-semibold tabular-nums">{ron(part.priceRon)}</span>
    </li>
  );
}

type Listing = FindPartResult["web"]["listings"][number];

type Purchase = { state: "idle" | "sending" | "recorded" } | { state: "error"; message: string };

/** Records the mechanic's choice for the lead mechanic. Throws the server's own sentence on a refusal. */
async function recordPurchase(listing: Listing, jobId: string | undefined) {
  const res = await fetch("/api/parts/purchases", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jobId, title: listing.title, priceText: listing.priceText, site: listing.site, url: listing.url }),
    signal: AbortSignal.timeout(15_000),
  });
  if (res.ok) return;
  const data = (await res.json().catch(() => null)) as { error?: unknown } | null;
  throw new Error(typeof data?.error === "string" ? data.error : "Couldn't record it right now.");
}

// Purchases recorded from this tab. A card that mounts again (moving between the board and
// Assistant, a restored chat) still shows "Recorded" instead of offering Buy a second time.
const recordedHere = new Set<string>();
const purchaseKey = (listing: Listing, jobId: string | undefined) => `${jobId ?? ""}|${listing.url}|${listing.title}`;

/**
 * Buy on OLX: a real link opens the ad (pop-up blockers leave links alone; the person buys there,
 * nothing is bought in the app) and the same click records the choice in the activity log.
 * Offered only for an https ad on OLX, Publi24 or Autovit, the links the server accepts.
 * After an error the same control becomes Try again, which only records: the ad is already open.
 */
function usePurchase(listing: Listing, href: string | null, jobId: string | undefined) {
  const key = purchaseKey(listing, jobId);
  const [p, setP] = useState<Purchase>(() => (recordedHere.has(key) ? { state: "recorded" } : { state: "idle" }));

  const record = async () => {
    setP({ state: "sending" });
    try {
      await recordPurchase(listing, jobId);
      recordedHere.add(key);
      setP({ state: "recorded" });
    } catch (e) {
      const timedOut = e instanceof DOMException && (e.name === "TimeoutError" || e.name === "AbortError");
      const message = e instanceof TypeError || timedOut ? "Couldn't reach the server." : (e as Error).message;
      setP({ state: "error", message });
    }
  };

  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (href && p.state === "idle") {
      void record(); // the link itself opens the ad
      return;
    }
    e.preventDefault();
    if (p.state === "error") void record();
  };

  return { p, onClick };
}

/**
 * One link from start to finish (Buy, Recording, Recorded, Try again), so keyboard focus stays
 * on it through every state. Once sending or recorded it is aria-disabled and opens nothing.
 */
function BuyButton({ listing, href, p, onClick }: { listing: Listing; href: string; p: Purchase; onClick: (e: MouseEvent<HTMLAnchorElement>) => void }) {
  const busy = p.state === "sending";
  const done = p.state === "recorded";
  const failed = p.state === "error";
  return (
    <>
      <span role="status" className="sr-only">
        {done ? `Recorded for the lead mechanic: ${listing.title}` : busy ? "Recording the purchase…" : ""}
      </span>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onClick}
        aria-disabled={busy || done || undefined}
        aria-label={
          done
            ? `Recorded for the lead mechanic: ${listing.title}`
            : busy
              ? `Recording: ${listing.title}`
              : failed
                ? `Try again: record ${listing.title} for the lead mechanic`
                : `Buy on ${listing.site}: ${listing.title} (opens the ad in a new tab and records it for the lead mechanic)`
        }
        className={cn(
          "inline-flex min-h-7 items-center gap-1 rounded-md border px-2 font-semibold no-underline outline-none focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:min-h-11 max-sm:px-3",
          done
            ? "cursor-default border-emerald-700/25 bg-emerald-50 text-emerald-800 dark:border-emerald-400/25 dark:bg-emerald-500/10 dark:text-emerald-300"
            : busy
              ? "cursor-progress border-sky-700/25 bg-sky-50 text-sky-900 dark:border-sky-400/25 dark:bg-sky-500/10 dark:text-sky-200"
              : failed
                ? "border-red-700/30 text-red-800 hover:bg-red-50 dark:border-red-400/30 dark:text-red-300 dark:hover:bg-red-500/10"
                : "border-sky-700/40 bg-sky-50 text-sky-900 hover:bg-sky-100 dark:border-sky-400/35 dark:bg-sky-500/10 dark:text-sky-200 dark:hover:bg-sky-500/20",
        )}
      >
        {done ? (
          <CircleCheck className="size-3.5 shrink-0" aria-hidden />
        ) : busy ? (
          <Loader2 className="size-3.5 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden />
        ) : failed ? (
          <RotateCw className="size-3.5 shrink-0" aria-hidden />
        ) : (
          <ShoppingCart className="size-3.5 shrink-0" aria-hidden />
        )}
        {done ? "Recorded for the lead mechanic" : busy ? "Recording…" : failed ? "Try again" : `Buy on ${listing.site}`}
      </a>
    </>
  );
}

function ListingRow({ listing, jobId }: { listing: Listing; jobId?: string }) {
  const href = safeUrl(listing.url);
  const adHref = partAdHref(listing.url);
  const { p, onClick } = usePurchase(listing, adHref, jobId);
  return (
    <li className="py-1.5">
      <p className="line-clamp-2 leading-snug font-medium text-pretty" title={listing.title}>
        {listing.title}
      </p>
      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        <span className={cn("tabular-nums", listing.priceText ? "font-semibold" : "text-foreground/70")}>
          {listing.priceText ?? "Price on the ad"}
        </span>
        <span className="text-foreground/50" aria-hidden>
          ·
        </span>
        <span className="text-foreground/70">{listing.site}</span>
        {(href || adHref) && (
          // On a phone the actions take their own row: Open on the left, Buy on the right.
          <span className="ml-auto flex flex-wrap items-center justify-end gap-x-3 gap-y-1 max-sm:ml-0 max-sm:w-full max-sm:justify-between">
            {href && (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open on ${listing.site}: ${listing.title} (opens in a new tab)`}
                className="inline-flex min-h-6 items-center gap-1 rounded-sm font-medium text-sky-800 underline-offset-2 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:min-h-11 dark:text-sky-300"
              >
                Open on {listing.site}
                <ExternalLink className="size-3.5" aria-hidden />
              </a>
            )}
            {adHref && <BuyButton listing={listing} href={adHref} p={p} onClick={onClick} />}
          </span>
        )}
      </div>
      {p.state === "error" && (
        <p role="alert" className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-red-700 dark:text-red-400">
          <CircleAlert className="size-3.5 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">Not recorded: {p.message.replace(/[.\s]+$/, "")}.</span>
        </p>
      )}
    </li>
  );
}

function Footer({ web }: { web: FindPartResult["web"] }) {
  const when = validDate(web.searchedAt) ? web.searchedAt : null;
  const text =
    web.status === "ok"
      ? `Live web results${when ? `, searched at ${clock(when)}` : ""}. Check the ad before buying.`
      : web.status === "saved"
        ? `Saved results${when ? ` from ${dayAndTime(when)}` : ""}: the live search didn't answer.`
        : "Couldn't search the web right now.";
  const Icon = web.status === "ok" ? Globe : CircleAlert;
  return (
    <footer
      className={cn(
        "flex items-start gap-1.5 border-t px-3 py-1.5 text-xs",
        web.status === "ok" ? "text-foreground/70" : "bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200",
      )}
    >
      <Icon className="mt-px size-3.5 shrink-0" aria-hidden />
      <p>{text}</p>
    </footer>
  );
}

function PartsCard({ r }: { r: FindPartResult }) {
  // Results from before the shops were added have no kind: they are second-hand ads.
  const listings = r.web.listings.filter((l) => l.kind !== "new").slice(0, MAX_LISTINGS);
  const shopOffers = r.web.listings.filter((l) => l.kind === "new").slice(0, MAX_LISTINGS);
  const missed = Array.isArray(r.web.missed) ? r.web.missed : [];
  const title = r.for ? (
    <>
      Parts for {r.for.jobId} <span className="font-normal text-foreground/70">· {r.for.vehicle}</span>
    </>
  ) : (
    <>Parts: {r.query}</>
  );
  return (
    <Shell label={r.for ? `Parts for ${r.for.jobId}, ${r.for.vehicle}` : `Parts: ${r.query}`}>
      <Header title={title} sub={r.for ? r.query : undefined} />
      <div className="space-y-2.5 px-3 py-2">
        <div>
          <SectionTitle icon={Warehouse}>In our stock</SectionTitle>
          {r.inStock.length ? (
            <ul className="divide-y">
              {r.inStock.map((p) => (
                <StockRow key={p.partId} part={p} />
              ))}
            </ul>
          ) : (
            <p className="text-foreground/70">Nothing matching in our stock.</p>
          )}
        </div>
        <div>
          <SectionTitle icon={Globe}>Second-hand on the web</SectionTitle>
          {listings.length ? (
            <ul className="divide-y">
              {listings.map((l, i) => (
                // Several rows can share one link (a page of results), so the index is part of the key.
                <ListingRow key={`${i}-${l.url}`} listing={l} jobId={r.for?.jobId} />
              ))}
            </ul>
          ) : (
            <p className="flex items-center gap-1.5 text-foreground/70">
              <SearchX className="size-4 shrink-0" aria-hidden />
              {r.web.status === "unavailable"
                ? "No listings to show."
                : missed.includes("used")
                  ? "Couldn't search OLX, Publi24 and Autovit right now."
                  : "No second-hand listings found."}
            </p>
          )}
        </div>
        {/* Only results that searched the shops have `missed` (older chats searched classifieds only). */}
        {r.web.status === "ok" && Array.isArray(r.web.missed) && (
          <div>
            <SectionTitle icon={ShoppingCart}>New, in parts shops</SectionTitle>
            {shopOffers.length ? (
              <ul className="divide-y">
                {shopOffers.map((l, i) => (
                  <ListingRow key={`${i}-${l.url}`} listing={l} jobId={r.for?.jobId} />
                ))}
              </ul>
            ) : (
              <p className="flex items-center gap-1.5 text-foreground/70">
                <SearchX className="size-4 shrink-0" aria-hidden />
                {missed.includes("new") ? "Couldn't search eMAG and PieseAuto right now." : "No new offers found on eMAG or PieseAuto."}
              </p>
            )}
          </div>
        )}
      </div>
      <Footer web={r.web} />
    </Shell>
  );
}

/** Renders the workshop agent's find_part tool as a parts card: our stock, then second-hand ads from the web. */
export function usePartsCard() {
  useRenderTool({
    name: "find_part",
    agentId: AGENT,
    parameters: z.object({ query: z.string(), jobId: z.string().optional() }),
    render: ({ status, parameters, result }) => {
      if (status !== ToolCallStatus.Complete) return <Searching query={parameters.query} jobId={parameters.jobId} />;
      const r = parse(result);
      if (!r || "error" in r) {
        return (
          <Shell label={parameters.jobId ? `Parts for ${parameters.jobId}` : "Parts"}>
            <Header title={parameters.jobId ? `Parts for ${parameters.jobId}` : "Parts"} sub={parameters.query} />
            <p role="alert" className="flex items-start gap-2 px-3 py-2.5 text-red-700 dark:text-red-400">
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              {/* The server's errors are already whole sentences ("There is no job J-999.",
                  "Couldn't read our parts stock right now."), so they're shown as they are. */}
              <span>{r ? `${r.error.replace(/[.\s]+$/, "")}.` : "Couldn't read the search result. Ask again in a moment."}</span>
            </p>
          </Shell>
        );
      }
      return <PartsCard r={r} />;
    },
  });
}
