import "server-only";
import { cookies } from "next/headers";
import type { Role } from "./capabilities";

// Demo users: the role switcher sets a cookie. The server reads the role from it
// and enforces capabilities.ts on every request.
// Customer sign-in comes with the customer pages; until then the switcher offers staff roles.
export const DEMO_USERS = {
  lead: { role: "lead" as const, name: "Ioana M. (lead mechanic)", mechanicId: "M2" },
  mechanic: { role: "mechanic" as const, name: "Andrei P. (mechanic)", mechanicId: "M1" },
};

export async function currentUser() {
  const role = (await cookies()).get("role")?.value as Role | undefined;
  return role === "mechanic" ? DEMO_USERS.mechanic : DEMO_USERS.lead;
}
