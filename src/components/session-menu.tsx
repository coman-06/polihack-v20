import Link from "next/link";
import { currentUser } from "@/lib/session";
import { SignOutButton } from "./sign-out-button";

const ROLE_LABEL = { customer: "Customer", mechanic: "Mechanic", lead: "Lead mechanic" } as const;

/** Who is signed in, with sign-out; or a sign-in link. Server component: drop it into the header. */
export async function SessionMenu() {
  const user = await currentUser();
  if (!user) {
    return (
      <Link href="/sign-in" className="text-sm font-medium underline-offset-4 hover:underline">
        Sign in
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="text-muted-foreground">
        {user.name} · {ROLE_LABEL[user.role]}
      </span>
      <SignOutButton />
    </div>
  );
}
