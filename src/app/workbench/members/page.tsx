"use client";
import { useEffect,useState } from "react";
import { Banner,Button,Empty,Form,Input,Modal,Select,Space,Table,Tag,Typography } from "@douyinfe/semi-ui";
import { WorkspaceLayout,readPartnerResponse,useWorkbenchProfile } from "@/components/workspace-layout";
import { formatPortalDate,partnerRoleText } from "@/lib/partner-display";

type Member={member_id:number;account_id:number;login_name:string;real_name:string;email:string;phone:string;role:string;member_status:string;account_status:string;last_login_at?:string;joined_at?:string};
type MemberList={items:Member[];current_account_id:number};
type Fields={login_name:string;real_name:string;email:string;phone?:string;role:string};
const base="/api/partner/company/members";
const roles=["ADMIN","BID_MANAGER","VIEWER"].map(value=>({value,label:partnerRoleText(value)}));
const labels:Record<string,string>={ACTIVE:"正常",PENDING:"待激活",DISABLED:"已停用",LOCKED:"已锁定"};
const roleOptions=[{label:"全部角色",value:""},...roles];
const statusOptions=[{label:"全部成员状态",value:""},...["ACTIVE","PENDING","DISABLED"].map(value=>({value,label:labels[value]}))];

export default function MembersPage(){
 const {profile,approved,loading:profileLoading}=useWorkbenchProfile();
 const allowed=approved&&profile?.role==="ADMIN";
 const [data,setData]=useState<MemberList>();
 const [loading,setLoading]=useState(false);
 const [refresh,setRefresh]=useState(0);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [editing,setEditing]=useState<Member|null>();
 const [busy,setBusy]=useState(false);
 const [confirm,setConfirm]=useState<Member>();
 const [keyword,setKeyword]=useState("");
 const [role,setRole]=useState("");
 const [status,setStatus]=useState("");
 const [filters,setFilters]=useState({keyword:"",role:"",status:""});
 useEffect(()=>{
  if(!allowed){setData(undefined);setLoading(false);return;}
  const controller=new AbortController();setLoading(true);setError("");
  fetch(base,{cache:"no-store",signal:controller.signal}).then(r=>readPartnerResponse<MemberList>(r)).then(r=>{if(!controller.signal.aborted)setData(r);}).catch(e=>{if(!controller.signal.aborted)setError(e instanceof Error?e.message:"读取成员失败");}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
  return ()=>controller.abort();
 },[allowed,refresh]);
 const mutate=async(path:string,method:"POST"|"PUT",body:object)=>{
  if(!allowed||busy)return false;
  setBusy(true);setError("");setNotice("");
  try{
   const result=await readPartnerResponse<Member>(await fetch(path,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}));
   setData(old=>old&&({...old,items:old.items.some(r=>r.member_id===result.member_id)?old.items.map(r=>r.member_id===result.member_id?result:r):[...old.items,result]}));
   setNotice("操作成功");return true;
  }catch(e){setError(e instanceof Error?e.message:"成员操作失败");return false;}
  finally{setBusy(false);}
 };
 const save=async(fields:Fields)=>{
  const target=editing;
  const ok=target?await mutate(base+"/"+target.member_id,"PUT",{role:fields.role,expected_role:target.role,expected_status:target.member_status}):await mutate(base,"POST",{login_name:fields.login_name,real_name:fields.real_name,email:fields.email,phone:fields.phone||"",role:fields.role});
  if(ok){setEditing(undefined);if(!target)setNotice("成员已创建为待激活状态，请通知成员在登录页选择“成员激活”，验证邮箱后自行设置密码。");}
 };
 const changeStatus=async()=>{
  if(!confirm)return;
  const target=confirm, next=target.member_status==="DISABLED"?"PENDING":"DISABLED";
  if(await mutate(base+"/"+target.member_id+"/status","POST",{status:next,expected_status:target.member_status,expected_role:target.role})){setConfirm(undefined);setNotice(next==="PENDING"?"已重新开放邮箱激活，成员需验证邮箱并设置新密码。":"成员已停用，旧会话已失效。");}
 };
 const visible=(data?.items||[]).filter(r=>(!filters.role||r.role===filters.role)&&(!filters.status||r.member_status===filters.status)&&(!filters.keyword||[r.real_name,r.login_name,r.email,r.phone].some(v=>v.toLowerCase().includes(filters.keyword.toLowerCase()))));
 const apply=()=>setFilters({keyword:keyword.trim(),role,status});
 if(profileLoading)return <WorkspaceLayout title="成员管理"><section className="workspace-panel">正在加载账号权限…</section></WorkspaceLayout>;
 if(!allowed)return <WorkspaceLayout title="成员管理"><Banner type="warning" description="仅已入驻企业的企业管理员可以管理成员。"/></WorkspaceLayout>;
 return <WorkspaceLayout title={editing===undefined?"成员管理":editing?"成员管理 · 修改角色":"成员管理 · 新增成员"} subtitle="管理本企业独立门户账号及固定角色。" actions={editing===undefined?<Space><Button loading={loading} disabled={busy} onClick={()=>setRefresh(n=>n+1)}>刷新</Button><Button theme="solid" disabled={loading||busy||!data} onClick={()=>{setError("");setNotice("");setEditing(null);}}>新增成员</Button></Space>:undefined}>
  {error&&<Banner type="danger" description={error}/>}
  {notice&&<Banner type="success" description={notice}/>}
  {editing!==undefined?<section className="workspace-panel"><Typography.Title heading={5}>{editing?"修改成员角色":"成员信息"}</Typography.Title>
   <Form<Fields> key={editing?.member_id||"new"} initValues={editing?{login_name:editing.login_name,real_name:editing.real_name,email:editing.email,phone:editing.phone,role:editing.role}:{login_name:"",real_name:"",email:"",phone:"",role:"VIEWER"}} disabled={busy} onSubmit={save}>
    <div className="workspace-form-grid">
     <Form.Input field="login_name" label="登录账号" disabled={!!editing} maxLength={100} rules={[{required:true,pattern:/^[a-z0-9][a-z0-9._-]{3,99}$/,message:"请输入4～100位小写字母、数字或 . _ - 组合账号"}]}/>
     <Form.Input field="real_name" label="成员姓名" disabled={!!editing} maxLength={100} rules={[{required:true,whitespace:true,message:"请输入姓名"}]}/>
     <Form.Input field="email" label="绑定邮箱" disabled={!!editing} maxLength={150} rules={[{required:true,message:"请输入邮箱"},{type:"email",message:"邮箱格式无效"}]}/>
     <Form.Input field="phone" label="个人电话（选填）" disabled={!!editing} maxLength={50}/>
     <Form.Select field="role" label="成员角色" optionList={roles} rules={[{required:true,message:"请选择角色"}]}/>
    </div>
    <Banner type="info" description="企业管理员管理成员及业务；投标经办人维护授权业务；查看人员只读。个人信息由成员本人维护，账号及绑定邮箱不在此修改。"/>
    {!editing&&<Typography.Paragraph type="secondary">创建后为待激活状态。成员在登录页自行验证绑定邮箱并设置密码，不会生成共享初始密码。</Typography.Paragraph>}
    <div className="workspace-form-actions"><Button disabled={busy} onClick={()=>{setEditing(undefined);setError("");}}>取消</Button><Button theme="solid" htmlType="submit" loading={busy}>{editing?"保存角色":"创建成员"}</Button></div>
   </Form>
  </section>:<section className="workspace-panel"><div className="workspace-toolbar"><Space wrap><Input value={keyword} onChange={setKeyword} onEnterPress={apply} showClear placeholder="姓名、账号、邮箱或电话" style={{width:240}}/><Select value={role} optionList={roleOptions} onChange={v=>setRole(String(v))}/><Select value={status} optionList={statusOptions} onChange={v=>setStatus(String(v))}/><Button theme="solid" onClick={apply}>查询</Button><Button onClick={()=>{setKeyword("");setRole("");setStatus("");setFilters({keyword:"",role:"",status:""});}}>重置</Button></Space></div>
   <Table<Member> rowKey="member_id" loading={loading} dataSource={visible} pagination={{pageSize:15}} scroll={{x:1150}} empty={<Empty title={data?.items.length?"没有符合条件的成员":"暂无成员"}/>} columns={[
    {title:"成员姓名",render:(_,r)=><Space>{r.real_name||"—"}{r.account_id===data?.current_account_id&&<Tag>本人</Tag>}</Space>},
    {title:"登录账号",dataIndex:"login_name"},{title:"绑定邮箱",dataIndex:"email"},{title:"个人电话",render:(_,r)=>r.phone||"—"},
    {title:"角色",render:(_,r)=>partnerRoleText(r.role)},
    {title:"成员状态",render:(_,r)=><Tag color={r.member_status==="ACTIVE"?"green":r.member_status==="PENDING"?"amber":"grey"}>{labels[r.member_status]||"待确认"}</Tag>},
    {title:"账号状态",render:(_,r)=>labels[r.account_status]||"待确认"},{title:"最近登录",render:(_,r)=>formatPortalDate(r.last_login_at)},
    {title:"操作",render:(_,r)=>r.account_id===data?.current_account_id?<Typography.Text type="secondary">本人不可变更</Typography.Text>:<Space><Button theme="borderless" disabled={busy||loading} onClick={()=>{setEditing(r);setError("");setNotice("");}}>修改角色</Button>{r.member_status===r.account_status&&["ACTIVE","PENDING","DISABLED"].includes(r.member_status)&&<Button theme="borderless" type={r.member_status==="DISABLED"?"primary":"danger"} disabled={busy||loading} onClick={()=>{setConfirm(r);setError("");}}>{r.member_status==="DISABLED"?"重新激活":"停用"}</Button>}</Space>}
   ]}/>
  </section>}
  <Modal title={confirm?.member_status==="DISABLED"?"重新开放成员激活":"停用成员"} visible={!!confirm} confirmLoading={busy} onOk={()=>void changeStatus()} onCancel={()=>{if(!busy)setConfirm(undefined);}}>{confirm?.member_status==="DISABLED"?"成员需重新验证邮箱并设置新密码，旧会话不会恢复。":"停用后成员不能登录，旧会话和未使用的激活验证码失效。原业务记录保留。"}{error&&<Banner type="danger" description={error}/>}</Modal>
 </WorkspaceLayout>;
}
