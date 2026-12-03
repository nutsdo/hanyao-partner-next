import { NextResponse } from "next/server";
import { sameOriginRequest } from "@/lib/iam-client";

import { getPartnerSession, applyPartnerSession, sessionFailure } from "@/lib/partner-session";

/** Stream multipart data without exposing IAM's internal address or forwarding employee credentials. */
export async function POST(request: Request): Promise<Response> {
  if (!sameOriginRequest(request)) {
    return NextResponse.json({ message: "请求来源无效" }, { status: 403 });
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.startsWith("multipart/form-data;")) {
    return NextResponse.json({ message: "仅支持文件表单上传" }, { status: 415 });
  }
  const baseUrl = process.env.IAM_API_INTERNAL_URL;
  if (!baseUrl) return NextResponse.json({ message: "后端服务地址尚未配置" }, { status: 503 });

  // Refresh before consuming the stream; never replay a multipart upload.
  const session = await getPartnerSession();
  if (!session.token) return sessionFailure(session);
  try {
    const endpoint = new URL("partner/uploads/local", baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`);
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.token}`,
        "Content-Type": contentType,
        Accept: "application/json",
      },
      body: request.body,
      duplex: "half",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(120000),
    } as RequestInit & { duplex: "half" });
    const body: unknown = await response.json().catch(() => ({ message: "上传服务响应格式无效" }));
    const result = NextResponse.json(body, { status: response.status });
    return applyPartnerSession(result, session);
  } catch {
    return applyPartnerSession(NextResponse.json({ message: "暂时无法连接上传服务，请重试" }, { status: 502 }), session);
  }
}
