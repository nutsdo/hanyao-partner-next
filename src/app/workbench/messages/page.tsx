"use client";

import { useEffect,useState } from "react";
import { Banner,Button,Empty,Select,Space,Table,Tag,Typography } from "@douyinfe/semi-ui";
import { WorkspaceLayout,readPartnerResponse,useWorkbenchProfile } from "@/components/workspace-layout";
import { LinkButton } from "@/components/link-button";
import { formatPortalDate,noticeTypeText } from "@/lib/partner-display";
import type { PartnerInboxItem,PartnerInboxResponse } from "@/lib/iam-client";

export default function InboxPage(){
 const {approved,loading:profileLoading}=useWorkbenchProfile();
 const [page,setPage]=useState(1);
 const [kind,setKind]=useState("");
 const [read,setRead]=useState("");
 const [data,setData]=useState<PartnerInboxResponse>({items:[],total:0,unread:0});
 const [loading,setLoading]=useState(true),[error,setError]=useState(""),[revision,setRevision]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();
  setData({items:[],total:0,unread:0});setError("");
  if(profileLoading||!approved){setLoading(false);return;}
  setLoading(true);
  const params=new URLSearchParams({page:String(page),limit:"20",notice_type:kind,read_status:read});
  void (async()=>{
   try{const result=await readPartnerResponse<PartnerInboxResponse>(await fetch("/api/partner/inbox?"+params,{cache:"no-store",signal:controller.signal}));
    if(!controller.signal.aborted){const last=Math.max(1,Math.ceil(result.total/20));if(page>last){setPage(last);return;}setData(result);}}
   catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:"消息加载失败");}
   finally{if(!controller.signal.aborted)setLoading(false);}
  })();
  return()=>controller.abort();
 },[approved,profileLoading,page,kind,read,revision]);
 if(profileLoading)return <WorkspaceLayout title="消息中心"><section className="workspace-panel">正在读取账号权限…</section></WorkspaceLayout>;
 if(!approved)return <WorkspaceLayout title="消息中心"><Banner type="warning" description="企业入驻通过后方可查看本企业消息。"/></WorkspaceLayout>;
 return <WorkspaceLayout title="消息中心" subtitle="查看已送达本企业的澄清、补遗、更正和延期公告。" actions={<Button disabled={loading} onClick={()=>setRevision(v=>v+1)}>刷新</Button>}>
 <section className="workspace-panel">
  <div className="workspace-toolbar"><Typography.Title heading={5}>招标变更消息</Typography.Title>{!loading&&!error&&<Tag color={data.unread?"red":"grey"}>本账号未读 {data.unread} 条</Tag>}</div>
  <div className="workspace-filters"><Select aria-label="消息类型" value={kind} onChange={v=>{setKind(String(v));setPage(1);}} optionList={[{value:"",label:"全部类型"},...["CLARIFICATION","ADDENDUM","CORRECTION","EXTENSION"].map(value=>({value,label:noticeTypeText(value)}))]}/><Select aria-label="阅读状态" value={read} onChange={v=>{setRead(String(v));setPage(1);}} optionList={[{value:"",label:"全部阅读状态"},{value:"UNREAD",label:"未读"},{value:"READ",label:"已读"}]}/></div>
  {error?<Banner type="danger" fullMode={false} description={<Space>{error}<Button onClick={()=>setRevision(v=>v+1)}>重试</Button></Space>}/>:<Table<PartnerInboxItem> rowKey="delivery_id" loading={loading} dataSource={data.items} pagination={{currentPage:page,pageSize:20,total:data.total,onPageChange:setPage}} empty={<Empty title={kind||read?"暂无符合条件的消息":"暂无消息"}/>} columns={[
   {title:"公告标题",render:(_,r)=><Space vertical align="start"><Typography.Text strong>{r.title}</Typography.Text><Typography.Text type="secondary">{r.tender_name} · {r.lot_name}</Typography.Text></Space>},
   {title:"类型",render:(_,r)=><Tag>{noticeTypeText(r.notice_type)} · V{r.version_no}</Tag>},
   {title:"通知时间",render:(_,r)=>formatPortalDate(r.available_at)},
   {title:"阅读状态",render:(_,r)=><Tag color={r.read_at?"green":"orange"}>{r.read_at?"已读":"未读"}</Tag>},
   {title:"企业知悉",render:(_,r)=><Tag color={r.acknowledged_at?"green":"grey"}>{r.acknowledged_at?"已知悉":"待知悉"}</Tag>},
   {title:"操作",render:(_,r)=><LinkButton theme="borderless" href={`/workbench/projects/${r.round_id}?tab=communication&notice_id=${r.notice_id}`}>查看公告</LinkButton>}
  ]}/>}
  <Typography.Text type="secondary">阅读状态按当前账号记录；企业知悉须由有权人员主动确认。公开招标公告请前往招标公告页面。</Typography.Text>
 </section>
 </WorkspaceLayout>;
}
