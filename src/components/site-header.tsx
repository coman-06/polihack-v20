import Link from "next/link";

// Stub: replaced by the site-header issue. Keep the export name and no props.
export function SiteHeader() {
  return (
    <header className="flex items-center gap-6 border-b px-6 py-3 text-sm">
      <Link href="/" className="font-semibold">
        Workshop desk
      </Link>
      <nav className="flex gap-4 text-muted-foreground">
        <Link href="/workshop">Workshop</Link>
        <Link href="/capabilities">Capabilities</Link>
      </nav>
    </header>
  );
}
