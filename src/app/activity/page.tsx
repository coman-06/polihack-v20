import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActivityLog } from "@/components/activity-log";
import { currentUser, isStaff } from "@/lib/session";

export const metadata: Metadata = {
  title: "Activity · Workshop desk",
  description: "Everything the agent and the team did, including what the server refused",
};

// Staff only, like /workshop: the API behind the log answers only to staff.
export default async function ActivityPage() {
  if (!isStaff(await currentUser())) redirect("/sign-in?next=/activity");
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">Activity log</h1>
        <p className="max-w-2xl text-pretty text-muted-foreground">
          Every proposal, approval and change the agent and the team made, and every action the
          server refused. It records references like J-107, never personal data.
        </p>
      </header>
      <ActivityLog />
    </main>
  );
}
