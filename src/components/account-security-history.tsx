"use client";
import { useEffect,useState } from "react";
import { Banner,Button,Empty,Pagination,Space,Table,Typography } from "@douyinfe/semi-ui";
import { WorkspaceLayout,readPartnerResponse } from "@/components/workspace-layout";
import { formatPortalDate,partnerRoleText } from "@/lib/partner-display";
import { securityActorText,securityEventText } from "@/lib/account-security";

type SecurityEvent={event_id:number;event_type:string;actor_type:string;previous_role?:string;current_role?:string;created_at:string};
type Result={items:SecurityEvent[];total:number;page:number;limit:number};
export function AccountSecurityHistory({onBack}:{onBack:()=>void}){
 const [data,setData]=useState<Result>();
 const [page,setPage]=useState(1);
 const [refresh,setRefresh]=useState(0);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const limit=20;
 useEffect(()=>{
  const request=new AbortController();
  setLoading(true);setError("");setData(undefined);
  fetch("/api/partner/me/security-events?"+new URLSearchParams({page:String(page),limit:String(limit)}),{cache:"no-store",signal:request.signal})
   .then(r=>readPartnerResponse<Result>(r)).then(r=>{if(!request.signal.aborted)setData(r);})
   .catch(e=>{if(!request.signal.aborted)setError(e instanceof Error?e.message:"读取安全记录失败");})
   .finally(()=>{if(!request.signal.aborted)setLoading(false);});
  return()=>request.abort();
 },[page,refresh]);
 return <WorkspaceLayout title="账号设置 · 安全记录" subtitle="查看本人账号已成功完成的安全事件。" actions={<Space><Button onClick={onBack}>返回账号设置</Button><Button loading={loading} onClick={()=>setRefresh(n=>n+1)}>刷新</Button></Space>}>
  {error&&<Banner type="danger" description={error}/>}
  <section className="workspace-panel">
   <Typography.Title heading={5}>安全历史</Typography.Title>
   <Typography.Paragraph type="secondary">仅展示功能上线后实际记录的成功事件，不补造过去的登录记录，也不展示密码、验证码或会话凭据。</Typography.Paragraph>
   <Table<SecurityEvent> rowKey="event_id" loading={loading} dataSource={data?.items||[]} pagination={false} empty={<Empty title={error?"安全记录暂不可用":"暂无安全记录"}/>} columns={[
    {title:"发生时间",render:(_,r)=>formatPortalDate(r.created_at)},
    {title:"安全事件",render:(_,r)=>securityEventText(r.event_type)},
    {title:"操作方",render:(_,r)=>securityActorText(r.actor_type)},
    {title:"变更说明",render:(_,r)=>r.event_type==="ROLE_CHANGED"&&r.previous_role&&r.current_role?`${partnerRoleText(r.previous_role)} → ${partnerRoleText(r.current_role)}`:"—"}
   ]}/>
   {data&&<div style={{display:"flex",justifyContent:"flex-end",marginTop:16}}><Pagination currentPage={page} pageSize={limit} total={data.total} onPageChange={setPage}/></div>}
  </section>
 </WorkspaceLayout>;
}
