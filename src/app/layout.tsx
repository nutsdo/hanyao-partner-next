import type { Metadata } from "next";
import { SemiProvider } from "@/components/semi-provider";
import { PortalHeader } from "@/components/portal-header";
import "@douyinfe/semi-ui/dist/css/semi.min.css";
import "./globals.css";
import "./portal.css";

export const metadata: Metadata = {
  title: "汉尧碳科 · 合作商协作平台",
  description: "汉尧碳科采购招标公告与合作商协作平台",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        <SemiProvider>
          <PortalHeader />
          {children}
        </SemiProvider>
      </body>
    </html>
  );
}
