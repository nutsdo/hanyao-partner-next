import { readPartnerResponse } from "@/lib/partner-response.mjs";

type UploadPreparation = {
  provider: "local" | "aliyun-oss";
  file_id: number;
  upload_url: string;
  upload_token: string;
  form_data: Record<string, string>;
};


export async function uploadCertificate(file: File) {
  const prepareResponse = await fetch("/api/partner/uploads/prepare", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: file.name, content_type: file.type, file_size: file.size }),
  });
  const prepared = await readPartnerResponse<UploadPreparation>(prepareResponse);
  const data = new FormData();

  if (prepared.provider === "local") {
    data.append("files", file, file.name);
    data.append("file_id", String(prepared.file_id));
    data.append("upload_token", prepared.upload_token);
    const response = await fetch("/api/partner/uploads/local", { method: "POST", body: data });
    return (await readPartnerResponse<{ file_id: number }>(response)).file_id;
  }

  if (prepared.provider !== "aliyun-oss") throw new Error("当前文件存储方式暂不支持");
  const target = new URL(prepared.upload_url);
  if (target.protocol !== "https:") throw new Error("文件存储上传地址必须使用 HTTPS");
  Object.entries(prepared.form_data).forEach(([key, value]) => data.append(key, value));
  data.append("file", file, file.name);
  const uploaded = await fetch(target, { method: "POST", body: data, redirect: "error" });
  if (!uploaded.ok) throw new Error("对象存储上传失败，请重试");
  const confirmed = await fetch("/api/partner/uploads/complete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ file_id: prepared.file_id, upload_token: prepared.upload_token }),
  });
  return (await readPartnerResponse<{ file_id: number }>(confirmed)).file_id;
}

