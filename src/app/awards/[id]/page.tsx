import { PortalFooter } from "@/components/portal-footer";
import { PortalAwards } from "@/components/portal-awards";

export default async function AwardDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <div className="site-shell public-portal"><main className="public-wrap public-detail"><PortalAwards id={id}/></main><PortalFooter/></div>;
}
