"use client";

import { WorkbenchDetails } from "@/components/workbench-details";
import {useEffect,useState} from "react";
import {useParams} from "next/navigation";
import {Banner,Button,Space,Tag,Typography} from "@douyinfe/semi-ui";
import {WorkspaceLayout,readPartnerResponse,useWorkbenchProfile} from "@/components/workspace-layout";
import {LinkButton} from "@/components/link-button";
import {contractStatusText,pricingModes,contractAmountText,type PartnerContract} from "@/lib/partner-contracts";
import {formatPortalDate,formatPortalDateOnly} from "@/lib/partner-display";
function ContractContent({id}:{id:string}){
 const {approved,loading:profileLoading}=useWorkbenchProfile();
 const valid=/^[1-9][0-9]*$/.test(id);
 const [record,setRecord]=useState<PartnerContract>();
 const [error,setError]=useState("");
 const [loading,setLoading]=useState(true);
 const [refresh,setRefresh]=useState(0);
 useEffect(()=>{
  if(!valid||!approved||profileLoading){setLoading(false);setRecord(undefined);return;}
  const c=new AbortController();setRecord(undefined);setLoading(true);setError("");
  fetch(`/api/partner/company/contracts/${id}`,{cache:"no-store",signal:c.signal}).then(r=>readPartnerResponse<PartnerContract>(r)).then(r=>{if(String(r.link_id)!==id)throw new Error("合同关联编号不一致");if(!c.signal.aborted)setRecord(r);}).catch(e=>{if(!c.signal.aborted)setError(e instanceof Error?e.message:"合同详情读取失败");}).finally(()=>{if(!c.signal.aborted)setLoading(false);});
  return()=>c.abort();
 },[id,valid,approved,profileLoading,refresh]);
 const r=record;
 return <WorkspaceLayout title="合同详情" subtitle={r?r.contract_name:"仅展示本企业当前生效合同版本摘要。"} actions={<Space><LinkButton href="/workbench/contracts">返回列表</LinkButton><Button loading={loading} onClick={()=>setRefresh(n=>n+1)}>刷新</Button></Space>}>
  {profileLoading||loading?<section className="workspace-panel">正在读取合同详情…</section>:!valid?<Banner type="danger" description="合同关联编号无效。"/>:!approved?<Banner type="warning" description="当前企业不可查看合同。"/>:error?<Banner type="danger" description={error}/>:r?<><section className="workspace-panel"><Typography.Title heading={5}>合同信息 · V{r.version_no}</Typography.Title>
   <WorkbenchDetails data={[
    {key:"合同编号",value:r.contract_no},{key:"合同名称",value:r.contract_name},{key:"合同状态",value:<Tag>{contractStatusText(r.contract_status)}</Tag>},
    {key:"计价方式",value:pricingModes[r.pricing_mode]||"待确认"},{key:"合同金额",value:contractAmountText(r)},
    {key:"签订日期",value:formatPortalDateOnly(r.signed_date)},{key:"生效日期",value:formatPortalDateOnly(r.effective_date)},
    {key:"关联招标",value:r.tender_name},{key:"标段及轮次",value:`${r.lot_name} · 第 ${r.round_no} 轮`},
    {key:"关联时间",value:formatPortalDate(r.linked_at)}
   ]}/><LinkButton href={`/workbench/projects/${r.round_id}?tab=award`} theme="borderless">查看关联招标及中标通知</LinkButton></section>
   <section className="workspace-panel"><Typography.Title heading={5}>履约概况</Typography.Title><WorkbenchDetails data={[
    {key:"实际合同状态",value:contractStatusText(r.contract_status)},{key:"履约开始日期",value:formatPortalDateOnly(r.start_date)},{key:"履约结束日期",value:formatPortalDateOnly(r.end_date)},
    {key:"完成时间",value:formatPortalDate(r.completed_at)},{key:"终止时间",value:formatPortalDate(r.terminated_at)}
   ]}/><Banner type="info" description="当前状态来自合同主表，不推算履约百分比。合同文件开放、签署、验收节点及履约填报规则待确认，暂不提供对应操作。"/></section></>:<Banner type="info" description="暂无可访问合同。"/>}
 </WorkspaceLayout>;
}
export default function ContractDetailPage(){const {id}=useParams<{id:string}>();return <ContractContent key={id} id={id}/>;}
