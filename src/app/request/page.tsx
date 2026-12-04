import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { RequestView } from "./request-view";

export const metadata = { title: "Request a repair" };

export default async function RequestPage() {
  const user = await currentUser();
  if (user?.role !== "customer") redirect("/sign-in?next=/request");
  return <RequestView firstName={user.name} />;
}
