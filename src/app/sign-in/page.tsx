import type { Metadata } from "next";
import { APP_NAME } from "@/lib/brand";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: `Sign in · ${APP_NAME}` };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const next = (await searchParams).next;
  // Same-site paths only: "//host" and "/\host" would send the browser to another site.
  const target = typeof next === "string" && /^\/(?![/\\])/.test(next) ? next : "";
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-4 pt-10 pb-16 sm:px-6 sm:pt-14">
      <header className="flex max-w-2xl flex-col gap-3">
        <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
          Sign in to {APP_NAME}
        </h1>
        <p className="text-lg text-pretty text-muted-foreground">
          Book a repair and follow your car as a customer, or run the workshop&apos;s day as staff.
        </p>
      </header>
      <SignInForm next={target} />
    </main>
  );
}
