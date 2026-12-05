"use client";

import { ToolCallStatus, useRenderTool } from "@copilotkit/react-core/v2";
import { z } from "zod";
import { CircleAlert, CircleCheck, CircleX, ExternalLink, Globe, Loader2, Package, SearchX, Warehouse } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

// The workshop agent's find_part tool, drawn as a card in the staff chat: our own stock,
// then second-hand listings the server found on OLX, Publi24 and Autovit. The server keeps
// only links that came back from the search; we only link out, nothing is bought here.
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
    listings: { title: string; priceText: string | null; url: string; site: string }[];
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

function Shell({ children, busy }: { children: React.ReactNode; busy?: boolean }) {
  return (
    <section
      aria-busy={busy || undefined}
      aria-label="Parts card"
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
    <Shell busy>
      <Header title={jobId ? `Parts for ${jobId}` : "Parts"} sub={query} />
      <div className="space-y-2 px-3 py-2.5">
        <p role="status" className="flex items-center gap-2 text-foreground/75">
          <Loader2 className="size-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden />
          Searching OLX, Publi24 and Autovit…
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

function ListingRow({ listing }: { listing: FindPartResult["web"]["listings"][number] }) {
  const href = safeUrl(listing.url);
  return (
    <li className="py-1.5">
      <p className="line-clamp-2 leading-snug font-medium text-pretty" title={listing.title}>
        {listing.title}
      </p>
      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
        <span className={cn("tabular-nums", listing.priceText ? "font-semibold" : "text-foreground/70")}>
          {listing.priceText ?? "Price on the ad"}
        </span>
        <span className="text-foreground/50" aria-hidden>
          ·
        </span>
        <span className="text-foreground/70">{listing.site}</span>
        {href && (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open on ${listing.site}: ${listing.title} (opens in a new tab)`}
            className="ml-auto inline-flex min-h-6 items-center gap-1 rounded-sm font-medium text-sky-800 underline-offset-2 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:min-h-9 dark:text-sky-300"
          >
            Open on {listing.site}
            <ExternalLink className="size-3.5" aria-hidden />
          </a>
        )}
      </div>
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
  const listings = r.web.listings.slice(0, MAX_LISTINGS);
  const title = r.for ? (
    <>
      Parts for {r.for.jobId} <span className="font-normal text-foreground/70">· {r.for.vehicle}</span>
    </>
  ) : (
    <>Parts: {r.query}</>
  );
  return (
    <Shell>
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
                <ListingRow key={`${i}-${l.url}`} listing={l} />
              ))}
            </ul>
          ) : (
            <p className="flex items-center gap-1.5 text-foreground/70">
              <SearchX className="size-4 shrink-0" aria-hidden />
              {r.web.status === "unavailable" ? "No listings to show." : "No second-hand listings found."}
            </p>
          )}
        </div>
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
          <Shell>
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
