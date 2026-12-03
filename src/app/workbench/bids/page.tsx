"use client";

import { LoadingState } from "@/components/loading-state";

import { LinkButton } from "@/components/link-button";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Banner } from "@douyinfe/semi-ui";
import { WorkspaceLayout, useWorkbenchProfile } from "@/components/workspace-layout";
import { BidPanel } from "@/components/project-bids";
import { WorkbenchList } from "@/components/workbench-list";
import { useProjectPortfolio } from "@/lib/workbench-projects";
import { useCurrentTime } from "@/lib/use-current-time";

function BidList() {
  const { approved, loading:profileLoading }=useWorkbenchProfile();
  const portfolio=useProjectPortfolio(approved);
  const now=useCurrentTime();
  return <WorkspaceLayout title="我的投标" subtitle="查看待投标、已提交及已截止的项目。">
    {portfolio.warnings.map(w=><Banner key={w} type="warning" description={w} fullMode={false}/>)}
    <WorkbenchList mode="bid" projects={portfolio.projects.filter(p=>p.registration?.status==="APPROVED" || !!p.bid)} loading={portfolio.loading||profileLoading} now={now}/>
  </WorkspaceLayout>;
}
function BidContent() {
  const roundID=useSearchParams().get("round_id")||"";
  if(!/^[1-9][0-9]*$/.test(roundID)) return <BidList/>;
  return <WorkspaceLayout title="我的投标 · 投标文件" actions={<LinkButton href="/workbench/bids" theme="outline">返回列表</LinkButton>}><section className="workspace-panel"><BidPanel key={roundID} roundID={roundID}/></section></WorkspaceLayout>;
}
export default function BidsPage(){return <Suspense fallback={<div className="workspace-content"><LoadingState message="正在加载投标信息…" variant="page" /></div>}><BidContent/></Suspense>}
