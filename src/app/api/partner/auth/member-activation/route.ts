import { iamRequest, jsonResponse, sameOriginRequest } from "@/lib/iam-client";

export async function POST(request: Request): Promise<Response> {
  if (!sameOriginRequest(request)) return jsonResponse({ message: "请求来源无效" }, 403);
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return jsonResponse({ message: "请求参数无效" }, 400);
  const { email, email_code, password } = body as Record<string, unknown>;
  if (typeof email !== "string" || typeof email_code !== "string" || typeof password !== "string")
    return jsonResponse({ message: "请填写邮箱、验证码和新密码" }, 400);
  const result = await iamRequest("partner/auth/member-activation", { method: "POST", body: { email, email_code, password } });
  return jsonResponse(result.body, result.status);
}
