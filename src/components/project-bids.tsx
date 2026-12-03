"use client";

import { LoadingState } from "@/components/loading-state";
import { useEffect, useState } from "react";
import { Banner, Button, Empty } from "@douyinfe/semi-ui";
import { readPartnerResponse } from "@/components/workspace-layout";
import type { PortalBidHistory, PublicNotice } from "@/lib/iam-client";
import { ClassifiedBidPanel } from "@/components/classified-bid-panel";

type UploadPreparation = {
  provider: "local" | "aliyun-oss";
  file_id: number;
  upload_url: string;
  upload_token: string;
  form_data: Record<string, string>;
};
export async function uploadPortalFile(file: File): Promise<number> {
  const preparation = await readPartnerResponse<UploadPreparation>(await fetch("/api/partner/uploads/prepare", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: file.name, content_type: file.type || "application/octet-stream", file_size: file.size }),
  }));
  if (preparation.provider === "local") {
    const body = new FormData();
    body.append("files", file, file.name);
    body.append("file_id", String(preparation.file_id));
    body.append("upload_token", preparation.upload_token);
    const result = await readPartnerResponse<{ file_id: number }>(await fetch("/api/partner/uploads/local", { method: "POST", body }));
    return result.file_id;
  }
  if (preparation.provider !== "aliyun-oss") throw new Error("当前存储方式不支持上传附件");
  const target = new URL(preparation.upload_url);
  if (target.protocol !== "https:") throw new Error("文件存储地址必须使用 HTTPS");
  const body = new FormData();
  Object.entries(preparation.form_data).forEach(([key, value]) => body.append(key, value));
  body.append("file", file, file.name);
  const uploaded = await fetch(target, { method: "POST", body, redirect: "error" });
  if (!uploaded.ok) throw new Error("附件上传失败，请稍后重试");
  const completed = await readPartnerResponse<{ file_id: number }>(await fetch("/api/partner/uploads/complete", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ file_id: preparation.file_id, upload_token: preparation.upload_token }),
  }));
  return completed.file_id;
}

export function BidPanel({ roundID, onUpdated }: { roundID: string; onUpdated?: () => void }) {
  const [history, setHistory] = useState<PortalBidHistory | null>(null);
  const [notice, setNotice] = useState<PublicNotice | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setHistory(null); setNotice(null);
    void (async () => {
      if (!/^[1-9][0-9]*$/.test(roundID)) {
        if (active) { setError("招标轮次编号不正确"); setLoading(false); }
        return;
      }
      try {
        const [historyResponse, noticeResponse] = await Promise.all([
          fetch(`/api/partner/tender-rounds/${roundID}/bid-submissions`, { cache: "no-store" }),
          fetch(`/api/partner/notices/${roundID}`, { cache: "no-store" }),
        ]);
        const result = await readPartnerResponse<PortalBidHistory>(historyResponse);
        if (!active) return;
        if (!result.bid_rule_version || !result.sections?.length) {
          setError("本轮未编制有效分类标书规则，不能办理投标");
          return;
        }
        setHistory(result);
        if (noticeResponse.ok) {
          const current = await readPartnerResponse<PublicNotice>(noticeResponse);
          if (active) setNotice(current);
        }
      } catch (e) {
        if (active) { setHistory(null); setError(e instanceof Error ? e.message : "获取投标记录失败"); }
      } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [roundID, retry]);

  if (loading) return <LoadingState message="正在读取投标记录…" />;
  if (history && !error) return <ClassifiedBidPanel key={roundID} roundID={roundID} initial={history} notice={notice} uploadFile={uploadPortalFile} onUpdated={onUpdated} />;
  return <div className="workspace-project-panel">
    {error ? <Banner type="danger" closeIcon={null} description={error} /> : <Empty title="暂无分类投标记录" />}
    <Button onClick={() => setRetry(value => value + 1)} style={{ marginTop: 12 }}>重新加载</Button>
  </div>;
}
