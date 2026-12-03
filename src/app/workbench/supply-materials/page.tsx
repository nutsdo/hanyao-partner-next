"use client";

import {useEffect,useRef,useState} from "react";
import {Banner,Button,Empty,Form,Input,InputNumber,Modal,Select,Space,Table,Tag,TextArea,Toast,Typography} from "@douyinfe/semi-ui";
import {WorkspaceLayout,readPartnerResponse,useWorkbenchProfile} from "@/components/workspace-layout";
import SupplyProductSelect from "@/components/supply-product-select";
import {supplyPayload,supplyQualifications,supplyTypes} from "@/lib/supply-directory";
import type {MaterialOption,ResourceList,SupplyRecord,SupplyStatus} from "@/lib/supply-directory";
const {Text}=Typography;
const blank=():SupplyRecord=>({partner_material_id:0,material_id:0,material_code:"",material_name:"",unit:"",supply_type:"OTHER",status:"ACTIVE",qualification_status:"UNVERIFIED",effective:false,row_version:0});
const statusOptions=[{value:"ACTIVE",label:"启用"},{value:"DISABLED",label:"停用"}];
const errorText=(e:unknown)=>e instanceof Error?e.message:"操作失败";
export default function SupplyMaterialsPage(){
 const {profile,approved,loading:profileLoading}=useWorkbenchProfile();
 const editable=approved&&["ADMIN","BID_MANAGER"].includes(profile?.role||"");
 const [page,setPage]=useState(1),[status,setStatus]=useState(""),[revision,setRevision]=useState(0);
 const [rows,setRows]=useState<SupplyRecord[]>([]),[total,setTotal]=useState(0),[loading,setLoading]=useState(false),[error,setError]=useState("");
 const [edit,setEdit]=useState<SupplyRecord>(),[saving,setSaving]=useState(false),[materials,setMaterials]=useState<MaterialOption[]>([]),[keyword,setKeyword]=useState(""),[materialLoading,setMaterialLoading]=useState(false),[materialError,setMaterialError]=useState("");
 const lock=useRef(false);
 useEffect(()=>{
  const c=new AbortController();setRows([]);setTotal(0);setError("");
  if(!approved||profileLoading){setLoading(false);return;}
  setLoading(true);
  const q=new URLSearchParams({page:String(page),limit:"20",status});
  void fetch("/api/partner/supply-materials?"+q,{cache:"no-store",signal:c.signal}).then(readPartnerResponse<ResourceList<SupplyRecord>>).then(r=>{if(!c.signal.aborted){const count=r.total||0;const last=Math.max(1,Math.ceil(count/20));if(page>last){setPage(last);return;}setRows(r.items||[]);setTotal(count);}}).catch(e=>{if(!c.signal.aborted)setError(errorText(e))}).finally(()=>{if(!c.signal.aborted)setLoading(false)});
  return()=>c.abort();
 },[approved,profileLoading,page,status,revision]);
 const picking=!!edit&&!edit.partner_material_id&&editable;
 useEffect(()=>{
  const c=new AbortController();setMaterialError("");setMaterials([]);
  if(!picking){setMaterialLoading(false);return;}
  setMaterialLoading(true);
  void fetch("/api/partner/materials/options?"+new URLSearchParams({keyword,limit:"100"}),{cache:"no-store",signal:c.signal}).then(readPartnerResponse<ResourceList<MaterialOption>>).then(r=>{if(!c.signal.aborted)setMaterials(r.items||[])}).catch(e=>{if(!c.signal.aborted){setMaterials([]);setMaterialError(errorText(e));}}).finally(()=>{if(!c.signal.aborted)setMaterialLoading(false)});
  return()=>c.abort();
 },[picking,keyword]);
 const change=<K extends keyof SupplyRecord>(k:K,v:SupplyRecord[K])=>setEdit(r=>r?{...r,[k]:v}:r);
 const open=(r:SupplyRecord)=>{setKeyword("");setMaterials([]);setMaterialError("");setEdit({...r});};
 async function save(){
  if(!editable||!edit||lock.current)return;
  if(!edit.material_id){Toast.warning("请选择标准物资");return;}
  if(!!edit.reference_price?.trim()!==!!edit.reference_price_date){Toast.warning("请同时填写或清空参考不含税单价及价格日期");return;}
  lock.current=true;setSaving(true);
  try{
   const r=await fetch("/api/partner/supply-materials",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(supplyPayload(edit))});
   await readPartnerResponse<SupplyRecord>(r);Toast.success("供货目录已保存");setEdit(undefined);setRevision(v=>v+1);
  }catch(e){Toast.error(errorText(e));}finally{lock.current=false;setSaving(false);}
 }
 function remove(row:SupplyRecord){
  if(!editable||row.status!=="DISABLED"||row.qualification_status!=="UNVERIFIED"||lock.current)return;
  Modal.confirm({title:"删除停用目录",content:"仅停用且未确认的供货目录可以删除。确认删除？",okButtonProps:{type:"danger"},onOk:async()=>{
   if(lock.current)return;lock.current=true;
   try{const r=await fetch("/api/partner/supply-materials/"+row.partner_material_id+"?row_version="+row.row_version,{method:"DELETE"});await readPartnerResponse(r);Toast.success("供货目录已删除");setRevision(v=>v+1);}catch(e){Toast.error(errorText(e));throw e;}finally{lock.current=false;}
  }});
 }
 const materialOptions=materials.map(m=>({value:m.material_id,label:m.code+" · "+m.name+" · "+m.specification}));
 if(edit?.material_id&&!materialOptions.some(o=>o.value===edit.material_id))materialOptions.unshift({value:edit.material_id,label:(edit.material_code||"#"+edit.material_id)+" · "+edit.material_name});
 const disabled=!editable||saving;
 if(profileLoading)return <WorkspaceLayout title="供货目录"><section className="workspace-panel">正在读取账号权限…</section></WorkspaceLayout>;
 if(!approved)return <WorkspaceLayout title="供货目录"><Banner type="warning" description="企业入驻通过后方可查看供货目录。"/></WorkspaceLayout>;
 return <WorkspaceLayout title="供货目录" subtitle="维护本企业可提供的标准物资及具体产品。供货资格由采购方独立确认。">
 <div className="workspace-panel">
 <Space wrap style={{width:"100%",marginBottom:16}}><Select style={{width:140}} showClear placeholder="全部状态" value={status||undefined} optionList={statusOptions} onChange={v=>{setStatus(String(v||""));setPage(1);}}/><Button onClick={()=>setRevision(v=>v+1)}>刷新</Button>{editable&&<Button theme="solid" disabled={saving||loading} onClick={()=>open(blank())}>新增供货目录</Button>}</Space>
 {error&&<Banner type="danger" description={error} fullMode={false} closeIcon={null}/>}
 <Table<SupplyRecord> rowKey="partner_material_id" dataSource={rows} loading={loading} empty={<Empty title={error?"供货目录暂不可用":status?"暂无符合条件的供货目录":"暂无供货目录"}/>} scroll={{x:1160}} pagination={{currentPage:page,pageSize:20,total,onPageChange:setPage}} columns={[
 {title:"标准物资",width:180,render:(_,r)=><Space vertical align="start"><Text>{r.material_name||"物资 #"+r.material_id}</Text><Text type="secondary" size="small">{r.material_code}</Text></Space>},
 {title:"供货产品",width:160,render:(_,r)=>r.product_id?[r.product_name,r.product_model].filter(Boolean).join(" · ")||"产品 #"+r.product_id:"通用物资"},
 {title:"供货身份",width:110,render:(_,r)=>supplyTypes.find(t=>t.value===r.supply_type)?.label||r.supply_type},
 {title:"交期（天）",width:90,dataIndex:"lead_time_days"},{title:"最小订购量",width:110,render:(_,r)=>r.minimum_order_quantity?(r.minimum_order_quantity+" "+r.unit):"—"},
 {title:"参考不含税价（元）",width:140,render:(_,r)=>r.reference_price||"—"},
 {title:"供货资格",width:130,render:(_,r)=><Space vertical align="start"><Tag color={r.qualification_status==="QUALIFIED"?"green":r.qualification_status==="UNQUALIFIED"?"red":"grey"}>{supplyQualifications[r.qualification_status]}</Tag>{r.qualification_status==="QUALIFIED"&&!r.effective&&<Text type="warning" size="small">关联资料不可用</Text>}</Space>},
 {title:"状态",width:80,render:(_,r)=><Tag color={r.status==="ACTIVE"?"green":"grey"}>{r.status==="ACTIVE"?"启用":"停用"}</Tag>},
 {title:"操作",fixed:"right",width:135,render:(_,r)=><Space><Button theme="borderless" onClick={()=>open(r)}>{editable?"编辑":"查看"}</Button>{editable&&r.status==="DISABLED"&&r.qualification_status==="UNVERIFIED"&&<Button theme="borderless" type="danger" onClick={()=>remove(r)}>删除</Button>}</Space>}
 ]}/>
 </div>
 <Modal title={edit?.partner_material_id?"供货目录详情":"新增供货目录"} width={760} visible={!!edit} confirmLoading={saving} okText={editable?"保存":"关闭"} onOk={()=>editable?void save():setEdit(undefined)} onCancel={()=>{if(!saving)setEdit(undefined)}}>
 {edit&&<div style={{maxHeight:"64vh",overflowY:"auto",paddingRight:8}}>
 <div style={{marginBottom:12}}><Form.Label text="标准物资" required/><Select style={{width:"100%"}} filter remote onSearch={setKeyword} value={edit.material_id||undefined} optionList={materialOptions} loading={materialLoading} disabled={disabled||!!edit.partner_material_id} placeholder="输入编码、名称或规格查询" onChange={v=>{if(materialLoading)return;const m=materials.find(r=>r.material_id===Number(v));if(m)setEdit(r=>r?{...r,material_id:m.material_id,material_name:m.name,material_code:m.code,unit:m.unit,product_id:undefined,product_name:undefined,product_model:undefined}:r);}}/>{materialError&&<Banner type="warning" fullMode={false} description={materialError}/>}</div>
 <div style={{marginBottom:12}}><Form.Label text="具体产品（可不选）"/><SupplyProductSelect materialID={edit.material_id} value={edit.product_id} disabled={disabled||!!edit.partner_material_id} onChange={p=>setEdit(r=>r&&(!p||p.material_id===r.material_id)?{...r,product_id:p?.product_id,product_name:p?.name,product_model:p?.model}:r)}/>{edit.product_name&&<Text type="secondary">{[edit.product_name,edit.product_model].filter(Boolean).join(" · ")}</Text>}</div>
 <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:12}}>
 {([["partner_material_code","企业内部编码",100],["partner_material_name","企业内部名称",200],["minimum_order_quantity","最小订购量",40],["reference_price","参考不含税单价（元）",40],["reference_price_date","价格日期（YYYY-MM-DD）",10]] as const).map(([k,label,max])=><div key={k}><Form.Label text={label}/><Input value={edit[k]||""} maxLength={max} disabled={disabled} onChange={v=>change(k,v)}/></div>)}
 <div><Form.Label text="供货身份" required/><Select style={{width:"100%"}} value={edit.supply_type} optionList={supplyTypes} disabled={disabled} onChange={v=>change("supply_type",v as SupplyRecord["supply_type"])}/></div>
 {([["lead_time_days","参考交货天数"],["warranty_months","质保月数"]] as const).map(([k,label])=><div key={k}><Form.Label text={label}/><InputNumber style={{width:"100%"}} value={edit[k]} min={0} precision={0} disabled={disabled} onChange={v=>change(k,v===""?undefined:Number(v))}/></div>)}
 <div><Form.Label text="状态"/><Select style={{width:"100%"}} value={edit.status} optionList={statusOptions} disabled={disabled} onChange={v=>change("status",v as SupplyStatus)}/></div>
 <div><Form.Label text="供货资格"/><Input value={supplyQualifications[edit.qualification_status]} disabled/></div>
 </div>
 {edit.qualification_remark&&<div style={{marginTop:12}}><Form.Label text="资格确认说明"/><TextArea value={edit.qualification_remark} disabled/></div>}
 <div style={{margin:"12px 0"}}><Form.Label text="备注"/><TextArea value={edit.remark||""} maxLength={1000} disabled={disabled} onChange={v=>change("remark",v)}/></div>
 <Banner type="info" fullMode={false} closeIcon={null} description="关键供货资料变化后资格恢复为未确认。参考价格仅供本企业维护，不影响本次正式投标报价。"/>
 </div>}
 </Modal></WorkspaceLayout>;
}
