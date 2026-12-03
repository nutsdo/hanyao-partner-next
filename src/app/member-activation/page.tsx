"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Banner,Button,Form,Space,Typography } from "@douyinfe/semi-ui";
import { readPartnerResponse } from "@/lib/partner-response.mjs";

type Fields={email:string;email_code:string;password:string;confirm_password:string};
const validEmail=(v:string)=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
export default function MemberActivationPage(){
 const [form]=Form.useForm<Fields>();
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [busy,setBusy]=useState(false);
 const [sending,setSending]=useState(false);
 const router=useRouter();
 async function send(){
  if(sending||busy)return;
  const email=String(form.getValue("email")||"").trim();
  if(!validEmail(email)){setError("请输入绑定邮箱");return;}
  setSending(true);setError("");setNotice("");
  try{await readPartnerResponse(await fetch("/api/partner/auth/member-activation/email-code",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email})}));setNotice("如果该邮箱对应待激活成员，验证码将发送至邮箱，有效期5分钟。");}
  catch(e){setError(e instanceof Error?e.message:"验证码发送失败");}finally{setSending(false);}
 }
 async function activate(v:Fields){
  if(busy||sending)return;
  if(v.password!==v.confirm_password){setError("两次密码不一致");return;}
  setBusy(true);setError("");
  try{await readPartnerResponse(await fetch("/api/partner/auth/member-activation",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:v.email.trim(),email_code:v.email_code,password:v.password})}));form.reset();router.replace("/login?member_activated=1");}
  catch(e){setError(e instanceof Error?e.message:"激活失败");}finally{setBusy(false);}
 }
 return <main className="auth-main" style={{maxWidth:480,margin:"48px auto",padding:24}}><section className="workspace-panel"><Typography.Title heading={2}>成员激活</Typography.Title><Typography.Paragraph type="secondary">仅用于企业管理员已创建的待激活成员。验证邮箱后自行设置密码。</Typography.Paragraph>
 {error&&<Banner type="danger" description={error}/>}
 {notice&&<Banner type="info" description={notice}/>}
 <Form<Fields> form={form} onSubmit={activate} disabled={busy}>
  <Form.Input field="email" label="绑定邮箱" maxLength={150} rules={[{required:true,message:"请输入绑定邮箱"},{type:"email",message:"邮箱格式无效"}]}/>
  <Form.Input field="email_code" label="邮箱验证码" maxLength={6} rules={[{required:true,pattern:/^\d{6}$/,message:"请输入6位数字验证码"}]} suffix={<Button theme="borderless" htmlType="button" loading={sending} disabled={busy} onClick={()=>void send()}>获取验证码</Button>}/>
  <Form.Input field="password" type="password" autoComplete="new-password" label="设置密码" maxLength={72} rules={[{required:true,message:"请输入密码"},{validator:(_:unknown,v:string)=>typeof v==="string"&&[...v].length>=6&&new TextEncoder().encode(v).length<=72,message:"密码至少6个字符且不超过72字节"}]}/>
  <Form.Input field="confirm_password" type="password" autoComplete="new-password" label="确认密码" maxLength={72} rules={[{required:true,message:"请确认密码"}]}/>
  <Space><Button theme="solid" htmlType="submit" loading={busy} disabled={sending}>激活账号</Button><Link href="/login">返回登录</Link></Space>
 </Form></section></main>;
}
