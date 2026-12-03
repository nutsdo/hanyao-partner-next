"use client";

import Link from "next/link";
import { useState } from "react";
import { IconArrowLeft, IconTickCircle } from "@douyinfe/semi-icons";
import { Banner, Button, Form } from "@douyinfe/semi-ui";
import { PortalAuthArt } from "@/components/portal-auth-art";
import { PortalFooter } from "@/components/portal-footer";
import { readPartnerResponse } from "@/lib/partner-response.mjs";

type PasswordResetFields = { email: string; email_code: string; new_password: string; confirm_password: string };
const blank: PasswordResetFields = { email: "", email_code: "", new_password: "", confirm_password: "" };
const passwordRules = [{ required: true, message: "请输入新密码" }, {
  validator: (_: unknown, value: string) => typeof value === "string" && [...value].length >= 6 && new TextEncoder().encode(value).length <= 72,
  message: "密码至少 6 个字符，且不能超过 72 字节",
}];

export default function ForgotPasswordPage() {
  const [form] = Form.useForm<PasswordResetFields>();
  const [sending, setSending] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function sendCode() {
    if (sending || submitting) return;
    setError("");
    setSending(true);
    try {
      const values = await form.validate(["email"]).catch(() => null);
      if (!values) return;
      const response = await fetch("/api/partner/auth/password/reset/email-code", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: values.email.trim() }),
      });
      await readPartnerResponse(response);
      setCodeSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "验证码发送失败");
    } finally {
      setSending(false);
    }
  }

  async function reset(fields: PasswordResetFields) {
    if (sending || submitting) return;
    setError("");
    if (fields.new_password !== fields.confirm_password) {
      form.setError("confirm_password", "两次输入的密码不一致");
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch("/api/partner/auth/password/reset", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: fields.email.trim(), email_code: fields.email_code.trim(), new_password: fields.new_password,
        }),
      });
      await readPartnerResponse(response);
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "重置失败，请稍后重试");
    } finally {
      setSubmitting(false);
    }
  }

  return <div className="site-shell login-shell public-portal">
    <main className="public-auth-area"><div className="public-auth-card"><PortalAuthArt /><div className="public-auth-form">
      {success ? <>
        <div className="login-icon"><IconTickCircle size="extra-large" /></div>
        <h1>密码已重置</h1>
        <p>请使用新密码登录合作商工作台。原有登录会话已经失效。</p>
        <Link href="/login" className="primary-link">返回登录</Link>
      </> : <>
        
        <h1>找回密码</h1>
        <p>输入注册邮箱并验证，即可设置新密码。</p>
        <Form<PasswordResetFields> form={form} initValues={blank} onSubmit={reset} className="registration-form" trigger="blur">
          <Form.Input field="email" label="注册邮箱" type="email" size="large" autoComplete="email"
            rules={[{ required: true, type: "email", message: "请输入有效邮箱" }]}
            onChange={() => { form.reset(["email_code"]); setCodeSent(false); setError(""); }} />
          <Form.Input field="email_code" label="邮箱验证码" inputMode="numeric" autoComplete="one-time-code"
            maxLength={6} size="large" rules={[{ required: true, pattern: /^[0-9]{6}$/, message: "请输入 6 位数字验证码" }]}
            extraText={codeSent ? "验证码申请已受理。若邮箱关联有效账号，请查收邮件（5 分钟有效）。" : undefined}
            addonAfter={<Button htmlType="button" theme="borderless" size="large" loading={sending}
              disabled={sending || submitting} onClick={() => void sendCode()}>发送验证码</Button>} />
          <Form.Input field="new_password" label="新密码" type="password" size="large" autoComplete="new-password"
            rules={passwordRules} maxLength={72} />
          <Form.Input field="confirm_password" label="确认新密码" type="password" size="large" autoComplete="new-password"
            rules={[{ required: true, message: "请确认新密码" }]} maxLength={72} />
          {error && <Banner type="danger" fullMode={false} closeIcon={null} description={error} />}
          <Button className="partner-submit-button" htmlType="submit" theme="solid" size="large" block
            loading={submitting} disabled={sending || submitting}>重置密码</Button>
        </Form>
      </>}
      <Link href="/login" className="back-link center-link"><IconArrowLeft size="small" /> 返回登录</Link>
    </div></div></main><PortalFooter />
  </div>;
}
