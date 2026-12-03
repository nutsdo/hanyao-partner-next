"use client";

import { useParams } from "next/navigation";
import { WorkspaceLayout } from "@/components/workspace-layout";
import { LinkButton } from "@/components/link-button";
import { AwardNoticeContent } from "@/components/project-award-notice";

export default function AwardNoticePage() {
  const params = useParams<{ id: string }>();
  return <WorkspaceLayout title="中标管理 · 通知书详情 / 签收" subtitle="查看正式中标通知书并办理签收。" actions={<LinkButton href="/workbench/awards" theme="outline">返回中标管理</LinkButton>}><section className="workspace-panel"><AwardNoticeContent key={params.id} id={params.id} embedded /></section></WorkspaceLayout>;
}
