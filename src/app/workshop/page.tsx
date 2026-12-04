import { redirect } from "next/navigation";
import { currentUser, isStaff } from "@/lib/session";
import { WorkshopView } from "./workshop-view";

export const metadata = { title: "Workshop" };

// Staff only: the board shows customers' names, so it's behind the staff sign-in.
export default async function WorkshopPage() {
  const user = await currentUser();
  if (!isStaff(user)) redirect("/sign-in?next=/workshop");
  return <WorkshopView user={{ role: user.role, name: user.name, mechanicId: user.mechanicId }} />;
}
