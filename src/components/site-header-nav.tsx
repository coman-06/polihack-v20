"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { APP_NAME } from "@/lib/brand";
import type { Role } from "@/lib/capabilities";
import { ThemeToggle } from "./theme-toggle";

/** Who is looking at the header: a signed-in role, or nobody. */
export type NavRole = Role | "guest";

type NavLink = { href: string; label: string };

const ASSISTANT: NavLink = { href: "/assistant", label: "Assistant" };
const ACCOUNT: NavLink = { href: "/account", label: "Account" };

/** Each role sees exactly its own tabs. /assistant sends signed-out visitors to sign in. */
const LINKS: Record<NavRole, readonly NavLink[]> = {
  guest: [
    { href: "/", label: "Home" },
    { href: "/assistant", label: "Book a repair" },
  ],
  customer: [{ href: "/my-car", label: "My car" }, ASSISTANT, ACCOUNT],
  mechanic: [{ href: "/workshop", label: "Workshop" }, ASSISTANT, ACCOUNT],
  lead: [{ href: "/workshop", label: "Workshop" }, ASSISTANT, { href: "/activity", label: "Activity" }, ACCOUNT],
};

function isCurrent(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** The header's interactive part: the role's links with the current page marked, and the phone menu. */
export function SiteHeaderNav({ role, session }: { role: NavRole; session: ReactNode }) {
  const pathname = usePathname();
  const links = LINKS[role];
  const [open, setOpen] = useState(false);

  // Close the phone menu on any navigation, including links inside the session slot.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    // On /workshop the chat panel sits below the header. While it's open, CopilotKit narrows the
    // body by the panel's width (480 px from 768 px up); the header takes that width back, in step
    // with the body's 300 ms slide, so the tabs, who's signed in and Sign out all still fit.
    // Only while the body really has that margin: CopilotKit doesn't add it when the chat was
    // opened on a phone and the window then widened, and the header must not overflow then.
    // On a phone the open menu drops over the panel.
    <header
      className={cn(
        "sticky top-0 z-40 border-b bg-background/95 supports-backdrop-filter:bg-background/80 supports-backdrop-filter:backdrop-blur-sm",
        "md:transition-[margin-inline-end] md:duration-300 md:ease-out md:[body[style*=margin-inline-end]:has([data-chat-below-header]_[data-copilot-sidebar][aria-hidden=false])_&]:-me-[480px]",
        open && "z-[1250] bg-background supports-backdrop-filter:bg-background",
      )}
    >
      {/* On a phone the logo, theme and menu controls are 44 px touch targets; the gap shrinks
          by the same amount, so the icons sit where they did. The desktop header is unchanged. */}
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-6 px-4 max-sm:gap-4 sm:px-6">
        <Link
          href="/"
          onClick={() => setOpen(false)}
          aria-current={pathname === "/" ? "page" : undefined}
          className="-mx-1 flex shrink-0 items-center gap-2 rounded-md px-1 py-1 font-semibold max-sm:min-h-11 whitespace-nowrap tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span
            aria-hidden
            className="grid size-6 place-items-center rounded-md bg-foreground text-[0.7rem] font-bold text-background"
          >
            {APP_NAME.charAt(0)}
          </span>
          {APP_NAME}
        </Link>

        <nav aria-label="Main" className="ml-auto hidden lg:block">
          <ul className="flex items-center gap-1 text-sm">
            {links.map(({ href, label }) => {
              const current = isCurrent(pathname, href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "relative inline-flex h-9 items-center rounded-md px-3 whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                      current
                        ? "font-medium text-foreground after:absolute after:inset-x-3 after:-bottom-[11px] after:h-0.5 after:rounded-full after:bg-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="hidden shrink-0 items-center gap-3 border-l pl-4 whitespace-nowrap lg:flex">
          {session}
          <ThemeToggle className="-mr-2" />
        </div>

        <ThemeToggle className="ml-auto lg:hidden" />
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="site-menu"
          className="-mr-2 inline-flex size-10 items-center justify-center rounded-md max-sm:size-11 text-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 lg:hidden"
        >
          {open ? <X aria-hidden className="size-5" /> : <Menu aria-hidden className="size-5" />}
          <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
        </button>
      </div>

      <nav
        id="site-menu"
        aria-label="Main"
        hidden={!open}
        className="border-t lg:hidden"
      >
        <ul className="mx-auto flex w-full max-w-6xl flex-col px-2 py-2 sm:px-4">
          {links.map(({ href, label }) => {
            const current = isCurrent(pathname, href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  onClick={() => setOpen(false)}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "flex h-12 items-center justify-between rounded-md px-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    current
                      ? "bg-muted font-medium text-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {label}
                  {current && (
                    <span className="text-xs font-normal text-muted-foreground">You are here</span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="mx-auto w-full max-w-6xl border-t px-5 py-3 sm:px-7">{session}</div>
      </nav>
    </header>
  );
}
