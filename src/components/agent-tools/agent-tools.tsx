"use client";

import type { Role } from "@/lib/capabilities";
import { CustomerTools } from "./customer-tools";
import { StaffTools } from "./staff-tools";

/**
 * Every chat tool is registered here, once, inside <CopilotKit>: backend tool cards,
 * frontend tools, approval cards and prompt suggestions. Page views never register
 * tools. A tool registered by a page is removed when that page unmounts, and an
 * approval card must stay answerable while someone moves between the Assistant tab
 * and the board. The conversation is shared per agent, so every chat surface for the
 * same agent shows the same messages.
 */
export function AgentTools({ role }: { role: Role | null }) {
  if (role === "customer") return <CustomerTools />;
  if (role === "mechanic" || role === "lead") return <StaffTools role={role} />;
  return null;
}
