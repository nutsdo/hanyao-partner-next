"use client";

import { LoadingState } from "@/components/loading-state";

import { LinkButton } from "@/components/link-button";

import { IconChecklistStroked, IconHomeStroked, IconIdCardStroked, IconSettingStroked, IconFile } from "@douyinfe/semi-icons";
import { Banner, Nav, Typography } from "@douyinfe/semi-ui";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { PortalFooter } from "@/components/portal-footer";
import type { PortalProfile } from "@/lib/iam-client";
import { readPartnerResponse } from "@/lib/partner-response.mjs";
import { workbenchSelectedKey, workbenchMenuGroups, initialWorkbenchMenu, reconcileWorkbenchMenu, changeWorkbenchOpenKeys } from "@/lib/workbench-navigation";

export { readPartnerResponse };

const home = { itemKey: "/workbench", text: "工作台首页", icon: <IconHomeStroked /> };
const notices = { itemKey: "/workbench/notices", text: "招标公告", icon: <IconFile /> };
const messages = { itemKey: "/workbench/messages", text: "消息中心", icon: <IconFile /> };
const systemGroup = (canManageMembers:boolean) => ({ itemKey: "system", text: "系统管理", icon: <IconSettingStroked />, items: [...(canManageMembers?[{ itemKey: "/workbench/members", text: "成员管理" }]:[]),{ itemKey: "/workbench/account", text: "账号设置" }] });
const enterpriseGroup = (approved: boolean) => ({
  itemKey: "enterprise", text: "企业管理", icon: <IconIdCardStroked />,
  items: approved ? [
    { itemKey: "/workbench/company", text: "企业档案" },
    { itemKey: "/workbench/qualifications", text: "证书资质" },
    { itemKey: "/workbench/business", text: "合作业务" },
    { itemKey: "/workbench/performance", text: "历史业绩" },
    { itemKey: "/workbench/supply-materials", text: "供货目录" },
  ] : [{ itemKey: "/workbench/admission", text: "企业入驻" }],
});
const contractsGroup = { itemKey: "contracts", text: "合同与履约", icon: <IconFile />, items: [{itemKey:"/workbench/contracts",text:"合同管理"}] };
const tenderGroup = {
  itemKey: "tender", text: "招投标管理", icon: <IconChecklistStroked />,
  items: [notices,
    { itemKey: "/workbench/registrations", text: "我的报名" },
    { itemKey: "/workbench/bids", text: "我的投标" },
    { itemKey: "/workbench/awards", text: "中标管理" },
    { itemKey: "/workbench/projects", text: "我的项目" },
  ],
};

const WorkbenchProfile = createContext<{
  profile: PortalProfile | null;
  loading: boolean;
  error: string;
  approved: boolean;
  canApply: boolean;
  markSubmitted: (enterpriseName: string) => void;
  refreshProfile: () => void;
} | null>(null);

export function useWorkbenchProfile() {
  const context = useContext(WorkbenchProfile);
  if (!context) throw new Error("Workbench profile requires WorkbenchShell");
  return context;
}

export function WorkbenchShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [profile, setProfile] = useState<PortalProfile | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/partner/me", { cache: "no-store", signal: controller.signal });
        if (response.status === 401) {
          if (!controller.signal.aborted) {
            setProfile(null);
            router.replace("/login");
          }
          return;
        }
        const data = await readPartnerResponse<PortalProfile>(response);
        if (!controller.signal.aborted) {
          setProfile(data);
          setError("");
          setLoading(false);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : "加载账号信息失败");
          setLoading(false);
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [pathname, router, revision]);

  const approved = profile?.registration_status === "APPROVED" && Number(profile.supplier_id) > 0;
  const canApply = ["DRAFT", "NOT_APPLIED", "REJECTED"].includes(profile?.registration_status || "");
  const approvedOnly = !["/workbench", "/workbench/admission", "/workbench/notices", "/workbench/account"].some(href => pathname === href || href !== "/workbench" && pathname.startsWith(href + "/"));
  const selected = workbenchSelectedKey(pathname);
  const canManageMembers = approved && profile?.role === "ADMIN";
  const items = useMemo(() => [home, enterpriseGroup(approved), ...(approved ? [tenderGroup, contractsGroup, messages] : [notices]), systemGroup(canManageMembers)], [approved, canManageMembers]);
  const { available, parent } = workbenchMenuGroups(items, selected);
  const [menuState, setMenuState] = useState(() => initialWorkbenchMenu(selected, parent));
  const currentMenu = reconcileWorkbenchMenu(menuState, selected, parent, available);
  // Reconcile before rendering Nav, so direct links and asynchronous profile changes
  // select and expand the visible parent without resetting manual expansion.
  if (currentMenu !== menuState) setMenuState(currentMenu);

  function markSubmitted(enterpriseName: string) {
    setLoading(true);
    setProfile(current => current && { ...current, enterprise_name: enterpriseName, registration_status: "PENDING_REVIEW" });
    setRevision(value => value + 1);
  }

  return (
    <WorkbenchProfile.Provider value={{ profile, loading, error, approved, canApply, markSubmitted, refreshProfile:()=>setRevision(value=>value+1) }}>
      <div className="site-shell workspace-shell">
        <div className="workspace-frame">
          <aside className="workspace-sidebar" aria-label="合作商工作台导航">
            <Nav selectedKeys={[selected]} openKeys={currentMenu.openKeys}
              onOpenChange={({ openKeys }) => {
                if (openKeys) setMenuState(state => changeWorkbenchOpenKeys(state, openKeys, available));
              }}
              items={items}
              onClick={({ itemKey }) => {
                if (typeof itemKey === "string" && itemKey.startsWith("/workbench")) router.push(itemKey);
              }}
            />
          </aside>
          <div className="workspace-canvas">{approvedOnly && !approved ?
            <main className="workspace-content">{loading ? <div className="workspace-panel workspace-loading"><LoadingState message="正在加载…" variant="page" /></div> :
              <Banner type={error?"danger":"info"} fullMode={false} description={error || <span>完成企业入驻审核后可使用此功能。 <LinkButton href="/workbench/admission" theme="borderless">查看入驻进度</LinkButton></span>}/>}</main> : children}</div>
        </div>
        <PortalFooter />
      </div>
    </WorkbenchProfile.Provider>
  );
}

export function WorkspaceLayout({ title, subtitle, breadcrumb, actions, children }: {
  title: string;
  subtitle?: string;
  breadcrumb?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="workspace-content">
      <div className="workspace-page-crumb">{breadcrumb || (title === "工作台首页" ? title : `工作台首页 / ${title.replace(" · ", " / ")}`)}</div>
      <div className="workspace-page-heading">
        <div>
        <Typography.Title heading={1}>{title}</Typography.Title>
        {subtitle && <Typography.Text type="secondary">{subtitle}</Typography.Text>}
        </div>
        {actions}
      </div>
      {children}
    </main>
  );
}
