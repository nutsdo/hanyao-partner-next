import { PortalFooter } from "@/components/portal-footer";
import { PortalListBanner } from "@/components/portal-list-banner";
import { PortalAwards } from "@/components/portal-awards";

export default function AwardsPage() {
  return <div className="site-shell public-portal"><PortalListBanner kind="awards"/><main className="public-wrap public-list-body"><PortalAwards/></main><PortalFooter/></div>;
}
