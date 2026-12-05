import "server-only";
import { z } from "zod";
import { PART_AD_SITE_NAMES, partAdHref, partAdSite } from "@/components/activity-log/part-ad";
import { stripContactDetails } from "./ai";
import { check } from "./capabilities";
import { db } from "./db";
import type { SessionUser } from "./session";
import { logActivity } from "./workshop";

// A mechanic chose to buy a second-hand part from an ad on the parts card. Nothing is bought in
// the app and the agent never buys: the person buys on OLX, Publi24 or Autovit, and this only
// records their choice in the activity log, so the lead mechanic sees which parts were bought.

export const PART_PURCHASE_ACTION = "part_purchase";

/** A second click on the same ad within this time is the same purchase, not a new one. */
const REPEAT_MS = 10 * 60_000;

const JOB_ID = /^J-\d{1,6}$/;

const Body = z.object({
  jobId: z.string().regex(JOB_ID).nullish(),
  title: z.string().trim().min(1).max(200),
  priceText: z.string().trim().max(40).nullish(),
  site: z.string().trim().min(1).max(40),
  url: z
    .string()
    .max(2000)
    .refine((u) => partAdSite(u) !== null),
});

const FIELD_ERRORS: Record<string, string> = {
  url: `Only https links to ads on ${PART_AD_SITE_NAMES} can be recorded.`,
  title: "The ad needs a title of 1 to 200 characters.",
  priceText: "The price as listed can be at most 40 characters.",
  jobId: "The job must be a reference like J-110.",
  site: "Say which site the ad is on.",
};

function friendly(error: z.ZodError): string {
  const field = error.issues[0]?.path[0];
  return (typeof field === "string" && FIELD_ERRORS[field]) || "Send the ad's title, price, site and link.";
}

/** What the activity log row's detail holds, as JSON. Staff names only, never customer data. */
export interface PartPurchaseDetail {
  title: string;
  priceText: string | null;
  site: string;
  url: string;
  by: string;
}

export type PurchaseResult =
  | { ok: true; id: number; repeat: boolean }
  | { ok: false; code: 400 | 403 | 500; error: string };

/** The job a refused request named, if it is a well-formed reference: the refusal is logged against it. */
const jobIdOf = (raw: unknown) => {
  const j = (raw as { jobId?: unknown } | null)?.jobId;
  return typeof j === "string" && JOB_ID.test(j) ? j : undefined;
};

const same = (a: PartPurchaseDetail, b: PartPurchaseDetail) => a.url === b.url && a.title === b.title && a.by === b.by;

/**
 * The id of this person's record of the same ad (same link and title) for the same job in the
 * last 10 minutes, or null. Title too: several ads on a results page can share one link.
 */
async function recentRecord(user: SessionUser, jobId: string | undefined, rec: PartPurchaseDetail): Promise<number | null> {
  const since = new Date(Date.now() - REPEAT_MS).toISOString();
  let q = db()
    .from("activity_log")
    .select("id, detail")
    .eq("action", PART_PURCHASE_ACTION)
    .eq("actor", user.role)
    .eq("allowed", true)
    .gte("at", since);
  q = jobId ? q.eq("target", jobId) : q.is("target", null);
  const { data, error } = await q.order("id", { ascending: false }).limit(50);
  if (error) throw new Error(`activity_log: ${error.message}`);
  for (const row of (data ?? []) as { id: number; detail: string | null }[]) {
    try {
      if (same(JSON.parse(row.detail ?? "") as PartPurchaseDetail, rec)) return row.id;
    } catch {
      // Not one of ours; keep looking.
    }
  }
  return null;
}

/** Records that `user` chose to buy the part in this ad. A repeat returns the first record's id. */
export async function recordPartPurchase(user: SessionUser, raw: unknown): Promise<PurchaseResult> {
  const perm = check(user.role, "part.order");
  if (!perm.ok) {
    await logActivity({ actor: user.role, action: PART_PURCHASE_ACTION, target: jobIdOf(raw), allowed: false, detail: perm.reason });
    return { ok: false, code: 403, error: perm.reason };
  }

  const parsed = Body.safeParse(raw);
  if (!parsed.success) return { ok: false, code: 400, error: friendly(parsed.error) };
  const b = parsed.data;

  // The ad's own words, without a seller's phone number or email.
  const title = stripContactDetails(b.title).replace(/\s+/g, " ").trim();
  if (!title) return { ok: false, code: 400, error: FIELD_ERRORS.title };
  const rec: PartPurchaseDetail = {
    title,
    priceText: (b.priceText && stripContactDetails(b.priceText).trim()) || null,
    // From the link itself, so the site named always matches the ad.
    site: partAdSite(b.url)!,
    url: partAdHref(b.url)!,
    by: user.name,
  };
  const jobId = b.jobId ?? undefined;

  const earlier = await recentRecord(user, jobId, rec);
  if (earlier !== null) return { ok: true, id: earlier, repeat: true };

  await logActivity({ actor: user.role, action: PART_PURCHASE_ACTION, target: jobId, allowed: true, detail: JSON.stringify(rec) });
  // logActivity doesn't return the row: read it back, which also proves it was written.
  const id = await recentRecord(user, jobId, rec);
  if (id === null) return { ok: false, code: 500, error: "Couldn't record the purchase right now." };
  return { ok: true, id, repeat: false };
}
