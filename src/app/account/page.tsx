import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Car, CircleAlert, Settings2 } from "lucide-react";
import { AgentModeToggle } from "@/components/agent-mode-toggle";
import { DemoResetButton } from "@/components/demo-reset-button";
import { SignOutButton } from "@/components/sign-out-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { db } from "@/lib/db";
import { currentUser, type SessionUser } from "@/lib/session";

export const metadata: Metadata = { title: "Account" };

const ROLE_LABEL = { customer: "Customer", mechanic: "Mechanic", lead: "Lead mechanic" } as const;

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

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Account</h1>
        <p className="text-muted-foreground">Who you are signed in as, and what belongs to you.</p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{user.name}</CardTitle>
          <CardDescription>{ROLE_LABEL[user.role]}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-pretty text-muted-foreground">
            Demo account. All data is fictional.
          </p>
          <div className="-ml-2.5 sm:ml-0">
            <SignOutButton />
          </div>
        </CardContent>
      </Card>

      {user.role === "customer" && user.customerId && <CarsSection customerId={user.customerId} />}
      {user.role === "lead" && <DemoSettings />}
    </main>
  );
}

async function CarsSection({ customerId }: { customerId: NonNullable<SessionUser["customerId"]> }) {
  const cars = await ownCars(customerId);
  return (
    <section aria-labelledby="cars-title" className="flex flex-col gap-3">
      <h2 id="cars-title" className="text-lg font-semibold tracking-tight">
        Your cars
      </h2>
      {cars === null ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-pretty"
        >
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-destructive" />
          We couldn&apos;t load your cars just now. Reload the page in a moment.
        </p>
      ) : cars.length === 0 ? (
        <p className="rounded-xl border border-dashed p-4 text-sm text-pretty text-muted-foreground">
          No cars on your account yet. Add one when you book a repair with the Assistant.
        </p>
      ) : (
        <ul className="flex flex-col divide-y rounded-xl border bg-card">
          {cars.map((c) => (
            <li key={c.id} className="flex items-center gap-3 px-4 py-3">
              <Car aria-hidden className="size-5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 font-medium">
                {c.make} {c.model} <span className="font-normal text-muted-foreground tabular-nums">{c.year}</span>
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
      )}
    </section>
  );
}

function DemoSettings() {
  return (
    <section aria-labelledby="demo-title" className="flex flex-col gap-3">
      <h2 id="demo-title" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
        <Settings2 aria-hidden className="size-5 text-muted-foreground" />
        Demo settings
      </h2>
      <ul className="flex flex-col divide-y rounded-xl border bg-card">
        <li className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-0.5">
            <p className="font-medium">Workshop chat</p>
            <p className="text-sm text-pretty text-muted-foreground">
              Switch this browser to the scripted fallback, with no AI model, if the model API is down.
            </p>
          </div>
          <div className="shrink-0">
            <AgentModeToggle />
          </div>
        </li>
        <li className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-0.5">
            <p className="font-medium">Demo data</p>
            <p className="text-sm text-pretty text-muted-foreground">
              Put the workshop back to the starting day: jobs, lifts and messages.
            </p>
          </div>
          <div className="shrink-0">
            <DemoResetButton />
          </div>
        </li>
      </ul>
    </section>
  );
}
