"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, CircleAlert, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type As = "demo_customer" | "lead" | "mechanic";

// The same limits /api/session checks, so the form says what's wrong before it asks the server.
const FIELDS = [
  { name: "name", label: "Full name", placeholder: "Ana Popescu", autoComplete: "name", wide: false },
  { name: "phone", label: "Phone", placeholder: "+40 7xx xxx xxx", autoComplete: "tel", type: "tel", wide: false },
  { name: "email", label: "Email", placeholder: "ana@example.com", autoComplete: "email", type: "email", wide: true },
  { name: "make", label: "Car make", placeholder: "Dacia", wide: false },
  { name: "model", label: "Model", placeholder: "Logan", wide: false },
  { name: "year", label: "Year", placeholder: "2018", type: "number", inputMode: "numeric", wide: false },
  { name: "plate", label: "Number plate", placeholder: "CJ 12 ABC", wide: false },
] as const;

type Field = (typeof FIELDS)[number]["name"];
type Errors = Partial<Record<Field, string>>;

const MAX_YEAR = 2027;

function validate(name: Field, raw: string): string | undefined {
  const v = raw.trim();
  switch (name) {
    case "name":
      return v.length < 2 ? "Enter your name." : v.length > 80 ? "Use at most 80 characters." : undefined;
    case "phone":
      return v.replace(/\D/g, "").length < 6 || v.length > 30 ? "Enter a phone number, like +40 712 345 678." : undefined;
    case "email":
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && v.length <= 120 ? undefined : "Enter an email address, like ana@example.com.";
    case "make":
      return v.length < 2 ? "Enter the car's make." : v.length > 40 ? "Use at most 40 characters." : undefined;
    case "model":
      return v.length < 1 ? "Enter the model." : v.length > 40 ? "Use at most 40 characters." : undefined;
    case "year": {
      const y = Number(v);
      return Number.isInteger(y) && y >= 1980 && y <= MAX_YEAR ? undefined : `Enter a year from 1980 to ${MAX_YEAR}.`;
    }
    case "plate":
      return v.length < 4 || v.length > 15 ? "Enter the plate, like CJ 12 ABC." : undefined;
  }
}

function Spinner() {
  return <Loader2 aria-hidden className="animate-spin" />;
}

function Group({ title, description, children, className }: { title: string; description: string; children: ReactNode; className?: string }) {
  const id = `group-${title.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <section aria-labelledby={id} className={cn("flex flex-col gap-4", className)}>
      <header className="flex flex-col gap-1">
        <h2 id={id} className="text-lg font-semibold tracking-tight">
          {title}
        </h2>
        <p className="text-sm text-pretty text-muted-foreground">{description}</p>
      </header>
      {children}
    </section>
  );
}

export function SignInForm({ next }: { next: string }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);

  // The error sits above both groups: bring it into view, since the button pressed may be far below it.
  useEffect(() => {
    if (error) alertRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [error]);

  async function signIn(body: Record<string, unknown>, fallback: string) {
    setBusy(String(body.as));
    setError(null);
    let res: Response;
    try {
      res = await fetch("/api/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
    } catch {
      setError("We couldn't reach the workshop. Check your connection and try again.");
      setBusy(null);
      return;
    }
    if (!res.ok) {
      setError((await res.json().catch(() => ({}))).error ?? "Please try again in a moment.");
      setBusy(null);
      return;
    }
    // Full page load: the agent runtime must rebuild its agents for the new user.
    window.location.assign(next || fallback);
  }

  function checkField(name: Field, value: string) {
    setErrors((prev) => ({ ...prev, [name]: validate(name, value) }));
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const found: Errors = {};
    for (const { name } of FIELDS) {
      const msg = validate(name, String(f.get(name) ?? ""));
      if (msg) found[name] = msg;
    }
    setErrors(found);
    const firstBad = FIELDS.find(({ name }) => found[name]);
    if (firstBad) {
      formRef.current?.querySelector<HTMLInputElement>(`[name="${firstBad.name}"]`)?.focus();
      return;
    }
    signIn(
      {
        as: "new_customer",
        name: f.get("name"),
        phone: f.get("phone"),
        email: f.get("email"),
        make: f.get("make"),
        model: f.get("model"),
        year: Number(f.get("year")),
        plate: f.get("plate"),
      },
      "/assistant",
    );
  }

  const account = (as: As, initial: string, title: string, who: string, can: string, fallback: string) => (
    // A container query, not a breakpoint: the staff column is narrow on wide screens.
    <div className="@container rounded-xl border bg-card">
      <div className="flex flex-col gap-4 p-4 sm:p-5 @md:flex-row @md:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span
            aria-hidden
            className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-sm font-semibold"
          >
            {initial}
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="font-medium">
              {title} <span className="font-normal text-muted-foreground">· {who}</span>
            </p>
            <p className="text-sm text-pretty text-muted-foreground">{can}</p>
          </div>
        </div>
        <Button
          size="lg"
          className="shrink-0 @md:self-center"
          onClick={() => signIn({ as }, fallback)}
          disabled={busy !== null}
          aria-label={busy === as ? `Signing in as ${title}` : `Continue as ${title}`}
        >
          {busy === as ? (
            <>
              <Spinner />
              Signing in…
            </>
          ) : (
            <>
              Continue
              <ArrowRight aria-hidden data-icon="inline-end" />
            </>
          )}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-8">
      {error && (
        <div
          ref={alertRef}
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          <p className="text-pretty">
            <span className="font-medium">We couldn&apos;t sign you in.</span> {error}
          </p>
        </div>
      )}

      <div className="grid gap-12 lg:grid-cols-[1.35fr_1fr] lg:gap-16">
        <Group title="Customers" description="Describe your car's problem, book a slot and follow your car.">
          {account(
            "demo_customer",
            "D",
            "Demo customer",
            "Dorin",
            "Owns a Ford Focus. Describes a problem, books a slot and sees it on My car.",
            "/assistant",
          )}

          <div className="flex flex-col gap-5 rounded-xl border bg-card p-4 sm:p-5">
            <div className="flex flex-col gap-1">
              <h3 className="font-medium">Create an account</h3>
              <p className="flex items-start gap-2 text-sm text-pretty text-muted-foreground">
                <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                Demo accounts. All data is fictional. The AI assistant never sees your name, phone,
                email or plate.
              </p>
            </div>

            <form ref={formRef} noValidate onSubmit={onSubmit}>
              <fieldset disabled={busy !== null} className="grid gap-x-3 gap-y-4 sm:grid-cols-2">
                <legend className="sr-only">Your details and your car</legend>
                {FIELDS.map((field) => {
                  const id = `signup-${field.name}`;
                  const msg = errors[field.name];
                  return (
                    <div key={field.name} className={cn("flex flex-col gap-1.5", field.wide && "sm:col-span-2")}>
                      <label htmlFor={id} className="text-sm font-medium">
                        {field.label}
                      </label>
                      <Input
                        id={id}
                        name={field.name}
                        type={"type" in field ? field.type : "text"}
                        inputMode={"inputMode" in field ? field.inputMode : undefined}
                        autoComplete={"autoComplete" in field ? field.autoComplete : "off"}
                        placeholder={field.placeholder}
                        min={field.name === "year" ? 1980 : undefined}
                        max={field.name === "year" ? MAX_YEAR : undefined}
                        required
                        aria-invalid={msg ? true : undefined}
                        aria-describedby={msg ? `${id}-error` : undefined}
                        onBlur={(e) => {
                          if (e.currentTarget.value !== "" || errors[field.name]) checkField(field.name, e.currentTarget.value);
                        }}
                        onChange={(e) => {
                          if (errors[field.name]) checkField(field.name, e.currentTarget.value);
                        }}
                        className="h-10"
                      />
                      {msg && (
                        <p id={`${id}-error`} className="text-xs text-destructive">
                          {msg}
                        </p>
                      )}
                    </div>
                  );
                })}
                <div className="pt-1 sm:col-span-2">
                  <Button type="submit" size="lg" className="w-full sm:w-auto">
                    {busy === "new_customer" ? (
                      <>
                        <Spinner />
                        Creating your account…
                      </>
                    ) : (
                      "Create account and continue"
                    )}
                  </Button>
                </div>
              </fieldset>
            </form>
          </div>
        </Group>

        <Group
          title="Workshop staff"
          description="Run the day on the workshop board, with the agent's help."
          className="lg:pt-0"
        >
          {account(
            "mechanic",
            "A",
            "Mechanic",
            "Andrei P.",
            "Sees his own jobs, marks them started or done, and reports disruptions like a broken lift.",
            "/workshop",
          )}
          {account(
            "lead",
            "I",
            "Lead mechanic",
            "Ioana M.",
            "Sees the whole day, including customers' names, and approves or rejects every re-plan.",
            "/workshop",
          )}
        </Group>
      </div>
    </div>
  );
}
