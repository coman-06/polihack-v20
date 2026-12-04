import { redirect } from "next/navigation";
import { currentUser, isStaff } from "@/lib/session";
import { WorkshopView } from "./workshop-view";

export const metadata = { title: "Workshop" };

// Staff only: the board shows customers' names, so it's behind the staff sign-in.
export default async function WorkshopPage() {
  if (!isStaff(await currentUser())) redirect("/sign-in?next=/workshop");
  return <WorkshopView />;
}
