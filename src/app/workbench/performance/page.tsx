"use client";

import { WorkbenchDetails } from "@/components/workbench-details";

import {useEffect,useRef,useState} from "react";
import {Banner,Button,Empty,Form,Input,Modal,Select,Space,Table,Tag,Typography} from "@douyinfe/semi-ui";
import type {FileItem} from "@douyinfe/semi-ui/lib/es/upload";
import {WorkspaceLayout,useWorkbenchProfile,readPartnerResponse} from "@/components/workspace-layout";
import {PartnerBusinessProofs} from "@/components/partner-business-proofs";
import {filterPerformances,parsePerformanceAmount,performanceTypes,performanceStatuses,uploadBusinessProofs,type Performance,type PerformanceFields} from "@/lib/partner-business-records";
import {formatPortalDateOnly} from "@/lib/partner-display";

const base="/api/partner/company/performances";
type FormFields=Omit<PerformanceFields,"contract_amount_cent">&{contract_amount?:string;files?:FileItem[];remove_document_ids?:string[]};
const defaults:FormFields={project_name:"",project_type:"MATERIAL_EQUIPMENT",customer_name:"",project_location:"",contract_amount:"",performance_status:"IN_PROGRESS",description:"",files:[],remove_document_ids:[]};
function amountText(value:number){const digits=String(value).padStart(3,"0");return digits.slice(0,-2)+"."+digits.slice(-2);}
function money(value?:number|null){if(value==null)return "—";const [whole,decimal]=amountText(value).split(".");return whole.replace(/\B(?=(\d{3})+(?!\d))/g,",")+"."+decimal+" 元";}
const typesOptions=Object.entries(performanceTypes).map(([value,label])=>({value,label}));
const statusOptions=Object.entries(performanceStatuses).map(([value,label])=>({value,label}));

export default function PerformancePage(){
  const {profile}=useWorkbenchProfile();
  const canWrite=["ADMIN","BID_MANAGER"].includes(profile?.role||"");
  const [items,setItems]=useState<Performance[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [refresh,setRefresh]=useState(0);
  const [type,setType]=useState("");
  const [status,setStatus]=useState("");
  const [keyword,setKeyword]=useState("");
  const [filters,setFilters]=useState({type:"",status:"",keyword:""});
  const [detailLoading,setDetailLoading]=useState(false);
  const detailRequest=useRef<AbortController|null>(null);
  useEffect(()=>()=>detailRequest.current?.abort(),[]);
  const [selected,setSelected]=useState<Performance>();
  const [editing,setEditing]=useState<Performance|null|undefined>(undefined);
  const [removing,setRemoving]=useState<Performance>();
  const [saving,setSaving]=useState(false);
  const uploaded=useRef(new WeakMap<File,string>());
  useEffect(()=>{
    const c=new AbortController();
    setLoading(true);setError("");
    void fetch(base,{cache:"no-store",signal:c.signal}).then(r=>readPartnerResponse<{items:Performance[]}>(r))
      .then(r=>{if(!Array.isArray(r.items))throw new Error("历史业绩数据格式无效");if(!c.signal.aborted)setItems(r.items);})
      .catch(e=>{if(!c.signal.aborted)setError(e instanceof Error?e.message:"读取历史业绩失败");})
      .finally(()=>{if(!c.signal.aborted)setLoading(false);});
    return()=>c.abort();
  },[refresh]);
  async function open(row:Performance,edit:boolean){
    detailRequest.current?.abort();
    const request=new AbortController();
    detailRequest.current=request;
    setDetailLoading(true);setError("");
    try{
      const result=await readPartnerResponse<Performance>(await fetch(base+"/"+encodeURIComponent(row.performance_id),{cache:"no-store",signal:request.signal}));
      if(request.signal.aborted)return;
      if(edit){uploaded.current=new WeakMap();setEditing(result);setSelected(undefined);}else setSelected(result);
    }catch(e){if(!request.signal.aborted)setError(e instanceof Error?e.message:"获取业绩详情失败");}
    finally{if(!request.signal.aborted)setDetailLoading(false);}

  }
  async function submit(form:FormFields){
    if(!canWrite||saving||editing===undefined)return;
    setSaving(true);setError("");setNotice("");
    try{
      const {files,contract_amount,remove_document_ids,...fields}=form;
      const contract_amount_cent=parsePerformanceAmount(contract_amount);
      const file_ids=await uploadBusinessProofs(files,uploaded.current);
      const payload={...fields,project_name:fields.project_name.trim(),customer_name:fields.customer_name.trim(),contract_amount_cent,file_ids,...(editing?{expected_version:editing.row_version,remove_document_ids:remove_document_ids||[]}: {})};
      const result=await readPartnerResponse<Performance>(await fetch(editing?base+"/"+encodeURIComponent(editing.performance_id):base,{method:editing?"PUT":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)}));
      setItems(prev=>[result,...prev.filter(r=>r.performance_id!==result.performance_id)]);setEditing(undefined);setSelected(result);setNotice("历史业绩已保存");uploaded.current=new WeakMap();
    }catch(e){setError(e instanceof Error?e.message:"保存业绩失败");}
    finally{setSaving(false);}
  }
  async function remove(){
    if(!canWrite||saving||!removing)return;
    setSaving(true);setError("");
    try{
      await readPartnerResponse(await fetch(base+"/"+encodeURIComponent(removing.performance_id)+"/remove",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({expected_version:removing.row_version})}));
      setItems(prev=>prev.filter(r=>r.performance_id!==removing.performance_id));setRemoving(undefined);setSelected(undefined);setNotice("历史业绩已移除");
    }catch(e){setError(e instanceof Error?e.message:"移除业绩失败");}
    finally{setSaving(false);}
  }
  const visible=filterPerformances(items,filters);
  const applyFilters=()=>setFilters({type,status,keyword:keyword.trim()});
  const initial:FormFields=editing?{project_name:editing.project_name,project_type:editing.project_type,customer_name:editing.customer_name,project_location:editing.project_location||"",contract_amount:editing.contract_amount_cent==null?"":amountText(editing.contract_amount_cent),signed_at:editing.signed_at,completion_date:editing.completion_date,performance_status:editing.performance_status,description:editing.description||"",files:[],remove_document_ids:[]}:defaults;
  return <WorkspaceLayout title={editing!==undefined?editing?"历史业绩 · 编辑":"历史业绩 · 新增":selected?"历史业绩 · 详情":"历史业绩"} subtitle="维护本企业自行申报的项目业绩，不代表采购方核验通过。"
    actions={<Space>{(editing!==undefined||selected)?<Button disabled={saving} onClick={()=>{detailRequest.current?.abort();setDetailLoading(false);setEditing(undefined);setSelected(undefined);setError("");}}>返回列表</Button>:<><Button loading={loading} onClick={()=>setRefresh(n=>n+1)}>刷新</Button>{canWrite&&<Button theme="solid" disabled={loading||detailLoading||!!error} onClick={()=>{uploaded.current=new WeakMap();setEditing(null);setError("");setNotice("");}}>新增业绩</Button>}</>}</Space>}>
    {error&&<Banner type="danger" description={error}/>}
    {notice&&<Banner type="success" description={notice}/>}
    {editing!==undefined?<section className="workspace-panel">
      <Typography.Title heading={5}>项目基本信息</Typography.Title>
      <Form<FormFields> key={editing?.performance_id||"new"} initValues={initial} disabled={saving} onSubmit={submit}>
        <div className="workspace-form-grid">
          <Form.Input field="project_name" label="项目名称" maxLength={300} rules={[{required:true,whitespace:true,message:"请输入项目名称"}]}/>
          <Form.Select field="project_type" label="项目类型" optionList={typesOptions} rules={[{required:true,message:"请选择项目类型"}]}/>
          <Form.Input field="customer_name" label="客户名称" maxLength={300} rules={[{required:true,whitespace:true,message:"请输入客户名称"}]}/>
          <Form.Input field="project_location" label="项目所在地" maxLength={300}/>
          <Form.Input field="contract_amount" label="合同金额（元）" maxLength={17} placeholder="可留空，最多两位小数"/>
          <Form.Select field="performance_status" label="履约状态" optionList={statusOptions} rules={[{required:true,message:"请选择履约状态"}]}/>
          <Form.DatePicker field="signed_at" label="合同签订日期" format="yyyy-MM-dd" onChangeWithDateFirst={false} showClear style={{width:"100%"}}/>
          <Form.DatePicker field="completion_date" label="完工/预计完工日期" format="yyyy-MM-dd" onChangeWithDateFirst={false} showClear style={{width:"100%"}}/>
        </div>
        <Form.TextArea field="description" label="项目及履约说明" rows={4} maxLength={500}/>
        {editing&&editing.documents.length>0&&<Form.Select field="remove_document_ids" label="选择需移除的原证明附件" multiple optionList={editing.documents.map(doc=>({value:doc.document_id,label:doc.original_name}))}/>}
        <Form.Upload field="files" label="新增证明附件" action="" uploadTrigger="custom" limit={20} multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx"><Button type="primary" theme="light">选择证明文件</Button></Form.Upload>
        <div className="workspace-form-actions"><Button disabled={saving} onClick={()=>setEditing(undefined)}>取消</Button><Button theme="solid" htmlType="submit" loading={saving}>保存业绩</Button></div>
      </Form>
    </section>:selected?<><section className="workspace-panel"><div className="workspace-toolbar"><Typography.Title heading={5}>项目基本信息</Typography.Title>{canWrite&&<Button loading={detailLoading} onClick={()=>void open(selected,true)}>编辑业绩</Button>}</div>
      <WorkbenchDetails data={[
        {key:"项目名称",value:selected.project_name},{key:"项目类型",value:performanceTypes[selected.project_type]||selected.project_type},{key:"客户名称",value:selected.customer_name},{key:"项目所在地",value:selected.project_location||"—"},{key:"合同金额",value:money(selected.contract_amount_cent)},{key:"合同签订日期",value:formatPortalDateOnly(selected.signed_at,"—")},{key:selected.performance_status==="COMPLETED"?"完工日期":"预计完工日期",value:formatPortalDateOnly(selected.completion_date,"—")},{key:"履约状态",value:performanceStatuses[selected.performance_status]||selected.performance_status},{key:"项目及履约说明",value:selected.description||"—"},
      ]}/></section><section className="workspace-panel"><Typography.Title heading={5}>证明附件</Typography.Title><PartnerBusinessProofs documents={selected.documents||[]} base={base+"/"+selected.performance_id}/></section></>:<>
      <div className="design-metrics performance-metrics" aria-label="业绩统计">{[["业绩总数",items.length],["已完成",items.filter(r=>r.performance_status==="COMPLETED").length],["进行中",items.filter(r=>r.performance_status==="IN_PROGRESS").length]].map(([name,count])=><section key={name} className="workspace-panel"><Typography.Text type="secondary">{name}</Typography.Text><strong>{loading||error?"—":count}</strong></section>)}</div>
      <section className="workspace-panel"><Typography.Title heading={5}>历史业绩</Typography.Title><Space wrap style={{marginBottom:16}}>
        <Input value={keyword} onChange={setKeyword} onEnterPress={applyFilters} showClear placeholder="项目名称、客户名称或所在地" aria-label="业绩关键字" style={{width:240}}/>
        <Select value={type} onChange={v=>setType(String(v||""))} optionList={[{value:"",label:"全部项目类型"},...typesOptions]} style={{width:185}}/>
        <Select value={status} onChange={v=>setStatus(String(v||""))} optionList={[{value:"",label:"全部履约状态"},...statusOptions]} style={{width:160}}/>
        <Button theme="solid" onClick={applyFilters}>查询</Button><Button onClick={()=>{setKeyword("");setType("");setStatus("");setFilters({type:"",status:"",keyword:""});}}>重置</Button>
      </Space>
      <Table rowKey="performance_id" dataSource={visible} loading={loading} pagination={{pageSize:10}} empty={<Empty title={items.length?"未找到符合筛选条件的业绩":"暂无历史业绩"}/>} columns={[
        {title:"项目名称",dataIndex:"project_name"},{title:"项目类型",render:(_,r)=>performanceTypes[r.project_type]||r.project_type},{title:"客户名称",dataIndex:"customer_name"},{title:"合同金额",render:(_,r)=>money(r.contract_amount_cent)},{title:"完工/预计完工",render:(_,r)=>formatPortalDateOnly(r.completion_date,"—")},{title:"履约状态",render:(_,r)=><Tag color={r.performance_status==="COMPLETED"?"green":"blue"}>{performanceStatuses[r.performance_status]||r.performance_status}</Tag>},{title:"操作",render:(_,r)=><Space><Button disabled={detailLoading} theme="borderless" onClick={()=>void open(r,false)}>详情</Button>{canWrite&&<><Button disabled={detailLoading} theme="borderless" onClick={()=>void open(r,true)}>编辑</Button><Button disabled={detailLoading} theme="borderless" type="danger" onClick={()=>{setError("");setRemoving(r);}}>移除</Button></>}</Space>},
      ]}/></section></>}
    <Modal title="移除历史业绩" visible={!!removing} onCancel={()=>{if(!saving)setRemoving(undefined);}} maskClosable={!saving} closeOnEsc={!saving} footer={<Space><Button disabled={saving} onClick={()=>setRemoving(undefined)}>取消</Button><Button theme="solid" type="danger" loading={saving} onClick={()=>void remove()}>确认移除</Button></Space>}>
      确定移除「{removing?.project_name}」？关联证明材料将不再可访问。
      {error&&<Banner type="danger" description={error}/>}
    </Modal>
  </WorkspaceLayout>;
}
