"use client";

import { WorkbenchDetails } from "@/components/workbench-details";
import { useEffect, useState } from "react";
import { Banner, Button, Tag, Typography, Upload, Table, Space } from "@douyinfe/semi-ui";
import { LoadingState } from "@/components/loading-state";
import { AdmissionFilePreview } from "@/components/admission-file-preview";
import { PartnerFinanceFields } from "@/components/partner-finance-fields";
import { financeDefaults, financeLabels, maskAccount, validateFinance, type FinanceFields, type FinanceResponse, type FinanceChange } from "@/lib/partner-finance";
import { readPartnerResponse } from "@/lib/partner-response.mjs";
import { uploadCertificate } from "@/lib/partner-upload";

export function PartnerFinancePanel({name,credit,address,phone}:{name:string;credit:string;address:string;phone:string}){
 const [data,setData]=useState<FinanceResponse|null>(null);
 const [history,setHistory]=useState<FinanceChange[]>([]);
 const [draft,setDraft]=useState<FinanceFields|null>(null);
 const [local,setLocal]=useState<File>();
 const [showAccount,setShowAccount]=useState(false);
 const [loading,setLoading]=useState(true);
 const [saving,setSaving]=useState(false);
 const [uploading,setUploading]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [retry,setRetry]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();
  async function load(){
   setLoading(true);setError("");
   try{
    const [d,h]=await Promise.all([fetch("/api/partner/company/finance",{cache:"no-store",signal:controller.signal}).then(readPartnerResponse<FinanceResponse>),fetch("/api/partner/company/finance/history",{cache:"no-store",signal:controller.signal}).then(readPartnerResponse<{items:FinanceChange[]}>)]);
    if(!controller.signal.aborted){setData(d);setHistory(h.items||[]);}
   }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:"财务资料读取失败");}
   finally{if(!controller.signal.aborted)setLoading(false);}
  }
  void load();return()=>controller.abort();
 },[retry]);
 async function upload(file:File){
  if(!draft||uploading||saving)return;
  setUploading(true);setError("");
  try{if(!/\.(pdf|jpe?g|png|webp)$/i.test(file.name))throw new Error("请上传 PDF、JPG、PNG 或 WEBP 文件");
   const id=await uploadCertificate(file);if(!Number.isSafeInteger(id)||id<=0)throw new Error("附件编号无效");
   setLocal(file);setDraft(old=>old?{...old,bank_proof_file_id:String(id)}:old);
  }catch(e){setError(e instanceof Error?e.message:"附件上传失败");}finally{setUploading(false);}
 }
 async function save(){
  if(!data||!draft||saving||uploading)return;
  const msg=validateFinance(draft);if(msg){setError(msg);return;}
  setSaving(true);setError("");setNotice("");
  try{
   const updated=await readPartnerResponse<FinanceResponse>(await fetch("/api/partner/company/finance",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({expected_version:data.row_version,finance:draft})}));
   setData(updated);setDraft(null);setLocal(undefined);setShowAccount(false);setNotice("财务结算资料已保存并生效");
   setRetry(n=>n+1);
  }catch(e){setError(e instanceof Error?e.message:"保存失败");}finally{setSaving(false);}
 }
 if(loading)return <LoadingState message="正在读取财务结算资料…" variant="page"/>;
 if(!data)return <><Banner type="danger" description={error||"财务资料读取失败"}/><Button onClick={()=>setRetry(n=>n+1)}>重新加载</Button></>;
 const f=data.finance;
 const rows=(finance:FinanceFields)=>financeLabels.map(([key,label])=>({key:label,value:key==="bank_account"&&!showAccount?maskAccount(finance[key]):finance[key]||"—"}));
 return <div className="admission-summary">
  <div className="workspace-toolbar"><Space><Typography.Title heading={5}>财务结算信息</Typography.Title><Tag color={f?"green":"orange"}>{f?"已完善":"未完善"}</Tag></Space>{!draft&&<Button theme="solid" onClick={()=>{setDraft(financeDefaults(name,credit,address,phone,f));setError("");setNotice("");setShowAccount(false);}}>{f?"编辑":"完善资料"}</Button>}</div>
  <Typography.Paragraph type="secondary">一个对公银行账户。修改无需审核，保存后立即生效。</Typography.Paragraph>
  {error&&<Banner type="danger" description={error}/>}
  {notice&&<Banner type="success" description={notice}/>}
  {draft?<><PartnerFinanceFields value={draft} onChange={setDraft} disabled={saving||uploading} attachment={<Space align="start"><AdmissionFilePreview fileId={draft.bank_proof_file_id} localFile={local} finance={draft.bank_proof_file_id===f?.bank_proof_file_id} download/><Upload action="" uploadTrigger="custom" accept=".pdf,.jpg,.jpeg,.png,.webp" showUploadList={false} fileList={[]} disabled={saving||uploading} onChange={({currentFile})=>{if(currentFile?.fileInstance)void upload(currentFile.fileInstance);}}><Button loading={uploading} disabled={saving||uploading}>{draft.bank_proof_file_id?"重新上传":"上传开户证明"}</Button></Upload></Space>}/><div className="workspace-form-actions"><Button disabled={saving||uploading} onClick={()=>{setDraft(null);setLocal(undefined);setError("");}}>取消</Button><Button theme="solid" loading={saving} disabled={uploading} onClick={()=>void save()}>保存</Button></div></>:f?<><Typography.Title heading={5}>税务及开票信息</Typography.Title><WorkbenchDetails data={rows(f).slice(0,6)}/><div className="workspace-toolbar"><Typography.Title heading={5}>对公银行账户</Typography.Title><Button size="small" theme="borderless" onClick={()=>setShowAccount(v=>!v)}>{showAccount?"隐藏账号":"查看完整账号"}</Button></div><WorkbenchDetails data={rows(f).slice(6)}/><Typography.Title heading={5}>开户证明</Typography.Title><AdmissionFilePreview fileId={f.bank_proof_file_id} finance download row/><Typography.Text type="secondary">更新时间：{data.updated_at||"—"}</Typography.Text></>:<Typography.Paragraph>请完善税务、开票及对公账户信息。</Typography.Paragraph>}
  {!draft&&<><Typography.Title heading={5}>修改记录</Typography.Title><Table rowKey="row_version" pagination={{pageSize:10}} dataSource={history} columns={[{title:"版本",dataIndex:"row_version"},{title:"修改人账号",dataIndex:"account_id"},{title:"修改时间",dataIndex:"changed_at"},{title:"变更内容",render:(_,r:FinanceChange)=>{const changes=financeLabels.filter(([k])=>r.before?.[k]!==r.after?.[k]);return <div>{!r.before?"首次登记":changes.map(([k,label])=><div key={k}>{label}：{r.before?.[k]||"—"} → {r.after?.[k]||"—"}</div>)}{r.before&&r.before.bank_proof_file_id!==r.after.bank_proof_file_id&&<div>开户证明已更新</div>}</div>;}}]}/></>}
 </div>;
}
