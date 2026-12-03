import { NextResponse } from "next/server";
import { iamRequest, sameOriginRequest } from "@/lib/iam-client";

import { setAccessCookie, setRefreshCookie } from "@/lib/partner-session";
import { accessPayload } from "@/lib/partner-session-core.mjs";

export async function POST(request: Request): Promise<Response> {
  if (!sameOriginRequest(request)) return NextResponse.json({ message: "请求来源无效" }, { status: 403 });
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ message: "账号或密码不能为空" }, { status: 400 });
  }
  const result = await iamRequest("partner/auth/login", { method: "POST", body });
  if (result.status !== 200) {
    return NextResponse.json(result.body, { status: result.status });
  }
  const payload = result.body as { access_token: string; expires_in: number; refresh_token: string; refresh_expires_in: number };
  if (!accessPayload(payload) || typeof payload.refresh_token !== "string" || !payload.refresh_token ||
      !Number.isFinite(payload.refresh_expires_in) || payload.refresh_expires_in <= 0) {
    return NextResponse.json({ message: "认证服务器响应无效" }, { status: 502 });
  }
  const response = NextResponse.json({ ok: true });
  setAccessCookie(response, payload.access_token, payload.expires_in);
  setRefreshCookie(response, payload.refresh_token, payload.refresh_expires_in);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
