"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, CircleAlert, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type As = "demo_customer" | "lead" | "mechanic" | "mechanic_radu";

// The four one-click accounts: the judges' fast path. One line each on what that role sees.
const DEMO: { as: As; initial: string; title: string; who: string; sees: string; fallback: string }[] = [
  {
    as: "demo_customer",
    initial: "D",
    title: "Demo customer",
    who: "Dorin",
    sees: "The Assistant and My car: describes a problem, books a slot and follows his Ford Focus live.",
    fallback: "/assistant",
  },
  {
    as: "mechanic",
    initial: "A",
    title: "Mechanic",
    who: "Andrei P.",
    sees: "His own jobs on the workshop board: marks them started or done and reports a broken lift.",
    fallback: "/workshop",
  },
  {
    as: "mechanic_radu",
    initial: "R",
    title: "Mechanic",
    who: "Radu C.",
    sees: "Works on Dorin's Ford Focus today: when he starts it or waits for a part, Dorin sees it live on My car.",
    fallback: "/workshop",
  },
  {
    as: "lead",
    initial: "I",
    title: "Lead mechanic",
    who: "Ioana M.",
    sees: "The whole day with customers' names: approves every re-plan and holds the demo settings.",
    fallback: "/workshop",
  },
];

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

// Messages never repeat what was typed: it may be personal data.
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

function Problem({ message, alertRef }: { message: string; alertRef?: React.Ref<HTMLDivElement> }) {
  return (
    <div
      ref={alertRef}
      role="alert"
      className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-red-800 dark:text-red-300"
    >
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      <p className="text-pretty">
        <span className="font-medium">We couldn&apos;t sign you in.</span> {message}
      </p>
    </div>
  );
}

/** WhatsApp updates on offer at sign-up: the page reads it on the server (the API answers signed-in customers only). */
export type WhatsAppOffer = { enabled: boolean; trialOnly: boolean };

export function SignInForm({ next, whatsapp: wa }: { next: string; whatsapp?: WhatsAppOffer }) {
  const [busy, setBusy] = useState<string | null>(null);
  // Which part failed, so the message sits next to the button that was pressed.
  const [error, setError] = useState<{ where: "demo" | "form"; message: string } | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const termsRef = useRef<HTMLSpanElement>(null);
  const [terms, setTerms] = useState(false);
  const [termsError, setTermsError] = useState(false);
  // The WhatsApp box shows only when the workshop has bought the add-on; without the prop it stays hidden.
  const [wantsWa, setWantsWa] = useState(false);

  useEffect(() => {
    if (error) alertRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [error]);

  async function signIn(body: Record<string, unknown>, fallback: string) {
    const where = body.as === "new_customer" ? "form" : "demo";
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
      setError({ where, message: "We couldn't reach the workshop. Check your connection and try again." });
      setBusy(null);
      return;
    }
    if (!res.ok) {
      // The server's reasons are fixed sentences, never the typed details.
      const reason = (await res.json().catch(() => ({}))).error;
      setError({
        where,
        message:
          typeof reason === "string" && reason
            ? reason.replace(/\.?$/, ".")
            : "Something went wrong on our side. Try again in a moment.",
      });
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
    setTermsError(!terms);
    const firstBad = FIELDS.find(({ name }) => found[name]);
    if (firstBad) {
      formRef.current?.querySelector<HTMLInputElement>(`[name="${firstBad.name}"]`)?.focus();
      return;
    }
    if (!terms) {
      termsRef.current?.focus();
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
        acceptTerms: terms,
        whatsapp: Boolean(wa?.enabled && wantsWa),
      },
      "/assistant",
    );
  }

  const badCount = Object.values(errors).filter(Boolean).length + (termsError ? 1 : 0);

  return (
    <div className="flex flex-col gap-14">
      {/* The fast path: one click, no typing. */}
      <section aria-labelledby="demo-title" className="flex flex-col gap-4">
        <header className="flex flex-col gap-1">
          <h2 id="demo-title" className="text-lg font-semibold tracking-tight">
            Demo accounts: one click, no typing
          </h2>
          <p className="text-sm text-pretty text-muted-foreground">
            Pick who you want to be. All four share one fictional workshop, so a change one makes, the others see.
          </p>
        </header>

        {error?.where === "demo" && <Problem message={error.message} alertRef={alertRef} />}

        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {DEMO.map((d) => (
            <li key={d.as} className="flex flex-col gap-4 rounded-xl border bg-card p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <span
                  aria-hidden
                  className="grid size-10 shrink-0 place-items-center rounded-full bg-foreground text-sm font-semibold text-background"
                >
                  {d.initial}
                </span>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <p className="font-medium">
                    {d.title} <span className="font-normal text-muted-foreground">· {d.who}</span>
                  </p>
                  <p className="text-sm text-pretty text-muted-foreground">{d.sees}</p>
                </div>
              </div>
              <Button
                size="lg"
                className="mt-auto h-11 w-full gap-2 sm:h-10"
                onClick={() => signIn({ as: d.as }, d.fallback)}
                disabled={busy !== null}
                aria-label={busy === d.as ? `Signing in as ${d.title}` : `Continue as ${d.title}, ${d.who}`}
              >
                {busy === d.as ? (
                  <>
                    <Spinner />
                    Signing in…
                  </>
                ) : (
                  <>
                    Continue as {d.who}
                    <ArrowRight aria-hidden data-icon="inline-end" />
                  </>
                )}
              </Button>
            </li>
          ))}
        </ul>
      </section>

      {/* New customers: the slower path, below. */}
      <section aria-labelledby="signup-title" className="flex max-w-2xl flex-col gap-4">
        <header className="flex flex-col gap-1">
          <h2 id="signup-title" className="text-lg font-semibold tracking-tight">
            New customer? Create an account
          </h2>
          <p className="flex items-start gap-2 text-sm text-pretty text-muted-foreground">
            <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
            Use made-up details: this is a demo. The chat assistant never gets your name, phone, email or plate from your account; what you type in
            the chat reaches it as typed. A
            separate WhatsApp notifier gets your phone number only if you turn on updates and confirm them.
          </p>
        </header>

        <form ref={formRef} noValidate onSubmit={onSubmit} className="rounded-xl border bg-card p-4 sm:p-5">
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
                    className="h-11 sm:h-10"
                  />
                  {msg && (
                    <p id={`${id}-error`} className="flex items-start gap-1.5 text-sm text-red-700 dark:text-red-300">
                      <CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                      {msg}
                    </p>
                  )}
                </div>
              );
            })}

            <div className="flex flex-col gap-4 border-t pt-4 sm:col-span-2">
              <div className="flex flex-col gap-1">
                <label className="flex cursor-pointer items-start gap-3 text-sm max-sm:min-h-11 max-sm:py-1.5">
                  <Checkbox
                    ref={termsRef}
                    name="acceptTerms"
                    checked={terms}
                    onCheckedChange={(v) => {
                      setTerms(v);
                      if (v) setTermsError(false);
                    }}
                    aria-invalid={termsError || undefined}
                    aria-describedby={termsError ? "signup-terms-error" : undefined}
                    className="mt-0.5"
                  />
                  <span className="text-pretty">
                    I accept the{" "}
                    <Link
                      href="/terms"
                      target="_blank"
                      className="rounded-sm font-medium underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      terms and privacy notice
                      <span className="sr-only"> (opens in a new tab)</span>
                    </Link>
                  </span>
                </label>
                {termsError && (
                  <p id="signup-terms-error" className="flex items-start gap-1.5 pl-7 text-sm text-red-700 dark:text-red-300">
                    <CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                    Accept the terms to create an account.
                  </p>
                )}
              </div>

              {wa?.enabled && (
                <div className="flex flex-col gap-1">
                  <label className="flex cursor-pointer items-start gap-3 text-sm max-sm:min-h-11 max-sm:py-1.5">
                    <Checkbox
                      name="whatsapp"
                      checked={wantsWa}
                      onCheckedChange={setWantsWa}
                      aria-describedby="signup-whatsapp-help"
                      className="mt-0.5"
                    />
                    <span className="text-pretty">
                      <span className="font-medium">Send me WhatsApp updates about my repair.</span>{" "}
                      <span className="text-muted-foreground">Optional</span>
                    </span>
                  </label>
                  <p id="signup-whatsapp-help" className="pl-7 text-sm text-pretty text-muted-foreground">
                    We&apos;ll send a WhatsApp message to the number above asking you to confirm. After you confirm, our AI
                    assistant uses that number to send your updates. You can stop any time from your account or from any
                    message.
                    {wa.trialOnly && " WhatsApp updates are in a trial: only the workshop's test phone receives them."}
                  </p>
                </div>
              )}

              {error?.where === "form" && <Problem message={error.message} alertRef={alertRef} />}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
                <Button type="submit" size="lg" className="h-11 w-full gap-2 sm:h-10 sm:w-auto">
                  {busy === "new_customer" ? (
                    <>
                      <Spinner />
                      Creating your account…
                    </>
                  ) : (
                    "Create account and continue"
                  )}
                </Button>
                <p aria-live="polite" className="text-sm text-muted-foreground">
                  {badCount > 0 ? `${badCount === 1 ? "One field needs" : `${badCount} fields need`} a fix.` : null}
                </p>
              </div>
            </div>
          </fieldset>
        </form>
      </section>
    </div>
  );
}
