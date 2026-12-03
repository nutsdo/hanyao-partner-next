"use client";

import { useCallback,useEffect,useState } from "react";
import { Banner,Button,Form,Modal,Space,Table,Tag,Typography } from "@douyinfe/semi-ui";
import { readPartnerResponse,useWorkbenchProfile } from "@/components/workspace-layout";

type ContactFields={name:string;contact_type:string;position?:string;phone?:string;email?:string;status:string};
type Contact=ContactFields&{contact_id:number;row_version:number;primary:boolean};
const types:Record<string,string>={BUSINESS:"业务联系人",FINANCE:"财务联系人",TECHNICAL:"技术联系人",OTHER:"其他联系人",PRIMARY:"主要联系人"};
const defaults:ContactFields={name:"",contact_type:"BUSINESS",position:"",phone:"",email:"",status:"ACTIVE"};
const endpoint="/api/partner/company/contacts";

export function PartnerCompanyContacts(){
  const {profile}=useWorkbenchProfile();
  const canWrite=["ADMIN","BID_MANAGER"].includes(profile?.role||"");
  const [items,setItems]=useState<Contact[]>([]);
  const [loading,setLoading]=useState(true);
  const [loadError,setLoadError]=useState("");
  const [editor,setEditor]=useState<Contact|null|undefined>(undefined);
  const [removing,setRemoving]=useState<Contact>();
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const reload=useCallback(async(signal?:AbortSignal)=>{
    setLoading(true);setLoadError("");
    try{
      const response=await fetch(endpoint,{cache:"no-store",signal});
      const result=await readPartnerResponse<{items:Contact[]}>(response);
      if(!Array.isArray(result.items))throw new Error("联系人数据格式无效");
      if(!signal?.aborted)setItems(result.items);
    }catch(e){if(!signal?.aborted)setLoadError(e instanceof Error?e.message:"读取联系人失败");}
    finally{if(!signal?.aborted)setLoading(false);}
  },[]);
  useEffect(()=>{const c=new AbortController();void reload(c.signal);return()=>c.abort();},[reload]);
  const close=()=>{if(!saving){setEditor(undefined);setRemoving(undefined);setError("");}};
  async function submit(fields:ContactFields){
    if(saving||!canWrite||editor===undefined||editor?.primary)return;
    const body={name:fields.name.trim(),contact_type:fields.contact_type,position:fields.position?.trim()||"",phone:fields.phone?.trim()||"",email:fields.email?.trim()||"",status:fields.status};
    if(!body.name||(!body.phone&&!body.email)){setError("请输入姓名，并至少填写联系电话或联系邮箱");return;}
    setSaving(true);setError("");setNotice("");
    try{
      const response=await fetch(editor?endpoint+"/"+editor.contact_id:endpoint,{method:editor?"PUT":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(editor?{...body,expected_version:editor.row_version}:body)});
      await readPartnerResponse<Contact>(response);
      setEditor(undefined);setNotice(editor?"联系人已更新":"联系人已新增");
      await reload();
    }catch(e){setError(e instanceof Error?e.message:"保存联系人失败");}
    finally{setSaving(false);}
  }
  async function remove(){
    if(saving||!canWrite||!removing||removing.primary)return;
    setSaving(true);setError("");setNotice("");
    try{
      await readPartnerResponse(await fetch(endpoint+"/"+removing.contact_id+"/remove",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({expected_version:removing.row_version})}));
      setRemoving(undefined);setNotice("联系人已移除");
      await reload();
    }catch(e){setError(e instanceof Error?e.message:"移除联系人失败");}
    finally{setSaving(false);}
  }
  return <>
    <div className="workspace-toolbar"><Typography.Title heading={5}>企业联系人</Typography.Title><Space><Button loading={loading} disabled={saving} onClick={()=>void reload()}>刷新</Button>{canWrite&&<Button theme="solid" disabled={loading||saving||!!loadError} onClick={()=>{setError("");setEditor(null);}}>新增联系人</Button>}</Space></div>
    <Typography.Paragraph type="secondary">主要联系人来自企业正式档案，不在此处移除或直接修改。其他联系人仅用于业务联络，不具有登录权限。</Typography.Paragraph>
    {loadError&&<Banner type="danger" closeIcon={null} description={loadError}/>}
    {notice&&<Banner type="success" description={notice}/>}
    <Table rowKey="contact_id" loading={loading} dataSource={loadError?[]:items} pagination={{pageSize:10}} empty={loadError?"联系人暂未取得":"暂无联系人"} columns={[
      {title:"姓名",dataIndex:"name"},
      {title:"联系人类型",render:(_,row)=><Tag color={row.primary?"green":"grey"}>{types[row.contact_type]||"待确认"}</Tag>},
      {title:"职务",render:(_,row)=>row.position||"—"},
      {title:"联系电话",render:(_,row)=>row.phone||"—"},
      {title:"邮箱",render:(_,row)=>row.email||"—"},
      {title:"状态",render:(_,row)=><Tag color={row.status==="ACTIVE"?"green":"grey"}>{row.status==="ACTIVE"?"正常":row.status==="INACTIVE"?"已停用":"待确认"}</Tag>},
      {title:"操作",render:(_,row)=>row.primary||!canWrite?"—":<Space><Button theme="borderless" disabled={saving||loading} onClick={()=>{setError("");setEditor(row);}}>编辑</Button><Button theme="borderless" type="danger" disabled={saving||loading} onClick={()=>{setError("");setRemoving(row);}}>移除</Button></Space>},
    ]}/>
    <Modal visible={editor!==undefined} title={editor?"编辑联系人":"新增联系人"} onCancel={close} footer={null} closeOnEsc={!saving} maskClosable={!saving}>
      {editor!==undefined&&<Form<ContactFields> key={editor?.contact_id||"new"} initValues={editor||defaults} disabled={saving} onSubmit={submit}>
        <Form.Input field="name" label="姓名" maxLength={100} rules={[{required:true,whitespace:true,message:"请输入姓名"}]}/>
        <Form.Select field="contact_type" label="联系人类型" optionList={Object.entries(types).filter(([key])=>key!=="PRIMARY").map(([value,label])=>({value,label}))} rules={[{required:true,message:"请选择联系人类型"}]}/>
        <Form.Input field="position" label="职务" maxLength={100}/>
        <Form.Input field="phone" label="联系电话" maxLength={50}/>
        <Form.Input field="email" label="联系邮箱" maxLength={150} rules={[{type:"email",message:"请输入有效邮箱"}]}/>
        <Form.Select field="status" label="状态" optionList={[{label:"正常",value:"ACTIVE"},{label:"停用",value:"INACTIVE"}]} rules={[{required:true,message:"请选择状态"}]}/>
        {error&&<Banner type="danger" closeIcon={null} description={error}/>}
        <div className="workspace-form-actions"><Button disabled={saving} onClick={close}>取消</Button><Button theme="solid" htmlType="submit" loading={saving}>保存</Button></div>
      </Form>}
    </Modal>
    <Modal visible={!!removing} title="移除联系人" onCancel={close} closeOnEsc={!saving} maskClosable={!saving} footer={<Space><Button disabled={saving} onClick={close}>取消</Button><Button theme="solid" type="danger" loading={saving} onClick={()=>void remove()}>确认移除</Button></Space>}>
      <Typography.Paragraph>确定移除「{removing?.name}」？移除后不再显示在联系人列表，不影响门户账号。</Typography.Paragraph>
      {error&&<Banner type="danger" closeIcon={null} description={error}/>}
    </Modal>
  </>;
}
