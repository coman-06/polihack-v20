// The second-hand sites find_part searches. A part purchase is recorded only for an ad on one
// of them, and only an https link to one of them opens from the parts card's Buy button or from
// the activity log. No imports: the purchase route on the server and the browser both use it.

const SITES: Record<string, string> = { "olx.ro": "OLX", "publi24.ro": "Publi24", "autovit.ro": "Autovit" };

/** "OLX, Publi24 or Autovit", for messages. */
export const PART_AD_SITE_NAMES = "OLX, Publi24 or Autovit";

/**
 * The site's name ("OLX") when `url` is an https link to olx.ro, publi24.ro or autovit.ro, or a
 * subdomain of one (www.olx.ro, m.olx.ro); otherwise null. A login in the link
 * (https://olx.ro@evil.example) or a non-standard port is refused too.
 */
export function partAdSite(url: string): string | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return null;
  const host = u.hostname.toLowerCase().replace(/\.$/, "");
  const domain = Object.keys(SITES).find((d) => host === d || host.endsWith(`.${d}`));
  return domain ? SITES[domain] : null;
}

/** The ad's link, normalised, when it is safe to open; otherwise null. */
export function partAdHref(url: string): string | null {
  return partAdSite(url) ? new URL(url).href : null;
}
