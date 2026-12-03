"use client";

import { useEffect, useState } from "react";
import { WorkbenchImagePreview } from "@/components/workbench-image-preview";
import { LoadingState } from "@/components/loading-state";
import { Banner, Button, Image, Modal, Typography } from "@douyinfe/semi-ui";
import { IconDownload, IconEyeOpened, IconFile } from "@douyinfe/semi-icons";

export function attachmentKind(name: string, mime?: string): "image" | "pdf" | "file" {
  const type = mime?.split(";")[0].toLowerCase();
  if (type && type !== "application/octet-stream") {
    if (["image/jpeg", "image/png", "image/webp", "image/gif"].includes(type)) return "image";
    return type === "application/pdf" ? "pdf" : "file";
  }
  return /\.(jpe?g|png|webp|gif)$/i.test(name) ? "image" : /\.pdf$/i.test(name) ? "pdf" : "file";
}

export function WorkbenchAttachment({ name, url, mime, size, label, previewUrl, downloadUrl, download = true, detail }: {
  name: string; url: string; mime?: string; size?: number; label?: string;
  previewUrl?: string; downloadUrl?: string; download?: boolean; detail?: string;
}) {
  const kind = attachmentKind(name, mime);
  const [visible, setVisible] = useState(false);
  const src = previewUrl ?? (url.startsWith("blob:") ? url : url + (url.includes("?") ? "&" : "?") + "preview=1");
  const [pdfUrl,setPdfUrl] = useState("");
  const [pdfError,setPdfError] = useState("");
  const [attempt,setAttempt] = useState(0);
  useEffect(()=>{
    if (!visible || kind !== "pdf") return;
    const controller=new AbortController();
    let objectUrl: string | undefined;
    setPdfUrl("");setPdfError("");
    if (src.startsWith("blob:")) {setPdfUrl(src);return;}
    void (async()=>{
      try {
        const response=await fetch(src,{cache:"no-store",signal:controller.signal});
        if(!response.ok) throw new Error("附件读取失败，请重试");
        const blob=await response.blob();
        if(await blob.slice(0,5).text()!=="%PDF-") throw new Error("附件不是有效的 PDF 文件");
        if(controller.signal.aborted)return;
        objectUrl=URL.createObjectURL(new Blob([blob],{type:"application/pdf"}));
        setPdfUrl(objectUrl);
      }catch(e){if(!controller.signal.aborted)setPdfError(e instanceof Error?e.message:"预览失败");}
    })();
    return ()=>{controller.abort();if(objectUrl)URL.revokeObjectURL(objectUrl);};
  },[visible,kind,src,attempt]);
  const extension = name.match(/\.([a-z0-9]{1,8})$/i)?.[1].toUpperCase();
  const format = kind === "pdf" ? "PDF" : kind === "image" ? (extension || "图片") : (extension || "文件");
  const sizeText = typeof size === "number" && Number.isFinite(size) && size >= 0 ? size >= 1048576 ? (size / 1048576).toFixed(2) + " MB" : Math.max(1, Math.round(size / 1024)) + " KB" : "";
  const icon = <span className="workbench-attachment-icon"><IconFile size="large"/><span>{format}</span></span>;
  const thumb = kind === "image" ? <Image src={src} alt={name} width="100%" height="100%" imgStyle={{objectFit:"contain"}} preview={false} fallback={icon}/> : icon;
  return <div className="workbench-attachment">
    {kind !== "file" ? <button type="button" className="workbench-attachment-thumb" aria-label={`预览 ${name}`} onClick={()=>setVisible(true)}>{thumb}<span className="workbench-attachment-eye"><IconEyeOpened/></span></button> : <div className="workbench-attachment-thumb">{thumb}</div>}
    <div className="workbench-attachment-info">
      {label && <Typography.Text type="secondary" size="small">{label}</Typography.Text>}
      <Typography.Text className="workbench-attachment-name" ellipsis={{showTooltip:true}} strong>{name}</Typography.Text>
      <Typography.Text type="secondary" size="small">{[format, sizeText, detail].filter(Boolean).join(" · ")}</Typography.Text>
      <div className="workbench-attachment-actions">
        {kind !== "file" && <Button size="small" theme="borderless" onClick={()=>setVisible(true)}>预览</Button>}
        {download && <a className="workbench-attachment-download" href={downloadUrl??url} download={name}><IconDownload/>下载</a>}
        {kind === "file" && <Typography.Text type="secondary" size="small">不支持在线预览</Typography.Text>}
      </div>
    </div>
    {visible && (kind === "image" ? <WorkbenchImagePreview src={src} title={name} onClose={()=>setVisible(false)}/> : <Modal visible title={name} onCancel={()=>setVisible(false)} footer={null} width="min(960px, calc(100vw - 32px))">{pdfError?<><Banner type="danger" description={pdfError}/><Button onClick={()=>setAttempt(n=>n+1)}>重试</Button></>:pdfUrl?<iframe className="qualification-pdf-preview" title={name} src={pdfUrl}/>:<LoadingState variant="page" message="正在读取 PDF…" />}</Modal>)}
  </div>;
}
