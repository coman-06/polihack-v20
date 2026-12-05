import "server-only";
import savedSearch from "@/data/parts-saved-search.json";
import { searchSecondHandListings, stripContactDetails } from "./ai";
import { db } from "./db";

// find_part: our stock, then second-hand listings found live on Romanian classifieds.
// The web search receives only the part and the car's make, model and year, never a
// customer, plate or job detail. We show search results and link out; we never copy
// listings or buy anything.

const SITES = ["olx.ro", "publi24.ro", "autovit.ro"];
const SITE_NAMES: Record<string, string> = { "olx.ro": "OLX", "publi24.ro": "Publi24", "autovit.ro": "Autovit" };
const SEARCH_TIMEOUT_MS = 20_000;
const CACHE_MS = 10 * 60_000;

export type FindPartResult = {
  query: string;
  for: { jobId: string; vehicle: string } | null;
  inStock: { partId: string; name: string; stock: number; priceRon: number }[];
  web: {
    status: "ok" | "saved" | "unavailable";
    searchedAt: string;
    listings: { title: string; priceText: string | null; url: string; site: string }[];
  };
};

type PartRow = { id: string; name: string; fits: string[] | null; stock: number; price_ron: number };

const STOP = new Set(["the", "for", "and", "a", "an", "pair", "set", "part", "parts", "used", "new", "second", "hand", "second-hand", "of", "on", "my", "next", "job"]);

// Years and other bare numbers don't name a part ("alternator Dacia Logan 2015").
const words = (s: string) =>
  s
    .toLowerCase()
    .split(/[^a-z0-9ăâîșşțţ]+/i)
    .map((w) => w.replace(/s$/, ""))
    .filter((w) => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w));

function siteOf(url: string): string {
  const host = new URL(url).hostname.replace(/^www\./, "");
  const d = SITES.find((s) => host === s || host.endsWith(`.${s}`));
  return d ? SITE_NAMES[d] : host;
}

async function stockFor(part: string, partIds: string[], makeModel: string | null) {
  const { data, error } = await db().from("parts").select("id, name, fits, stock, price_ron");
  if (error) throw new Error(`parts: ${error.message}`);
  const want = words(part);
  const rows = (data ?? []) as PartRow[];
  const scored = rows
    .map((p) => {
      const forJob = partIds.includes(p.id);
      // A word can name the part or the car it fits ("front brake pads Dacia Logan").
      const text = `${p.name} ${(p.fits ?? []).join(" ")}`.toLowerCase();
      const matches = want.length > 0 && want.every((w) => text.includes(w));
      const fits = !makeModel || !p.fits?.length || p.fits.some((f) => f.toLowerCase() === makeModel.toLowerCase());
      return { p, keep: forJob || (matches && fits), rank: forJob ? 0 : 1 };
    })
    .filter((x) => x.keep)
    .sort((a, b) => a.rank - b.rank || a.p.id.localeCompare(b.p.id, "en", { numeric: true }));
  return scored.slice(0, 5).map(({ p }) => ({ partId: p.id, name: p.name, stock: p.stock, priceRon: p.price_ron }));
}

const cache = new Map<string, { at: number; web: FindPartResult["web"] }>();

/** The rehearsed demo query has a saved result, labelled with its date, for when the live search doesn't answer. */
function savedFor(what: string): FindPartResult["web"] | null {
  const w = what.toLowerCase();
  if (!savedSearch.matchAll.every((anyOf) => anyOf.some((m) => w.includes(m)))) return null;
  // The saved listings are front shocks: never show them for rear ones.
  if (savedSearch.matchNone.some((m) => w.includes(m))) return null;
  return { status: "saved", searchedAt: savedSearch.searchedAt, listings: savedSearch.listings.map((l) => ({ ...l, site: siteOf(l.url) })) };
}

/**
 * The search index keeps ads that sellers have since removed (OLX answers 410 Gone).
 * Drops links that answer 404 or 410; keeps a link on any other answer, an error or no
 * answer in time, so a slow or blocking site never empties the card.
 */
async function withoutDeadLinks<T extends { url: string }>(listings: T[], timeoutMs: number): Promise<T[]> {
  if (timeoutMs < 300 || listings.length === 0) return listings;
  const signal = AbortSignal.timeout(timeoutMs);
  const urls = [...new Set(listings.map((l) => l.url))];
  const statuses = await Promise.all(
    urls.map((url) =>
      fetch(url, { method: "HEAD", redirect: "follow", signal, cache: "no-store" })
        .then((r) => r.status)
        .catch(() => 0),
    ),
  );
  const dead = new Set(urls.filter((_, i) => statuses[i] === 404 || statuses[i] === 410));
  return listings.filter((l) => !dead.has(l.url));
}

async function webFor(what: string): Promise<FindPartResult["web"]> {
  const hit = cache.get(what);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.web;
  const started = Date.now();
  try {
    const found = await searchSecondHandListings({ what, domains: SITES, maxSearches: 2, timeoutMs: SEARCH_TIMEOUT_MS });
    // The link check stays inside the same 20-second budget (3 s at most).
    const listings = await withoutDeadLinks(found, Math.min(3000, SEARCH_TIMEOUT_MS - (Date.now() - started)));
    const web = {
      status: "ok" as const,
      searchedAt: new Date().toISOString(),
      listings: listings.map((l) => ({ ...l, site: siteOf(l.url) })),
    };
    if (cache.size >= 200) cache.delete(cache.keys().next().value!);
    cache.set(what, { at: Date.now(), web });
    return web;
  } catch (e) {
    console.error("[find_part] web search failed:", e instanceof Error ? e.message : e);
    return savedFor(what) ?? { status: "unavailable", searchedAt: new Date().toISOString(), listings: [] };
  }
}

export async function findPart(input: { query: string; jobId?: string }): Promise<FindPartResult | { error: string }> {
  // Only the part (and, without a job, the car): no phone numbers or emails, and short.
  // Years and part codes stay, the search needs them.
  const part = stripContactDetails(input.query ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  if (!part) return { error: "Say which part to look for, e.g. 'front shock absorbers'." };
  const jobId = input.jobId?.trim().toUpperCase() || undefined;

  try {
    let forJob: FindPartResult["for"] = null;
    let partIds: string[] = [];
    let makeModel: string | null = null;
    if (jobId) {
      const { data, error } = await db()
        .from("jobs")
        .select("id, part_ids, vehicle:vehicles(make, model, year)")
        .eq("id", jobId)
        .maybeSingle();
      if (error) {
        console.error("[find_part] job lookup failed:", error.message);
        return { error: `Couldn't read job ${jobId} right now.` };
      }
      if (!data) return { error: `There is no job ${jobId}.` };
      const v = (data as unknown as { vehicle: { make: string; model: string; year: number } | null }).vehicle;
      if (!v) return { error: `Job ${jobId} has no car on file.` };
      forJob = { jobId, vehicle: `${v.make} ${v.model} ${v.year}` };
      partIds = (data as { part_ids: string[] | null }).part_ids ?? [];
      makeModel = `${v.make} ${v.model}`;
    }

    const [inStock, web] = await Promise.all([
      stockFor(part, partIds, makeModel),
      webFor(forJob ? `${part}, for a ${forJob.vehicle}` : part),
    ]);
    return { query: part, for: forJob, inStock, web };
  } catch (e) {
    // Never guess stock: say we couldn't read it.
    console.error("[find_part] failed:", e instanceof Error ? e.message : e);
    return { error: "Couldn't read our parts stock right now." };
  }
}
