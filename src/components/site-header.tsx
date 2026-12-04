import { SessionMenu } from "./session-menu";
import { SiteHeaderNav } from "./site-header-nav";

// Server component: SessionMenu reads the session cookie; the nav is the client part.
export function SiteHeader() {
  return <SiteHeaderNav session={<SessionMenu />} />;
}
