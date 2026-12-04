import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { MyCarView } from "./my-car-view";

export const metadata = { title: "My car" };

export default async function MyCarPage() {
  const user = await currentUser();
  if (user?.role !== "customer") redirect("/sign-in?next=/my-car");
  return <MyCarView />;
}
