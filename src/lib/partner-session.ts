import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { iamRequest, sessionCookie, sameOriginRequest } from "@/lib/iam-client";
import { createSessionResolver } from "@/lib/partner-session-core.mjs";

export const refreshCookie = "hanyao_partner_refresh";
const cookieOptions = {
  httpOnly: true, secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const, path: "/",
};

export function setAccessCookie(response: NextResponse, token: string, expiresIn: number) {
  response.cookies.set(sessionCookie, token, { ...cookieOptions, maxAge: Math.min(7200, Math.floor(expiresIn)) });
}

export function setRefreshCookie(response: NextResponse, token: string, expiresIn: number) {
  response.cookies.set(refreshCookie, token, { ...cookieOptions, maxAge: Math.min(604800, Math.floor(expiresIn)) });
}

export function clearPartnerSession(response: NextResponse) {
  for (const name of [sessionCookie, refreshCookie]) {
    response.cookies.set(name, "", { ...cookieOptions, maxAge: 0 });
  }
}

type Session = { status: number; token?: string; expiresIn?: number };
const resolve = createSessionResolver((refresh: string) =>
  iamRequest("partner/auth/refresh", { method: "POST", body: { refresh_token: refresh } }));

export async function getPartnerSession(force = false): Promise<Session> {
  const jar = await cookies();
  return resolve(jar.get(sessionCookie)?.value, jar.get(refreshCookie)?.value, force);
}

export function applyPartnerSession(response: NextResponse, session: Session) {
  response.headers.set("Cache-Control", "private, no-store");
  if (response.status === 401 || session.status === 401) clearPartnerSession(response);
  else if (session.token && session.expiresIn) setAccessCookie(response, session.token, session.expiresIn);
  return response;
}

export function sessionFailure(session: Session) {
  return applyPartnerSession(NextResponse.json({
    message: session.status === 401 ? "登录已失效，请重新登录" : "暂时无法刷新登录状态，请稍后重试",
  }, { status: session.status }), session);
}

/** Supplier BFF routes never forward employee IAM cookies or employee JWTs. */
export async function partnerSessionRequest(
  request: Request,
  path: string,
  method: "GET" | "POST" | "PUT" | "DELETE",
  options: { allowEmptyBody?: boolean } = {},
): Promise<Response> {
  if (method !== "GET" && !sameOriginRequest(request)) {
    return NextResponse.json({ message: "请求来源无效" }, { status: 403 });
  }
  let body: unknown = undefined;
  if (method === "POST" || method === "PUT") {
    const raw = await request.text().catch(() => "");
    try {
      body = raw.trim() === "" && options.allowEmptyBody ? {} : JSON.parse(raw);
    } catch { body = null; }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ message: "请求参数格式无效" }, { status: 400 });
    }
  }
  let session = await getPartnerSession();
  if (!session.token) return sessionFailure(session);
  const send = (token: string) => iamRequest(path, { method, token, ...(method === "POST" || method === "PUT" ? { body } : {}) });
  let result = await send(session.token);
  // IAM authentication rejects expired access tokens before executing the handler.
  // Retry once only; never replay network failures or permission denials.
  if (result.status === 401 && !session.expiresIn) {
    session = await getPartnerSession(true);
    if (!session.token) return sessionFailure(session);
    result = await send(session.token);
  }
  return applyPartnerSession(NextResponse.json(result.body, { status: result.status }), session);
}

/** Stream private partner files through the BFF without exposing upstream URLs. */
export async function partnerStreamRequest(request: Request, path: string): Promise<Response> {
  const baseURL = process.env.IAM_API_INTERNAL_URL;
  if (!baseURL) return NextResponse.json({ message: "文件服务尚未配置" }, { status: 503 });
  const requestedRange = request.headers.get("range");
  if (requestedRange && !/^bytes=(?:\d+-\d*|-\d+)$/.test(requestedRange)) {
    return NextResponse.json({ message: "Range 参数无效" }, { status: 400 });
  }
  let session = await getPartnerSession();
  if (!session.token) return sessionFailure(session);
  const send = (token: string) => fetch(new URL(path, baseURL.endsWith("/") ? baseURL : `${baseURL}/`), {
    headers: {
      Authorization: `Bearer ${token}`,
      ...(requestedRange ? { Range: requestedRange } : {}),
      Accept: "application/octet-stream",
    },
    signal: request.signal, cache: "no-store", redirect: "error",
  });
  try {
    let upstream = await send(session.token);
    if (upstream.status === 401 && !session.expiresIn) {
      await upstream.body?.cancel();
      session = await getPartnerSession(true);
      if (!session.token) return sessionFailure(session);
      upstream = await send(session.token);
    }
    if (upstream.status !== 200 && upstream.status !== 206) {
      await upstream.body?.cancel();
      return applyPartnerSession(NextResponse.json({ message: upstream.status === 403 ? "无权获取此文件或文件暂不可用" : "文件获取失败" }, { status: upstream.status }), session);
    }
    if (!upstream.body) return applyPartnerSession(NextResponse.json({ message: "文件内容为空" }, { status: 502 }), session);
    const headers = new Headers({
      "Content-Type": upstream.headers.get("content-type") || "application/octet-stream",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox",
      "Content-Disposition": upstream.headers.get("content-disposition") || "attachment",
    });
    for (const key of ["content-length", "content-range", "accept-ranges"]) {
      const value = upstream.headers.get(key);
      if (value) headers.set(key, value);
    }
    return applyPartnerSession(new NextResponse(upstream.body, { status: upstream.status, headers }), session);
  } catch {
    return applyPartnerSession(NextResponse.json({ message: "暂时无法连接文件服务" }, { status: 502 }), session);
  }
}
