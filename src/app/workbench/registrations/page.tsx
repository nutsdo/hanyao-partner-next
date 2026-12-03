"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Banner } from "@douyinfe/semi-ui";
import { WorkspaceLayout, useWorkbenchProfile } from "@/components/workspace-layout";
import { WorkbenchList } from "@/components/workbench-list";
import { ProjectRegistration } from "@/components/project-registration";
import { LinkButton } from "@/components/link-button";
import { LoadingState } from "@/components/loading-state";
import { useProjectPortfolio } from "@/lib/workbench-projects";
import { useCurrentTime } from "@/lib/use-current-time";
function RegistrationsContent() {
 const id=useSearchParams().get("round_id")||"";
 const {approved,loading}=useWorkbenchProfile();
 const portfolio=useProjectPortfolio(approved);
 const now=useCurrentTime();
 const detail=/^[1-9][0-9]*$/.test(id);
 const record=portfolio.projects.find(p=>String(p.roundID)===id)?.registration;
 if(detail) return <WorkspaceLayout title={record?"我的报名 · 报名详情":"我的报名 · 提交报名"} subtitle="查看报名资料及资格审核状态。" actions={<LinkButton href="/workbench/registrations" theme="outline">返回列表</LinkButton>}><section className="workspace-panel"><ProjectRegistration key={id} roundID={id} onSubmitted={portfolio.refresh}/></section></WorkspaceLayout>;
 return <WorkspaceLayout title="我的报名" subtitle="查看报名申请、资格审核及进度。">
 {portfolio.warnings.map(w=><Banner key={w} type="warning" description={w} fullMode={false}/>)}
 <WorkbenchList mode="registration" projects={portfolio.projects.filter(p=>!!p.registration)} loading={portfolio.loading||loading} now={now}/>
 </WorkspaceLayout>;
}
export default function RegistrationsPage(){return <Suspense fallback={<LoadingState message="正在加载报名信息…" variant="page"/>}><RegistrationsContent/></Suspense>}
