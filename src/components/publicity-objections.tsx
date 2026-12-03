"use client";
import { useCallback,useEffect,useState } from "react";
import { Banner,Button,Empty,Space,Table,Tag,TextArea,Toast,Typography } from "@douyinfe/semi-ui";
import { readPartnerResponse } from "@/lib/partner-response.mjs";
import { formatPortalDate } from "@/lib/partner-display";
type Objection={event_id:number;publicity_id:number;reason:string;created_at:string;resolution:string;resolution_reason?:string};
type Result={items:Objection[];publicity_id:number;can_submit:boolean};
export default function PublicityObjections({roundID}:{roundID:string}){
 const [data,setData]=useState<Result>();const [error,setError]=useState("");const [loading,setLoading]=useState(true);const [busy,setBusy]=useState(false);const [editing,setEditing]=useState(false);const [reason,setReason]=useState("");
 const url="/api/partner/tender-rounds/"+roundID+"/publicity-objections";
 const reload=useCallback(async(signal?:AbortSignal)=>{setLoading(true);setError("");try{const v=await readPartnerResponse<Result>(await fetch(url,{cache:"no-store",signal}));if(!signal?.aborted)setData(v)}catch(e){if(!signal?.aborted)setError(e instanceof Error?e.message:"异议记录读取失败")}finally{if(!signal?.aborted)setLoading(false)}},[url]);
 useEffect(()=>{const c=new AbortController();void reload(c.signal);return()=>c.abort()},[reload]);
 const submit=async()=>{if(!data?.can_submit||busy||loading||!reason.trim())return;setBusy(true);try{
 const v=await readPartnerResponse<Result>(await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({publicity_id:data.publicity_id,reason:reason.trim()})}));setData(v);setEditing(false);setReason("");Toast.success("公示异议已提交");
 }catch(e){Toast.error(e instanceof Error?e.message:"提交失败");await reload()}finally{setBusy(false)}};
 if(!loading&&!error&&!data?.publicity_id&&!data?.items.length)return null;
 return <section style={{marginBottom:20}}>
  <Space><Typography.Title heading={5}>候选人公示异议</Typography.Title><Button loading={loading} disabled={busy} onClick={()=>void reload()}>刷新</Button></Space>
  {error&&<Banner type="warning" closeIcon={null} description={error}/>}
  {editing&&data?.can_submit?<Space vertical align="start" style={{width:"100%"}}>
    <Typography.Text>异议事项及理由</Typography.Text><TextArea value={reason} onChange={setReason} maxCount={2000} autosize={{minRows:4,maxRows:8}} style={{width:"100%"}}/>
    <Space><Button disabled={busy} onClick={()=>setEditing(false)}>取消</Button><Button theme="solid" loading={busy} disabled={loading||!reason.trim()} onClick={()=>void submit()}>正式提交异议</Button></Space>
  </Space>:data?.can_submit?<Button theme="solid" disabled={loading||busy} onClick={()=>{setReason("");setEditing(true)}}>提出公示异议</Button>:null}
  <Table<Objection> rowKey="event_id" size="small" loading={loading} dataSource={data?.items||[]} pagination={false} empty={<Empty title="暂无本企业异议记录"/>} columns={[
    {title:"提交时间",dataIndex:"created_at",render:(v:string)=>formatPortalDate(v)},{title:"异议事项",dataIndex:"reason"},{title:"处理状态",dataIndex:"resolution",render:(v:string)=><Tag>{({PENDING:"待处理",OBJECTION_ACCEPTED:"已接受",OBJECTION_REJECTED:"已驳回"} as Record<string,string>)[v]||v}</Tag>},{title:"处理理由",dataIndex:"resolution_reason",render:(v?:string)=>v||"—"}
  ]}/>
 </section>
}
