"use client";

import { PortalAuthArt } from "@/components/portal-auth-art";
import { PortalFooter } from "@/components/portal-footer";

import { useState } from "react";
import Link from "next/link";
import { IconArrowLeft, IconTickCircle } from "@douyinfe/semi-icons";
import { Banner, Button, Form } from "@douyinfe/semi-ui";
import { readPartnerResponse } from "@/lib/partner-response.mjs";

const emptyForm = { login_name: "", password: "", enterprise_name: "", email: "", email_code: "" };

type FormFields = typeof emptyForm;

export default function RegisterPage() {
  const [form] = Form.useForm<FormFields>();
  const [message, setMessage] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  async function sendCode() {
    if (sending || submitting) return;
    setMessage("");
    setSending(true);
    try {
      const values = await form.validate(["email"]).catch(() => null);
      if (!values) return;
      const response = await fetch("/api/partner/auth/register/email-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: values.email.trim() }),
      });
      await readPartnerResponse(response);
      setCodeSent(true);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "验证码发送失败，请稍后重试");
    } finally {
      setSending(false);
    }
  }

  async function register(fields: FormFields) {
    if (submitting || sending) return;
    setMessage("");
    setSubmitting(true);
    try {
      const response = await fetch("/api/partner/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(fields) });
      await readPartnerResponse(response);
      setSuccess(true);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "提交失败，请稍后重试");
    } finally {
      setSubmitting(false);
    }
  }

  return <div className="site-shell login-shell public-portal">
    <main className="public-auth-area"><div className="public-auth-card"><PortalAuthArt /><div className="public-auth-form">
      {success ? <><div className="login-icon"><IconTickCircle size="extra-large" /></div><h1>账号注册成功</h1><p>现在可以登录。参与投标前，请在工作台提交企业资料并通过审核。</p><Link className="primary-link" href="/login">去登录</Link></> : <>
        <h1>注册合作商账号</h1>
        <Form<FormFields> form={form} initValues={emptyForm} className="registration-form" trigger="blur" noValidate onSubmit={register}>
          <Form.Input field="enterprise_name" label="企业全称" size="large" maxLength={300} autoComplete="organization"
            rules={[{ required: true, min: 2, message: "请输入至少 2 个字符的企业全称" }]} />
          <Form.Input field="login_name" label="登录账号" size="large" maxLength={100} autoComplete="username"
            rules={[{ required: true, message: "请输入登录账号" }]} />
          <Form.Input
            field="email"
            label="邮箱"
            type="email"
            size="large"
            maxLength={150}
            autoComplete="email"
            disabled={sending || submitting}
            rules={[{ required: true, type: "email", message: "请输入有效邮箱" }]}
            onChange={() => {
              form.reset(["email_code"]);
              setCodeSent(false);
              setMessage("");
            }}
          />
          <Form.Input
            field="email_code"
            label="邮箱验证码"
            size="large"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="请输入 6 位数字验证码"
            rules={[{ required: true, pattern: /^[0-9]{6}$/, message: "请输入 6 位数字验证码" }]}
            extraText={codeSent ? <span role="status">验证码已发送，5 分钟内有效。</span> : undefined}
            addonAfter={
              <Button htmlType="button" theme="borderless" size="large" loading={sending} disabled={sending || submitting} onClick={() => void sendCode()}>
                {sending ? "发送中…" : codeSent ? "重新发送" : "发送验证码"}
              </Button>
            }
          />
          <Form.Input
            field="password"
            label="密码（至少 6 个字符）"
            type="password"
            size="large"
            autoComplete="new-password"
            maxLength={72}
            rules={[
              { required: true, message: "请输入密码" },
              {
                validator: (_, value: string) => typeof value === "string" && [...value].length >= 6 && new TextEncoder().encode(value).length <= 72,
                message: "密码至少需要 6 个字符，且不得超过 72 字节",
              },
            ]}
          />
          {message && <Banner type="danger" fullMode={false} closeIcon={null} description={message} />}
          <Button className="partner-submit-button" htmlType="submit" theme="solid" size="large" block loading={submitting} disabled={submitting || sending}>
            {submitting ? "正在注册…" : "注册账号"}
          </Button>
        </Form>
        <div className="login-help">已有账号？<Link href="/login">去登录</Link></div>
      </>}
      <Link href="/" className="back-link center-link"><IconArrowLeft size="small" /> 返回首页</Link>
    </div></div></main><PortalFooter />
  </div>;
}
