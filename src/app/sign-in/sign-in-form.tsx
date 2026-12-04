"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type As = "demo_customer" | "lead" | "mechanic";

export function SignInForm({ next }: { next: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function signIn(body: Record<string, unknown>, fallback: string) {
    setBusy(String(body.as));
    setError(null);
    const res = await fetch("/api/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      setError((await res.json().catch(() => ({}))).error ?? "Sign-in failed, try again.");
      setBusy(null);
      return;
    }
    router.push(next || fallback);
    router.refresh();
  }

  const quick = (as: As, title: string, description: string, fallback: string) => (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button onClick={() => signIn({ as }, fallback)} disabled={busy !== null}>
          {busy === as ? "Signing in…" : `Continue`}
        </Button>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="grid gap-4 sm:grid-cols-3">
        {quick("demo_customer", "Demo customer", "Dorin, who owns a Ford Focus. Describe a problem and book.", "/request")}
        {quick("mechanic", "Mechanic", "Andrei P.: sees his own jobs and reports disruptions.", "/workshop")}
        {quick("lead", "Lead mechanic", "Ioana M.: sees the whole day and approves re-plans.", "/workshop")}
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">New customer</CardTitle>
          <CardDescription>
            Your details stay with the workshop. The AI assistant never sees your name, phone, email or plate.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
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
                "/request",
              );
            }}
          >
            <Input name="name" placeholder="Full name" required autoComplete="name" />
            <Input name="phone" placeholder="Phone (+40 7xx xxx xxx)" required autoComplete="tel" />
            <Input name="email" type="email" placeholder="Email" required autoComplete="email" className="sm:col-span-2" />
            <Input name="make" placeholder="Car make (e.g. Dacia)" required />
            <Input name="model" placeholder="Model (e.g. Logan)" required />
            <Input name="year" type="number" min={1980} max={2027} placeholder="Year" required />
            <Input name="plate" placeholder="Plate (e.g. CJ 12 ABC)" required />
            <div className="sm:col-span-2">
              <Button type="submit" disabled={busy !== null}>
                {busy === "new_customer" ? "Creating your account…" : "Create account and continue"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
