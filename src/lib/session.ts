import "server-only";
import { cookies } from "next/headers";
import type { Role } from "./capabilities";

// Demo users: the role switcher sets a cookie. The server reads the role from it
// and enforces capabilities.ts on every request.
export const DEMO_USERS = {
  advisor: { role: "advisor" as const, name: "Service advisor", mechanicId: undefined },
  mechanic: { role: "mechanic" as const, name: "Andrei P. (mechanic)", mechanicId: "M1" },
};

export async function currentUser() {
  const role = (await cookies()).get("role")?.value as Role | undefined;
  return role === "mechanic" ? DEMO_USERS.mechanic : DEMO_USERS.advisor;
}
