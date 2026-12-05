import { currentUser } from "@/lib/session";
import { SessionMenu } from "./session-menu";
import { SiteHeaderNav } from "./site-header-nav";

// Server component: reads the session cookie to pick the role's tabs; the nav is the client part.
export async function SiteHeader() {
  const user = await currentUser();
  return <SiteHeaderNav role={user?.role ?? "guest"} session={<SessionMenu />} />;
}
