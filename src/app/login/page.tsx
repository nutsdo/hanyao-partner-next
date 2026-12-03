"use client";

import { PortalAuthArt } from "@/components/portal-auth-art";
import { PortalFooter } from "@/components/portal-footer";

import { useState } from "react";
import { Banner, Button, Form } from "@douyinfe/semi-ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { IconArrowLeft } from "@douyinfe/semi-icons";
import { readPartnerResponse } from "@/lib/partner-response.mjs";

type LoginFields = { login_name: string; password: string };

export default function LoginPage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function login(fields: LoginFields) {
    if (submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/partner/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ login_name: fields.login_name.trim(), password: fields.password }),
      });
      await readPartnerResponse(response);
      router.replace("/workbench");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "登录失败，请稍后重试");
    } finally {
      setSubmitting(false);
    }
  }

  return <div className="site-shell login-shell public-portal">
    <main className="public-auth-area"><div className="public-auth-card"><PortalAuthArt /><div className="public-auth-form"><h1>合作商登录</h1><p>使用汉尧碳科合作商平台账号登录</p>
      <Form<LoginFields> className="login-form" initValues={{ login_name: "", password: "" }} onSubmit={login} trigger="blur" noValidate>
        <Form.Input field="login_name" label="登录账号" size="large" autoComplete="username" maxLength={100}
          placeholder="请输入登录账号" disabled={submitting} rules={[{ required: true, whitespace: true, message: "请输入登录账号" }]} />
        <Form.Input field="password" label="登录密码" size="large" type="password" autoComplete="current-password"
          placeholder="请输入登录密码" disabled={submitting} rules={[{ required: true, message: "请输入登录密码" }]} />
        {error && <Banner type="danger" fullMode={false} closeIcon={null} description={error} />}
        <Button htmlType="submit" className="partner-submit-button" theme="solid" size="large" block loading={submitting} disabled={submitting}>登录工作台</Button>
      </Form>
      <div className="login-help">忘记密码？<Link href="/forgot-password">通过邮箱找回</Link></div>
      <div className="login-help">已由企业管理员创建成员账号？<Link href="/member-activation">成员激活</Link></div>
      <div className="login-help">尚未注册？<Link href="/register">注册合作商账号</Link></div><Link href="/" className="back-link center-link"><IconArrowLeft size="small"/> 返回首页</Link>
    </div></div></main>
    <PortalFooter />
  </div>;
}
