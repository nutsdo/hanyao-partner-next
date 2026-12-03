"use client";
import { useEffect,useState } from "react";
import { Banner } from "@douyinfe/semi-ui";
import { WorkspaceLayout, useWorkbenchProfile,readPartnerResponse } from "@/components/workspace-layout";
import { WorkbenchList } from "@/components/workbench-list";
import { useProjectPortfolio } from "@/lib/workbench-projects";
import type {PartnerAwardNotice} from "@/lib/iam-client";
import { useCurrentTime } from "@/lib/use-current-time";
export default function AwardNoticesPage(){
 const {approved,loading}=useWorkbenchProfile();
 const portfolio=useProjectPortfolio(approved);
 const [notices,setNotices]=useState<PartnerAwardNotice[]>([]);
 const [busy,setBusy]=useState(true);
 const [error,setError]=useState("");
 const now=useCurrentTime();
 useEffect(()=>{if(!approved)return;const controller=new AbortController();
 fetch("/api/partner/awards/notices",{cache:"no-store",signal:controller.signal}).then(r=>readPartnerResponse<{items:PartnerAwardNotice[]}>(r)).then(r=>{if(!controller.signal.aborted)setNotices(r.items||[]);}).catch(e=>{if(!controller.signal.aborted)setError(e.message||"通知书读取失败");}).finally(()=>{if(!controller.signal.aborted)setBusy(false);});return()=>controller.abort();},[approved]);
 const rows=notices.map(award=>{const project=portfolio.projects.find(p=>p.roundID===award.round_id);return {...project,roundID:award.round_id,award,needsReceipt:project?.award?.notice_id===award.notice_id?project.needsReceipt:undefined,awardReceiptState:project?.award?.notice_id===award.notice_id?project.awardReceiptState:undefined};});
 return <WorkspaceLayout title="中标管理" subtitle="查看中标结果、中标通知书及签收状态。">
 {[error,...portfolio.warnings].filter(Boolean).map(w=><Banner key={w} type="warning" fullMode={false} description={w}/>)}
 <WorkbenchList mode="award" projects={rows} loading={loading||(approved&&(busy||portfolio.loading))} now={now}/>
 </WorkspaceLayout>;
}
