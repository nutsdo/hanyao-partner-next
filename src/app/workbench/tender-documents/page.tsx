"use client";

import { LoadingState } from "@/components/loading-state";

import { LinkButton } from "@/components/link-button";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { WorkspaceLayout } from "@/components/workspace-layout";
import { ProjectDocuments } from "@/components/project-documents";

function DocumentsRoute() {
  const search = useSearchParams();
  const roundID = search.get("round_id") || "";
  return <WorkspaceLayout title="招标文件" actions={<LinkButton href={/^[1-9][0-9]*$/.test(roundID) ? `/workbench/projects/${roundID}` : "/workbench/projects"}>返回项目</LinkButton>}><ProjectDocuments key={roundID} roundID={roundID} /></WorkspaceLayout>;
}
export default function TenderDocumentsPage() {
  return <Suspense fallback={<div className="workspace-content"><LoadingState message="正在加载招标文件…" variant="page" /></div>}><DocumentsRoute /></Suspense>;
}
