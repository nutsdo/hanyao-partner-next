"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Banner, Button, Form, Typography, Tag } from "@douyinfe/semi-ui";
import { WorkspaceLayout, readPartnerResponse, useWorkbenchProfile } from "@/components/workspace-layout";
import { AccountSecurityHistory } from "@/components/account-security-history";

import { companyStatusText, partnerRoleText,formatPortalDate } from "@/lib/partner-display";

type Fields = { current_password: string; new_password: string; confirm_password: string };
const initial: Fields = { current_password: "", new_password: "", confirm_password: "" };

export default function AccountSecurityPage() {
  const {profile,loading,error:profileError,refreshProfile}=useWorkbenchProfile();
  const [personalEditing,setPersonalEditing]=useState(false);
  const [historyOpen,setHistoryOpen]=useState(false);
  const [notice,setNotice]=useState("");
  const [editing,setEditing]=useState(false);
  const [form] = Form.useForm<Fields>();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function changePassword(fields: Fields) {
    if (saving) return;
    setError("");
    if (fields.new_password !== fields.confirm_password) {
      form.setError("confirm_password", "两次输入的密码不一致");
      return;
    }
    if (fields.new_password === fields.current_password) {
      form.setError("new_password", "新密码不能与原密码相同");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/partner/me/password", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ current_password: fields.current_password, new_password: fields.new_password }),
      });
      await readPartnerResponse(response);
      form.reset();
      router.replace("/login?password_changed=1");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "密码修改失败，请稍后重试");
    } finally {
      setSaving(false);
    }
  }

  async function savePersonal(fields:{real_name:string;phone?:string}) {
    if(saving)return;
    setSaving(true);setError("");setNotice("");
    try{
      await readPartnerResponse(await fetch("/api/partner/me",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({real_name:fields.real_name,phone:fields.phone||""})}));
      refreshProfile();setPersonalEditing(false);setNotice("个人信息已保存");
    }catch(err){setError(err instanceof Error?err.message:"个人信息保存失败");}finally{setSaving(false);}
  }
  if(historyOpen)return <AccountSecurityHistory onBack={()=>setHistoryOpen(false)}/>;
  if(personalEditing)return <WorkspaceLayout title="账号设置 · 编辑个人信息" subtitle="仅修改本人姓名与个人联系电话，不修改企业档案。">
   <section className="workspace-panel">
    {error&&<Banner type="danger" description={error}/>}
    <Form<{real_name:string;phone?:string}> initValues={{real_name:profile?.real_name||"",phone:profile?.phone||""}} onSubmit={savePersonal} disabled={saving}>
     <div className="workspace-form-grid">
      <Form.Input field="real_name" label="姓名" maxLength={100} rules={[{required:true,whitespace:true,message:"请输入姓名"}]}/>
      <Form.Input field="phone" label="个人联系电话（选填）" maxLength={50}/>
     </div>
     <Typography.Paragraph type="secondary">登录账号、绑定邮箱、所属企业及角色不可在此修改。</Typography.Paragraph>
     <div className="workspace-form-actions"><Button disabled={saving} onClick={()=>{setPersonalEditing(false);setError("");}}>取消</Button><Button theme="solid" htmlType="submit" loading={saving}>保存</Button></div>
    </Form>
   </section>
  </WorkspaceLayout>;
  if(!editing) return <WorkspaceLayout title="账号设置" subtitle="管理个人信息及账号安全设置。">
    {profileError&&<Banner type="danger" description={profileError}/>}
    {notice&&<Banner type="success" description={notice}/>}
    {error&&<Banner type="danger" description={error}/>}
    <section className="workspace-panel"><div className="workspace-toolbar"><Typography.Title heading={5}>个人信息</Typography.Title><Button theme="solid" disabled={loading||!profile} onClick={()=>{setError("");setNotice("");setPersonalEditing(true);}}>编辑个人信息</Button></div>
      <dl className="design-info-grid">{[["姓名",profile?.real_name],["登录账号",profile?.login_name],["绑定邮箱",profile?.email],["个人联系电话",profile?.phone],["所属企业",profile?.enterprise_name],["账号角色",profile?.role ? partnerRoleText(profile.role) : undefined]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{loading?"读取中…":value||"—"}</dd></div>)}</dl>
    </section>
    <section className="workspace-panel"><Typography.Title heading={5}>账号安全</Typography.Title>
      <div className="design-simple-row"><span>登录密码　<Typography.Text type="secondary">建议定期更新</Typography.Text></span><Button theme="borderless" disabled={loading||!profile} onClick={()=>{setError("");setEditing(true);}}>修改密码</Button></div>
      <div className="design-simple-row"><span>账号状态</span><Tag>{loading?"读取中…":companyStatusText(profile?.account_status)}</Tag></div>
      <div className="design-simple-row"><span>最近成功登录</span><Typography.Text>{loading?"读取中…":formatPortalDate(profile?.last_login_at)}</Typography.Text></div>
      <div className="design-simple-row"><span>账号安全历史</span><Button theme="borderless" disabled={loading||!profile} onClick={()=>setHistoryOpen(true)}>查看安全记录</Button></div>
    </section>
  </WorkspaceLayout>;
  return <WorkspaceLayout title="账号设置 · 修改密码" subtitle="修改当前账号登录密码。">
    <section className="workspace-panel">
      <Typography.Title heading={5} style={{ marginBottom: 16 }}>修改登录密码</Typography.Title>
      <Form<Fields> form={form} initValues={initial} onSubmit={changePassword} disabled={saving}>
        <div className="workspace-form-grid"><Form.Input field="current_password" label="当前密码" type="password" autoComplete="current-password"
          rules={[{ required: true, message: "请输入当前密码" }]} />
        <Form.Input field="new_password" label="新密码" type="password" autoComplete="new-password" maxLength={72}
          rules={[{ required: true, message: "请输入新密码" }, {
            validator: (_: unknown, value: string) => typeof value === "string" && [...value].length >= 6 && new TextEncoder().encode(value).length <= 72,
            message: "密码至少 6 个字符，且不能超过 72 字节",
          }]} />
        <Form.Input field="confirm_password" label="确认新密码" type="password" autoComplete="new-password" maxLength={72}
          rules={[{ required: true, message: "请确认新密码" }]} />
        </div>
        {error && <Banner type="danger" fullMode={false} closeIcon={null} description={error} />}
        <div className="workspace-form-actions"><Button type="tertiary" theme="outline" disabled={saving} onClick={()=>{form.reset();setEditing(false);}}>取消</Button><Button type="primary" theme="solid" htmlType="submit" loading={saving} disabled={saving}>确认修改</Button></div>
      </Form>
      <Typography.Paragraph type="secondary" style={{ marginTop: 16 }}>
        修改成功后将退出当前账号，所有使用旧密码创建的会话都会失效，请用新密码重新登录。
      </Typography.Paragraph>
    </section>
  </WorkspaceLayout>;
}
