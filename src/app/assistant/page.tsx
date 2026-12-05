import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { CustomerAssistant } from "./customer-assistant";
import { StaffAssistant } from "./staff-assistant";

export const metadata: Metadata = { title: "Assistant" };

// One Assistant tab for everyone: customers talk to the front desk, staff to the workshop agent.
export default async function AssistantPage() {
  const user = await currentUser();
  if (!user) redirect("/sign-in?next=/assistant");
  if (user.role === "customer") return <CustomerAssistant firstName={user.name} />;
  return <StaffAssistant firstName={user.name} role={user.role} />;
}
