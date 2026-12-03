"use client";

import { AdmissionFilePreview } from "@/components/admission-file-preview";

import { WorkbenchDetails } from "@/components/workbench-details";

import {useEffect,useRef,useState} from "react";
import {Banner,Button,Empty,Form,Space,Table,Tag,Typography} from "@douyinfe/semi-ui";
import type {FileItem} from "@douyinfe/semi-ui/lib/es/upload";
import {useWorkbenchProfile,readPartnerResponse} from "@/components/workspace-layout";
import {cooperationTypeLabel} from "@/lib/partner-admission";
import {formatPortalDate,formatPortalDateOnly,registrationStatusText} from "@/lib/partner-display";
import {LinkButton} from "@/components/link-button";
import {PartnerBusinessProofs} from "@/components/partner-business-proofs";
import {uploadBusinessProofs,type CooperationApplication} from "@/lib/partner-business-records";

type ApplyFields={cooperation_type_code:string;business_scope:string;description?:string;qualification_ids?:number[];files?:FileItem[]};
type Qualification={qualification_id:number;qualification_name:string;certificate_no?:string;status:string;valid_to?:string;valid_from?:string};
const base="/api/partner/company/cooperation-applications";
const codes=["MATERIAL","EQUIPMENT","CONSTRUCTION","SERVICE"];
const statusColor=(s:string)=>s==="APPROVED"?"green":s==="REJECTED"?"red":"amber";

export type CooperationApplicationView="list"|"apply"|"detail";

export function PartnerCooperationApplications({enabled,onViewChange}:{enabled:string[];onViewChange:(view:CooperationApplicationView)=>void}){
  const {profile}=useWorkbenchProfile();
  const canWrite=["ADMIN","BID_MANAGER"].includes(profile?.role||"");
  const [items,setItems]=useState<CooperationApplication[]>([]);
  const [certificates,setCertificates]=useState<Qualification[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [editor,setEditor]=useState(false);
  const [selected,setSelected]=useState<CooperationApplication>();
  useEffect(()=>{onViewChange(editor?"apply":selected?"detail":"list");},[editor,selected,onViewChange]);
  const [saving,setSaving]=useState(false);
  const [detailLoading,setDetailLoading]=useState(false);
  const detailRequest=useRef<AbortController|null>(null);
  useEffect(()=>()=>detailRequest.current?.abort(),[]);
  const [refresh,setRefresh]=useState(0);
  const uploaded=useRef(new WeakMap<File,string>());
  useEffect(()=>{
    const c=new AbortController();
    setLoading(true);setError("");
    void Promise.all([
      fetch(base,{cache:"no-store",signal:c.signal}).then(r=>readPartnerResponse<{items:CooperationApplication[]}>(r)),
      fetch("/api/partner/qualifications",{cache:"no-store",signal:c.signal}).then(r=>readPartnerResponse<{items:Qualification[]}>(r)),
    ]).then(([a,q])=>{if(!c.signal.aborted){if(!Array.isArray(a.items)||!Array.isArray(q.items))throw new Error("合作业务数据格式无效");setItems(a.items);setCertificates(q.items);}})
      .catch(e=>{if(!c.signal.aborted)setError(e instanceof Error?e.message:"读取申请记录失败");})
      .finally(()=>{if(!c.signal.aborted)setLoading(false);});
    return()=>c.abort();
  },[refresh]);
  const available=codes.filter(code=>!enabled.includes(code)&&!items.some(r=>r.cooperation_type_code===code&&r.status==="PENDING_REVIEW"));
  const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Shanghai",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const valid=certificates.filter(q=>q.status==="APPROVED"&&q.valid_to&&q.valid_to>=today&&(!q.valid_from||q.valid_from<=today));
  async function submit(fields:ApplyFields){
    if(saving||!canWrite)return;
    if(!available.includes(fields.cooperation_type_code)||!fields.business_scope.trim()){setError("请选择可申请的合作类型及产品服务范围");return;}
    setSaving(true);setError("");setNotice("");
    try{
      const file_ids=await uploadBusinessProofs(fields.files,uploaded.current);
      const response=await fetch(base,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({cooperation_type_code:fields.cooperation_type_code,business_scope:fields.business_scope,description:fields.description||"",qualification_ids:fields.qualification_ids||[],file_ids})});
      const result=await readPartnerResponse<CooperationApplication>(response);
      setItems(prev=>[result,...prev.filter(r=>r.application_id!==result.application_id)]);setEditor(false);setSelected(result);setNotice("申请已提交，等待采购方审核");uploaded.current=new WeakMap();
    }catch(e){setError(e instanceof Error?e.message:"申请提交失败");}
    finally{setSaving(false);}
  }
  async function detail(item:CooperationApplication){
    detailRequest.current?.abort();
    const request=new AbortController();
    detailRequest.current=request;
    setDetailLoading(true);setError("");
    try{
      const result=await readPartnerResponse<CooperationApplication>(await fetch(base+"/"+encodeURIComponent(item.application_id),{cache:"no-store",signal:request.signal}));
      if(!request.signal.aborted)setSelected(result);
    }catch(e){if(!request.signal.aborted)setError(e instanceof Error?e.message:"获取详情失败");}
    finally{if(!request.signal.aborted)setDetailLoading(false);}
  }
  return <section className="workspace-panel">
    <div className="workspace-toolbar"><Typography.Title heading={5}>{editor?"申请新业务":selected?"合作业务申请详情":"新业务申请"}</Typography.Title><Space>
      {(editor||selected)&&<Button disabled={saving} onClick={()=>{detailRequest.current?.abort();setDetailLoading(false);setEditor(false);setSelected(undefined);setError("");}}>返回列表</Button>}
      {!editor&&!selected&&<><Button loading={loading} onClick={()=>setRefresh(n=>n+1)}>刷新记录</Button>{canWrite&&<Button theme="solid" disabled={loading||detailLoading||!available.length||!!error} onClick={()=>{uploaded.current=new WeakMap();setError("");setNotice("");setEditor(true);}}>申请新业务</Button>}</>}
    </Space></div>
    {error&&<Banner type="danger" description={error}/>}
    {notice&&<Banner type="success" description={notice}/>}
    {editor?<><Banner type="info" description="申请审核通过后更新合作类型；不会自动改变企业投标准入开关。"/>
      <Form<ApplyFields> initValues={{cooperation_type_code:available[0],business_scope:"",description:"",qualification_ids:[],files:[]}} disabled={saving} onSubmit={submit}>
        <Form.Select field="cooperation_type_code" label="申请合作类型" optionList={available.map(value=>({value,label:cooperationTypeLabel(value)}))} rules={[{required:true,message:"请选择合作类型"}]}/>
        <Form.TextArea field="business_scope" label="产品或服务范围" rows={3} maxLength={500} rules={[{required:true,whitespace:true,message:"请填写业务范围"}]}/>
        <Form.TextArea field="description" label="业务说明" rows={4} maxLength={500}/>
        <Form.Select field="qualification_ids" label="关联已审核有效资质" multiple filter placeholder="可选，仅展示当前有效的已审核资质" optionList={valid.map(q=>({value:q.qualification_id,label:q.qualification_name+(q.certificate_no?" · "+q.certificate_no:"")}))}/>
        <Form.Upload field="files" label="其他证明附件" action="" uploadTrigger="custom" limit={20} multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx"><Button type="primary" theme="light">选择证明文件</Button></Form.Upload>
        <div className="workspace-form-actions"><Button disabled={saving} onClick={()=>setEditor(false)}>取消</Button><Button theme="solid" htmlType="submit" loading={saving}>提交申请</Button></div>
      </Form></>:selected?<><WorkbenchDetails data={[
        {key:"合作类型",value:cooperationTypeLabel(selected.cooperation_type_code)},{key:"产品或服务范围",value:selected.business_scope},{key:"业务说明",value:selected.description||"—"},
        {key:"审核状态",value:<Tag color={statusColor(selected.status)}>{registrationStatusText(selected.status)}</Tag>},{key:"申请时间",value:formatPortalDate(selected.submitted_at)},{key:"审核时间",value:formatPortalDate(selected.reviewed_at)},{key:"审核意见",value:selected.review_remark||"—"},
      ]}/>
      <Typography.Title heading={6}>申请时资质快照</Typography.Title>
      <Table rowKey="qualification_id" dataSource={selected.qualifications||[]} pagination={false} empty="未关联已有资质" columns={[
        {title:"资质名称",dataIndex:"qualification_name"},{title:"证书编号",dataIndex:"certificate_no"},{title:"有效期截止",render:(_,q)=>formatPortalDateOnly(q.valid_to,"—")},
        {title:"附件",render:(_,q)=>q.document_id?<AdmissionFilePreview fileId={String(q.document_id)} streamUrl={`/api/partner/qualifications/${q.qualification_id}/documents/${q.document_id}/stream`+"?preview=1"} row download/>:"—"},
      ]}/>
      <Typography.Title heading={6}>其他证明材料</Typography.Title><PartnerBusinessProofs documents={selected.documents||[]} base={base+"/"+selected.application_id}/>
    </>:<Table rowKey="application_id" dataSource={items} loading={loading} pagination={{pageSize:10}} empty={<Empty title="暂无新业务申请"/>} columns={[
      {title:"合作类型",render:(_,r)=>cooperationTypeLabel(r.cooperation_type_code)},{title:"业务范围",dataIndex:"business_scope"},{title:"申请时间",render:(_,r)=>formatPortalDate(r.submitted_at)},
      {title:"审核状态",render:(_,r)=><Tag color={statusColor(r.status)}>{registrationStatusText(r.status)}</Tag>},{title:"审核意见",render:(_,r)=>r.review_remark||"—"},{title:"操作",render:(_,r)=><Button disabled={detailLoading} theme="borderless" onClick={()=>void detail(r)}>查看详情</Button>},
    ]}/>}
  </section>;
}
