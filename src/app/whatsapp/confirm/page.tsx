import type { Metadata } from "next";
import { Suspense } from "react";
import { inspectWhatsAppLink } from "@/lib/whatsapp";
import { WhatsAppLink, WhatsAppLinkError, WhatsAppLinkSkeleton } from "../whatsapp-link";

// The token is in the address: keep it out of referrers and search engines.
export const metadata: Metadata = { title: "Confirm WhatsApp updates", referrer: "no-referrer", robots: { index: false, follow: false } };

// Opened from a WhatsApp message, usually on a phone. A GET only looks at the link:
// link previews open links, so only the page's button (a POST) changes anything.
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const t = (await searchParams).t;
  const token = typeof t === "string" ? t.trim() : "";
  return (
    <Suspense fallback={<WhatsAppLinkSkeleton />}>
      <Checked token={token} />
    </Suspense>
  );
}

async function Checked({ token }: { token: string }) {
  if (!token || token.length > 200) return <WhatsAppLink action="confirm" status="invalid" car={null} token="" />;
  let link: Awaited<ReturnType<typeof inspectWhatsAppLink>>;
  try {
    link = await inspectWhatsAppLink(token);
  } catch (e) {
    console.error("WhatsApp confirm link: couldn't check it", e);
    return <WhatsAppLinkError />;
  }
  // A stop token opened on the confirm page (or the other way round) is not this page's link.
  const status = link.action && link.action !== "confirm" ? "invalid" : link.status;
  return <WhatsAppLink action="confirm" status={status} car={link.car} token={token} />;
}
