"use client";

import { useEffect, useState } from "react";
import { WorkbenchImagePreview } from "@/components/workbench-image-preview";
import { IconEyeOpened, IconFile } from "@douyinfe/semi-icons";
import { Button, Image, Modal, Typography } from "@douyinfe/semi-ui";

import { WorkbenchAttachment } from "@/components/workbench-attachment";
import { LoadingState } from "@/components/loading-state";

type PreviewFile = { id: string; url: string; name: string; format: "image" | "pdf" | "file"; mime: string; size: number };

export function AdmissionFilePreview({ fileId, localFile, finance = false, download = false, row = false, label, streamUrl }: { fileId?: string; localFile?: File; finance?: boolean; download?: boolean; row?: boolean; label?: string; streamUrl?: string }) {
  const [file, setFile] = useState<PreviewFile | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setFile(null);
    setError("");
    setVisible(false);
    if (!fileId) return;
    const controller = new AbortController();
    let objectUrl: string | undefined;

    async function load() {
      try {
        let blob: Blob;
        let name = "入驻附件";
        if (localFile) {
          blob = localFile;
          name = localFile.name;
        } else {
          const response = await fetch(streamUrl ?? (finance ? `/api/partner/company/finance/files/${fileId}/stream` : `/api/partner/admission/files/${fileId}/stream`), {
            cache: "no-store", signal: controller.signal,
          });
          if (!response.ok) throw new Error("附件读取失败");
          blob = await response.blob();
          const disposition = response.headers.get("content-disposition");
          const encoded = disposition?.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
          const plain = disposition?.match(/filename="?([^";]+)"?/i)?.[1];
          if (plain) name = plain;
          if (encoded) {
            try { name = decodeURIComponent(encoded); } catch { /* retain generic name */ }
          }
        }
        if (controller.signal.aborted) return;
        const mime = blob.type.split(";")[0].toLowerCase();
        const format = mime === "application/pdf" ? "pdf" : ["image/jpeg", "image/png", "image/webp"].includes(mime) ? "image" : null;
        if (!blob.size) throw new Error("附件内容为空");
        objectUrl = URL.createObjectURL(blob);
        setFile({ id: fileId!, url: objectUrl, name, format: format || "file", mime, size: blob.size });
      } catch (e) {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "附件读取失败");
      }
    }

    void load();
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [fileId, localFile, attempt, finance, streamUrl]);

  if (!fileId) return null;
  const current = file?.id === fileId ? file : null;
  if (!current) return <div className="admission-preview-pending">
    {error ? <><Typography.Text type="danger" size="small">{error}</Typography.Text><Button size="small" theme="borderless" onClick={() => setAttempt(n => n + 1)}>重试</Button></> :
      <LoadingState variant="compact" message="正在读取附件…" />}
  </div>;
  if (row || current.format === "file") return <WorkbenchAttachment key={current.id} name={current.name} url={current.url} mime={current.mime} size={current.size} label={label} download={download}/>;
  return <div className="admission-file-preview">
    <button type="button" className="admission-preview-thumbnail" aria-label={`预览 ${current.name}`} onClick={() => setVisible(true)}>
      {current.format === "image" ? <Image src={current.url} alt={current.name} width="100%" height="100%" imgStyle={{objectFit:"contain"}} preview={false}
        fallback={<Typography.Text type="secondary">图片加载失败</Typography.Text>} /> :
        <div className="admission-preview-pdf"><IconFile size="extra-large"/><span>PDF 文件</span></div>}
      <span className="admission-preview-hint"><IconEyeOpened/>预览</span>
    </button>
    <Typography.Text className="admission-preview-name" ellipsis={{showTooltip:true}} size="small">{current.name}</Typography.Text>
    {download && <a href={current.url} download={current.name}>下载</a>}
    {visible && (current.format === "image" ?
      <WorkbenchImagePreview src={current.url} title={current.name} onClose={() => setVisible(false)} /> :
      <Modal visible title={current.name} onCancel={() => setVisible(false)} footer={null} width="min(960px, calc(100vw - 32px))">
        <iframe className="qualification-pdf-preview" title={current.name} src={current.url} />
      </Modal>)}
  </div>;
}
