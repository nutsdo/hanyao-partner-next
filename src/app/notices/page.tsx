import { PortalFooter } from "@/components/portal-footer";
import { PortalListBanner } from "@/components/portal-list-banner";
import { NoticeFeed } from "@/components/notice-feed";

export default function NoticesPage() {
  return <div className="site-shell public-portal">
    <PortalListBanner kind="notices" />
    <main className="public-wrap public-list-body"><NoticeFeed /></main>
    <PortalFooter />
  </div>;
}
