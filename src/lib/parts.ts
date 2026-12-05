import "server-only";
import savedSearch from "@/data/parts-saved-search.json";
import { searchSecondHandListings } from "./ai";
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

const words = (s: string) =>
  s
    .toLowerCase()
    .split(/[^a-z0-9ăâîșşțţ]+/i)
    .map((w) => w.replace(/s$/, ""))
    .filter((w) => w.length >= 3 && !STOP.has(w));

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
      const name = p.name.toLowerCase();
      const matches = want.length > 0 && want.every((w) => name.includes(w));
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
  return { status: "saved", searchedAt: savedSearch.searchedAt, listings: savedSearch.listings.map((l) => ({ ...l, site: siteOf(l.url) })) };
}

async function webFor(what: string): Promise<FindPartResult["web"]> {
  const hit = cache.get(what);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.web;
  try {
    const listings = await searchSecondHandListings({ what, domains: SITES, maxSearches: 2, timeoutMs: SEARCH_TIMEOUT_MS });
    const web = {
      status: "ok" as const,
      searchedAt: new Date().toISOString(),
      listings: listings.map((l) => ({ ...l, site: siteOf(l.url) })),
    };
    cache.set(what, { at: Date.now(), web });
    return web;
  } catch (e) {
    console.error("[find_part] web search failed:", e instanceof Error ? e.message : e);
    return savedFor(what) ?? { status: "unavailable", searchedAt: new Date().toISOString(), listings: [] };
  }
}

export async function findPart(input: { query: string; jobId?: string }): Promise<FindPartResult | { error: string }> {
  // Only the part itself: no digits that could be a phone or plate, and short.
  const part = input.query.replace(/\d{4,}/g, "").replace(/\s+/g, " ").trim().slice(0, 80);
  if (!part) return { error: "Say which part to look for, e.g. 'front shock absorbers'." };

  let forJob: FindPartResult["for"] = null;
  let partIds: string[] = [];
  let makeModel: string | null = null;
  if (input.jobId) {
    const { data, error } = await db()
      .from("jobs")
      .select("id, part_ids, vehicle:vehicles(make, model, year)")
      .eq("id", input.jobId)
      .maybeSingle();
    if (error) return { error: `Couldn't read job ${input.jobId}: ${error.message}` };
    if (!data) return { error: `There is no job ${input.jobId}.` };
    const v = (data as unknown as { vehicle: { make: string; model: string; year: number } }).vehicle;
    forJob = { jobId: input.jobId, vehicle: `${v.make} ${v.model} ${v.year}` };
    partIds = (data as { part_ids: string[] | null }).part_ids ?? [];
    makeModel = `${v.make} ${v.model}`;
  }

  const [inStock, web] = await Promise.all([
    stockFor(part, partIds, makeModel),
    webFor(forJob ? `${part}, for a ${forJob.vehicle}` : part),
  ]);
  return { query: part, for: forJob, inStock, web };
}
