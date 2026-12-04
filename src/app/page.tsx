import Link from "next/link";

// Placeholder: replaced by the landing-page issue.
export default function Home() {
  return (
    <main className="mx-auto flex max-w-2xl flex-1 flex-col gap-4 px-6 py-16">
      <h1 className="text-3xl font-semibold">Car trouble? Tell us what&apos;s wrong.</h1>
      <p className="text-muted-foreground">
        Describe the problem and book a slot online. Simple jobs get a price right away;
        anything else goes straight to a mechanic.
      </p>
      <div className="flex gap-3">
        <Link href="/request" className="underline">
          Request a repair
        </Link>
        <Link href="/workshop" className="text-muted-foreground underline">
          Workshop staff
        </Link>
      </div>
    </main>
  );
}
