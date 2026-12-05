import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowRight, Bot, Car, CircleAlert, Eye, MessageCircle, RotateCcw, Settings2 } from "lucide-react";
import { AgentModeToggle } from "@/components/agent-mode-toggle";
import { DemoResetButton } from "@/components/demo-reset-button";
import { SignOutButton } from "@/components/sign-out-button";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { WhatsAppLine, WhatsAppProvider, WhatsAppToggle, type WhatsAppStatus } from "@/components/whatsapp-toggle";
import { db } from "@/lib/db";
import { currentUser, type SessionUser } from "@/lib/session";
import { trialOnly, whatsappAvailable, whatsappView } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Account" };

const ROLE = {
  customer: { label: "Customer", can: "You book repairs on the Assistant and follow your car on My car." },
  mechanic: { label: "Mechanic", can: "You see your own jobs on the workshop board, mark them started or done, and report problems." },
  lead: { label: "Lead mechanic", can: "You see the whole day, approve or reject every re-plan, and run the demo settings below." },
} as const;

// The shared buttons are small for desktop toolbars; on a phone they need a 44 px target.
const TOUCH = "[&_button]:h-11 [&_a]:h-11 sm:[&_button]:h-8 sm:[&_a]:h-8";

type OwnCar = { id: string; make: string; model: string; year: number; plate: string | null };

/** The signed-in customer's own cars, or null if the database didn't answer. */
async function ownCars(customerId: string): Promise<OwnCar[] | null> {
  try {
    const { data, error } = await db()
      .from("vehicles")
      .select("id, make, model, year, plate")
      .eq("customer_id", customerId)
      .order("year", { ascending: false });
    if (error) throw error;
    return (data ?? []) as OwnCar[];
  } catch (e) {
    console.error("Account: couldn't load the customer's cars", e);
    return null;
  }
}

export default async function AccountPage() {
  const user = await currentUser();
  if (!user) redirect("/sign-in?next=/account");
  const role = ROLE[user.role];

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Account</h1>
        <p className="text-pretty text-muted-foreground">Who you&apos;re signed in as, and what belongs to you.</p>
      </header>

      <section aria-label="You" className="flex flex-col gap-4 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span
            aria-hidden
            className="grid size-11 shrink-0 place-items-center rounded-full bg-foreground text-base font-semibold text-background"
          >
            {user.name.trim().charAt(0).toUpperCase() || "?"}
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="truncate text-lg font-semibold tracking-tight">{user.name}</span>
              <span className="rounded-full border px-2 py-0.5 text-xs font-medium text-muted-foreground">{role.label}</span>
            </p>
            <p className="text-sm text-pretty text-muted-foreground">{role.can}</p>
            <p className="text-sm text-muted-foreground">Demo account. All data is fictional.</p>
          </div>
        </div>
        <div className={cn("shrink-0 max-sm:[&_button]:w-full max-sm:[&_button]:border-border", TOUCH)}>
          <SignOutButton />
        </div>
      </section>

      {user.role === "customer" && user.customerId && (
        // The cars come from the database: the rest of the page shows at once, the list when it's there.
        <Suspense fallback={<CarsLoading />}>
          <CarsSection customerId={user.customerId} />
        </Suspense>
      )}
      {user.role === "customer" && user.customerId && (
        // Nothing shows until we know the add-on is on: no placeholder that names WhatsApp.
        <Suspense fallback={null}>
          <WhatsAppSection customerId={user.customerId} />
        </Suspense>
      )}
      {user.role === "mechanic" && <NextStep href="/workshop" label="Open the workshop board" />}
      {user.role === "lead" && <DemoSettings />}
    </main>
  );
}

function NextStep({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 gap-2 self-start sm:h-10")}>
      {label}
      <ArrowRight data-icon="inline-end" aria-hidden />
    </Link>
  );
}

async function CarsSection({ customerId }: { customerId: NonNullable<SessionUser["customerId"]> }) {
  const cars = await ownCars(customerId);
  return (
    <section aria-labelledby="cars-title" className="flex flex-col gap-3">
      <header className="flex flex-col gap-0.5">
        <h2 id="cars-title" className="text-lg font-semibold tracking-tight">
          Your cars
        </h2>
        <p className="text-sm text-pretty text-muted-foreground">
          The assistant only ever sees the make, model and year, never the plate.
        </p>
      </header>
      {cars === null ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="flex items-start gap-2 text-pretty">
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-red-700 dark:text-red-300" />
            We couldn&apos;t load your cars just now. Your bookings are safe.
          </p>
          {/* A full reload: this is a server page. */}
          <a href="/account" className={cn(buttonVariants({ variant: "outline" }), "h-11 shrink-0 sm:h-8")}>
            Try again
          </a>
        </div>
      ) : cars.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed p-5 text-sm">
          <p className="flex items-start gap-2 text-pretty text-muted-foreground">
            <Car aria-hidden className="mt-0.5 size-4 shrink-0" />
            No cars on your account yet. A car is added when an account is created.
          </p>
          <NextStep href="/assistant" label="Describe a problem on the Assistant" />
        </div>
      ) : (
        <>
          <ul className="flex flex-col divide-y rounded-xl border bg-card">
            {cars.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
                <Car aria-hidden className="size-5 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 font-medium">
                  {c.make} {c.model}{" "}
                  <span className="font-normal text-muted-foreground tabular-nums">{c.year}</span>
                </span>
                {c.plate && (
                  <span className="shrink-0 rounded-md border bg-background px-2 py-0.5 font-mono text-sm tracking-wide">
                    <span className="sr-only">Plate </span>
                    {c.plate}
                  </span>
                )}
              </li>
            ))}
          </ul>
          <NextStep href="/my-car" label="See your bookings on My car" />
        </>
      )}
    </section>
  );
}

function CarsLoading() {
  return (
    <section aria-labelledby="cars-title" aria-busy="true" className="flex flex-col gap-3">
      <header className="flex flex-col gap-0.5">
        <h2 id="cars-title" className="text-lg font-semibold tracking-tight">
          Your cars
        </h2>
        <p role="status" className="text-sm text-muted-foreground">
          Loading your cars…
        </p>
      </header>
      <div aria-hidden className="flex items-center gap-3 rounded-xl border bg-card px-4 py-3">
        <Skeleton className="size-5 rounded" />
        <Skeleton className="h-4 w-40" />
        <Skeleton className="ml-auto h-6 w-24 rounded-md" />
      </div>
    </section>
  );
}

function SettingRow({
  icon: Icon,
  title,
  line,
  children,
}: {
  icon: typeof Bot;
  title: string;
  line: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <li className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="flex min-w-0 items-start gap-3">
        <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
        <div className="flex flex-col gap-0.5">
          <p className="font-medium">{title}</p>
          <div className="text-sm text-pretty text-muted-foreground">{line}</div>
        </div>
      </div>
      <div className={cn("shrink-0 pl-8 sm:pl-0", TOUCH)}>{children}</div>
    </li>
  );
}

// Only when the workshop has bought the add-on: otherwise nothing about WhatsApp shows.
async function WhatsAppSection({ customerId }: { customerId: NonNullable<SessionUser["customerId"]> }) {
  let initial: WhatsAppStatus | undefined;
  try {
    initial = await whatsappView(customerId);
  } catch (e) {
    // The client asks again, and shows a retry if that fails too.
    console.error("Account: couldn't read the WhatsApp status", e);
  }
  if (initial && !initial.enabled) return null;
  return (
    <WhatsAppProvider initial={initial} hideWhenDisabled>
      <section id="whatsapp" aria-labelledby="whatsapp-title" className="flex scroll-mt-20 flex-col gap-3">
        <header className="flex flex-col gap-0.5">
          <h2 id="whatsapp-title" className="text-lg font-semibold tracking-tight">
            WhatsApp updates
          </h2>
          <p className="text-sm text-pretty text-muted-foreground">
            The chat assistant never gets your name, phone, email or plate from your account; what you type in the chat
            reaches it as typed. A separate WhatsApp notifier gets your phone
            number only for updates you confirmed twice, and you can stop them at any time.
          </p>
        </header>
        <ul className="flex flex-col divide-y rounded-xl border bg-card">
          <SettingRow icon={MessageCircle} title="Repair updates on WhatsApp" line={<WhatsAppLine />}>
            <WhatsAppToggle />
          </SettingRow>
        </ul>
      </section>
    </WhatsAppProvider>
  );
}

function DemoSettings() {
  return (
    <section aria-labelledby="demo-title" className="flex flex-col gap-3">
      <header className="flex flex-col gap-0.5">
        <h2 id="demo-title" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
          <Settings2 aria-hidden className="size-5 text-muted-foreground" />
          Demo settings
        </h2>
        <p className="text-sm text-pretty text-muted-foreground">
          For the live demo. Only the lead mechanic sees these.
        </p>
      </header>
      <ul className="flex flex-col divide-y rounded-xl border bg-card">
        <SettingRow
          icon={Eye}
          title="Agent's view"
          line="Redraws the board from exactly what the agent receives: references and cars, no names. The switch is in the board's header."
        >
          <Link href="/workshop" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")} data-slot="button">
            Open the board
            <ArrowRight data-icon="inline-end" aria-hidden />
          </Link>
        </SettingRow>
        <SettingRow
          icon={Bot}
          title="Workshop chat"
          line="If the model API is down, switch this browser to the scripted fallback: the same plan and approvals, no AI model."
        >
          <AgentModeToggle />
        </SettingRow>
        <Suspense fallback={<AddonRow state={null} />}>
          <WhatsAppAddon />
        </Suspense>
        <SettingRow
          icon={RotateCcw}
          title="Demo data"
          line="Puts the workshop back to the starting day: jobs, lifts, bookings and messages. Asks before it resets."
        >
          <DemoResetButton />
        </SettingRow>
      </ul>
    </section>
  );
}

async function WhatsAppAddon() {
  const on = await whatsappAvailable().catch(() => false);
  return <AddonRow state={on ? (trialOnly() ? "trial" : "active") : "off"} />;
}

// Read-only: the add-on is set up in the server's environment (Infobip key and sender), not here.
function AddonRow({ state }: { state: "active" | "trial" | "off" | null }) {
  return (
    <SettingRow
      icon={MessageCircle}
      title="WhatsApp updates (paid add-on)"
      line={
        state === "trial"
          ? "Active in trial mode: only the workshop's test phone receives messages. Customers opt in twice."
          : "Repair updates sent by the agent through Infobip, only to customers who confirmed twice."
      }
    >
      {state === null ? (
        <Skeleton className="h-6 w-24 rounded-full" />
      ) : (
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-sm font-medium",
            state === "off" ? "text-muted-foreground" : "border-emerald-600/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
          )}
        >
          <span aria-hidden className={cn("size-1.5 rounded-full", state === "off" ? "bg-muted-foreground/60" : "bg-emerald-600")} />
          {state === "off" ? "Not set up" : state === "trial" ? "Active (trial)" : "Active"}
        </span>
      )}
    </SettingRow>
  );
}
