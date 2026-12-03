"use client";

import { IconArrowRight, IconChevronDown, IconUserStroked } from "@douyinfe/semi-icons";
import { Button, Dropdown, Toast } from "@douyinfe/semi-ui";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { PortalProfile } from "@/lib/iam-client";
import { readPartnerResponse } from "@/lib/partner-response.mjs";
import { portalCurrent, portalSections } from "@/lib/portal-navigation";

export function PortalHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [loginName, setLoginName] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const inWorkspace = pathname === "/workbench" || pathname.startsWith("/workbench/");
  const sections = inWorkspace ? [{ href: "/", label: "返回门户" }, { href: "/login", label: "登录" }] : portalSections;

  useEffect(() => {
    if (loggingOut) return;
    const controller = new AbortController();

    async function loadAccount() {
      try {
        const response = await fetch("/api/partner/me", { cache: "no-store", signal: controller.signal });
        if (response.status === 401) {
          if (!controller.signal.aborted) setLoginName(null);
        } else if (response.ok) {
          const profile = await readPartnerResponse<PortalProfile>(response);
          if (!controller.signal.aborted) setLoginName(profile?.login_name || null);
        }
      } catch {
        // Keep the current account available during a temporary connection failure.
      }
    }

    void loadAccount();
    return () => controller.abort();
  }, [pathname, loggingOut]);

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      const response = await fetch("/api/partner/auth/logout", { method: "POST" });
      await readPartnerResponse(response);
      setLoginName(null);
      router.replace("/login");
      router.refresh();
    } catch {
      Toast.error("退出登录失败，请稍后重试");
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <header className={inWorkspace ? "site-header workspace-header" : "site-header public-header"}>
      <Link href="/" className="brand">
        <span className="brand-mark">汉</span>
        <span>汉尧碳科<span className="brand-caption">{inWorkspace ? "合作商工作台" : "招标采购门户"}</span></span>
      </Link>
      <nav aria-label="站点导航" className={inWorkspace ? "site-nav workspace-header-nav" : "site-nav portal-nav"}>
        {sections.map(({ href, label }) => href === "/login" && loginName ? (
          <Dropdown
            key={href}
            trigger="click"
            position="bottomRight"
            clickToHide
            menu={[
              { node: "item", name: "进入工作台", onClick: () => router.push("/workbench") },
              { node: "item", name: "修改密码", onClick: () => router.push("/workbench/account") },
              { node: "item", name: "退出登录", onClick: () => void logout(), disabled: loggingOut },
            ]}
          >
            <Button
              htmlType="button"
              type={inWorkspace ? "tertiary" : "primary"}
              theme={inWorkspace ? "outline" : "borderless"}
              icon={inWorkspace ? <IconUserStroked /> : undefined}
              className={inWorkspace ? "workspace-account" : "nav-login nav-account"}
              title={loginName}
              aria-current={portalCurrent(pathname, "/workbench")}
            >
              <span className="nav-account-name">{loginName}</span>
              <IconChevronDown size="small" />
            </Button>
          </Dropdown>
        ) : (
          <Link
            key={href}
            href={href}
            className={href === "/login" ? "nav-login" : undefined}
            aria-current={portalCurrent(pathname, href)}
          >
            {label}
            {href === "/login" && <IconArrowRight size="small" />}
          </Link>
        ))}
      </nav>
    </header>
  );
}
