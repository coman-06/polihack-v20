import "server-only";
import savedSearch from "@/data/parts-saved-search.json";
import { searchSecondHandListings, stripContactDetails } from "./ai";
import { CATALOG } from "./catalog";
import { db } from "./db";
import { logActivity } from "./workshop";

// find_part and the parts report: our stock, then offers found live on the web, side by
// side: second-hand ads on Romanian classifieds (OLX, Publi24, Autovit) and new parts in
// online shops (eMAG, PieseAuto). The web search receives only the part and the car's
// make, model and year, never a customer, plate or job detail. We show search results and
// link out; we never copy listings or buy anything.

const SITES = ["olx.ro", "publi24.ro", "autovit.ro"];
const NEW_SHOPS = ["emag.ro", "pieseauto.ro"];
const SITE_NAMES: Record<string, string> = {
  "olx.ro": "OLX",
  "publi24.ro": "Publi24",
  "autovit.ro": "Autovit",
  "emag.ro": "eMAG",
  "pieseauto.ro": "PieseAuto",
};
const SEARCH_TIMEOUT_MS = 20_000;
const CACHE_MS = 10 * 60_000;

export type FindPartResult = {
  query: string;
  for: { jobId: string; vehicle: string } | null;
  inStock: { partId: string; name: string; stock: number; priceRon: number }[];
  web: {
    status: "ok" | "saved" | "unavailable";
    searchedAt: string;
    /** kind "used": an ad on a classifieds site; "new": an offer in a parts shop. */
    listings: { title: string; priceText: string | null; url: string; site: string; kind: "used" | "new" }[];
    /** With status "ok": a search that didn't answer, "used" (classifieds) or "new" (shops). */
    missed?: ("used" | "new")[];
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
  const d = [...SITES, ...NEW_SHOPS].find((s) => host === s || host.endsWith(`.${s}`));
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
  return {
    status: "saved",
    searchedAt: savedSearch.searchedAt,
    listings: savedSearch.listings.map((l) => ({ ...l, site: siteOf(l.url), kind: "used" as const })),
  };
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

type Listing = FindPartResult["web"]["listings"][number];
type Kind = Listing["kind"];

/**
 * Second-hand ads (classifieds) and new offers (parts shops), searched at the same time, so
 * both fit the same 20-second budget. One search failing still returns the other's results,
 * with its kind in `missed` so the card says it didn't answer (not "none found"); both
 * failing throws, so the caller falls back.
 */
async function marketOffers(what: string): Promise<{ listings: Listing[]; missed: Kind[] }> {
  const started = Date.now();
  const search = (domains: string[], kind: "used" | "new") =>
    searchSecondHandListings({ what, domains, maxSearches: 2, timeoutMs: SEARCH_TIMEOUT_MS, condition: kind }).then(
      (found) => found.map((l) => ({ ...l, site: siteOf(l.url), kind })),
      (e) => {
        console.error(`[parts] ${kind} search failed:`, e instanceof Error ? e.message : e);
        return null;
      },
    );
  const [used, fresh] = await Promise.all([search(SITES, "used"), search(NEW_SHOPS, "new")]);
  if (!used && !fresh) throw new Error("web search failed");
  const missed: Kind[] = [...(used ? [] : (["used"] as const)), ...(fresh ? [] : (["new"] as const))];
  // The link check stays inside the same 20-second budget (3 s at most).
  const listings = await withoutDeadLinks([...(used ?? []), ...(fresh ?? [])], Math.min(3000, SEARCH_TIMEOUT_MS - (Date.now() - started)));
  return { listings, missed };
}

async function webFor(what: string): Promise<FindPartResult["web"]> {
  const hit = cache.get(what);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.web;
  try {
    const { listings, missed } = await marketOffers(what);
    const web = { status: "ok" as const, searchedAt: new Date().toISOString(), listings, missed };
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

// ---------------------------------------------------------------------------
// The parts report, for the mechanic a job is assigned to: the parts the job uses,
// whether we have them for this car, and where to buy the missing ones. A catalog
// job (an oil change) uses the parts the catalog lists; another job, the parts on
// it. Missing parts are searched like find_part does: new offers in parts shops
// first, then second-hand ads, with plain search links that work even when the live
// search doesn't. Written right after the customer books and stored in the activity
// log (action "parts_report"), so it's ready before the mechanic opens the job. Only
// the part and the car's make, model and year leave the server.

export type PartsReport = {
  jobId: string;
  vehicle: string;
  service: string;
  generatedAt: string;
  allReady: boolean;
  parts: {
    need: string;
    ready: boolean;
    inStock: FindPartResult["inStock"];
    buy: null | {
      status: "ok" | "unavailable";
      searchedAt: string;
      listings: FindPartResult["web"]["listings"];
      /** A search that didn't answer: "used" (classifieds) or "new" (shops). */
      missed?: Kind[];
      searchLinks: { site: string; url: string }[];
    };
  }[];
};

// Search pages that work without the live search. Publi24 and Autovit have no stable
// search link for parts, so they appear only through the live results.
const olxSlug = (q: string) =>
  q
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
const shopSearchLinks = (q: string) => [
  { site: "eMAG", url: `https://www.emag.ro/search/${encodeURIComponent(q)}` },
  { site: "PieseAuto", url: `https://www.pieseauto.ro/cauta/?q=${encodeURIComponent(q).replace(/%20/g, "+")}` },
  { site: "OLX", url: `https://www.olx.ro/oferte/q-${olxSlug(q)}/` },
];

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

// Neighbouring parts whose ads share the part's words: "Carcasa filtru ulei", "Pompa ulei".
const NEIGHBOURS = /\b(baie|carcasa|pompa|capac|suport|termoflot|senzor|buson|garnitura|racitor|conducta|furtun|motoras|brat|rezervor)\b/;

/**
 * The ad's title names the part, as a phrase from the start of a word ("Baie ulei carter
 * motor" is not "ulei motor"), and isn't a neighbouring part ("Carcasa filtru ulei").
 * Words under 3 letters are left out, so "lichid frana DOT 4" matches "Lichid frână DOT4".
 */
const namesPart = (title: string, ro: string) => {
  const t = ` ${plain(title).replace(/[^a-z0-9]+/g, " ")}`;
  const phrase = plain(ro)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3)
    .join(" ");
  return t.includes(` ${phrase}`) && !NEIGHBOURS.test(t);
};

async function buyOptions(what: string, searchWords: string, ro?: string): Promise<NonNullable<PartsReport["parts"][number]["buy"]>> {
  const searchLinks = shopSearchLinks(searchWords);
  try {
    const { listings: found, missed } = await marketOffers(what);
    // New parts first: for a filter or oil that is what the mechanic fits. Classified ads
    // drift to neighbouring parts (an oil pan for "engine oil"), so when we know the part's
    // Romanian name, an ad must name it.
    const used = found.filter((l) => l.kind === "used" && (!ro || namesPart(l.title, ro)));
    const listings = [...found.filter((l) => l.kind === "new"), ...used];
    return { status: "ok", searchedAt: new Date().toISOString(), listings, missed, searchLinks };
  } catch (e) {
    console.error("[parts_report] search failed:", e instanceof Error ? e.message : e);
    return { status: "unavailable", searchedAt: new Date().toISOString(), listings: [], searchLinks };
  }
}

type ReportJob = {
  id: string;
  work: string;
  part_ids: string[] | null;
  vehicle: { make: string; model: string; year: number } | null;
};

async function savedReport(jobId: string): Promise<PartsReport | null> {
  const { data } = await db()
    .from("activity_log")
    .select("detail")
    .eq("action", "parts_report")
    .eq("target", jobId)
    .order("id", { ascending: false })
    .limit(1);
  try {
    return data?.[0]?.detail ? (JSON.parse(data[0].detail) as PartsReport) : null;
  } catch {
    return null;
  }
}

/** The parts report for a job: the saved one, or a new one (up to ~20 s with a shop search). Staff only; callers check. */
export async function partsReport(jobId: string, opts: { fresh?: boolean } = {}): Promise<PartsReport | { error: string }> {
  const id = jobId.trim().toUpperCase();
  const { data, error } = await db().from("jobs").select("id, work, part_ids, vehicle:vehicles(make, model, year)").eq("id", id).maybeSingle();
  if (error) {
    console.error("[parts_report] job lookup failed:", error.message);
    return { error: `Couldn't read job ${id} right now.` };
  }
  const job = data as unknown as ReportJob | null;
  if (!job) return { error: `No job ${id}.` };
  if (/^diagnostic:/i.test(job.work.trim())) return { error: `${id} is a diagnostic: the agent's suggestions list the parts to have ready.` };
  if (!job.vehicle) return { error: `Job ${id} has no car on file.` };
  if (!opts.fresh) {
    const s = await savedReport(id);
    if (s) return s;
  }

  const vehicle = `${job.vehicle.make} ${job.vehicle.model} ${job.vehicle.year}`;
  const makeModel = `${job.vehicle.make} ${job.vehicle.model}`;
  const entry = CATALOG.find((e) => e.name === job.work);
  try {
    let needs: { need: string; inStock: FindPartResult["inStock"]; search: { what: string; words: string; ro?: string } }[];
    if (entry) {
      needs = await Promise.all(
        entry.parts.map(async (p) => ({
          need: p.name,
          inStock: await stockFor(p.name, [], makeModel),
          search: p.anyCar ? { what: `${p.name} (${p.ro})`, words: p.ro, ro: p.ro } : { what: `${p.name} (${p.ro}), for a ${vehicle}`, words: `${p.ro} ${vehicle}`, ro: p.ro },
        })),
      );
    } else {
      // Not a catalog service (e.g. a clutch replacement the lead planned): the parts on the job.
      const ids = job.part_ids ?? [];
      const { data: rows, error: partsError } = ids.length
        ? await db().from("parts").select("id, name, stock, price_ron").in("id", ids)
        : { data: [], error: null };
      if (partsError) throw new Error(partsError.message);
      needs = ((rows ?? []) as { id: string; name: string; stock: number; price_ron: number }[]).map((r) => {
        const name = r.name.split(",")[0].trim();
        return {
          need: name,
          inStock: [{ partId: r.id, name: r.name, stock: r.stock, priceRon: r.price_ron }],
          search: { what: `${name}, for a ${vehicle}`, words: `${name} ${vehicle}` },
        };
      });
    }

    const parts = await Promise.all(
      needs.map(async (n) => {
        const ready = n.inStock.some((p) => p.stock > 0);
        return { need: n.need, ready, inStock: n.inStock, buy: ready ? null : await buyOptions(n.search.what, n.search.words, n.search.ro) };
      }),
    );
    const report: PartsReport = {
      jobId: id,
      vehicle,
      service: job.work,
      generatedAt: new Date().toISOString(),
      allReady: parts.every((p) => p.ready),
      parts,
    };
    await logActivity({ actor: "agent", action: "parts_report", target: id, allowed: true, detail: JSON.stringify(report) });
    return report;
  } catch (e) {
    // Never guess stock: say we couldn't read it.
    console.error("[parts_report] failed:", e instanceof Error ? e.message : e);
    return { error: "Couldn't read our parts stock right now." };
  }
}
