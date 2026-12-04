import Link from "next/link";
import { SessionMenu } from "./session-menu";

// Stub: replaced by the site-header issue. Keep the export name, no props, and <SessionMenu />.
export function SiteHeader() {
  return (
    <header className="flex items-center gap-6 border-b px-6 py-3 text-sm">
      <Link href="/" className="font-semibold">
        Workshop desk
      </Link>
      <nav className="flex flex-1 gap-4 text-muted-foreground">
        <Link href="/request">Request a repair</Link>
        <Link href="/workshop">Workshop</Link>
        <Link href="/capabilities">Capabilities</Link>
      </nav>
      <SessionMenu />
    </header>
  );
}
