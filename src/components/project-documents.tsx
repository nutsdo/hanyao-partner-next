"use client";

import { LoadingState } from "@/components/loading-state";

import { WorkbenchAttachment } from "@/components/workbench-attachment";


import { Banner, Empty, Table, Tag, Typography } from "@douyinfe/semi-ui";
import { useEffect, useState } from "react";
import { readPartnerResponse } from "@/components/workspace-layout";
import type { PortalTenderDocument } from "@/lib/iam-client";
import { bidTypeName } from "@/lib/classified-bid";
import { documentTypeText } from "@/lib/partner-display";

export function ProjectDocuments({ roundID }: { roundID: string }) {
  const [documents, setDocuments] = useState<PortalTenderDocument[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const validRoundID = /^[1-9][0-9]*$/.test(roundID);
  useEffect(() => {
    if (!validRoundID) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(`/api/partner/tender-rounds/${roundID}/documents`, { cache: "no-store", signal: controller.signal });
        const result = await readPartnerResponse<{ items: PortalTenderDocument[] }>(response);
        if (!controller.signal.aborted) setDocuments(result.items ?? []);
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "招标文件读取失败");
      } finally { if (!controller.signal.aborted) setLoading(false); }
    })();
    return () => controller.abort();
  }, [roundID, validRoundID]);
  if (!validRoundID) return <Banner type="danger" fullMode={false} description="项目编号无效，请返回我的项目重新选择。" />;
  if (loading) return <LoadingState message="正在读取招标文件…" />;
  if (error) return <Banner type="danger" fullMode={false} closeIcon={null} description={error} />;
  return <div className="workspace-project-panel">
    <div className="workspace-toolbar"><Typography.Title heading={3}>招标文件</Typography.Title><Typography.Text type="secondary">共 {documents.length} 份</Typography.Text></div>
    <Table<PortalTenderDocument> rowKey="tender_document_id" dataSource={documents} pagination={false}
      empty={<Empty title="暂无可下载的招标文件" />} columns={[
        { title: "文件名称", render: (_, file) => <WorkbenchAttachment name={file.file_name} label={file.title} mime={file.mime_type} size={file.file_size} url={`/api/partner/tender-rounds/${roundID}/documents/${file.tender_document_id}/stream`}/> },
        { title: "类型", render: (_, file) => documentTypeText(file.document_type) },
        { title: "适用标书", render: (_, file) => !file.bid_type || file.bid_type === "ALL" ? "全部标书" : bidTypeName(file.bid_type) },
        { title: "版本", render: (_, file) => <Tag>V{file.version_no}</Tag> },
        { title: "大小", render: (_, file) => `${(file.file_size / 1024 / 1024).toFixed(2)} MB` },

      ]} />
  </div>;
}
