import { iamRequest, jsonResponse, sameOriginRequest } from "@/lib/iam-client";

export async function POST(request: Request): Promise<Response> {
  if (!sameOriginRequest(request)) return jsonResponse({ message: "请求来源无效" }, 403);
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body) || typeof (body as { email?: unknown }).email !== "string")
    return jsonResponse({ message: "请输入有效邮箱" }, 400);
  const result = await iamRequest("partner/auth/member-activation/email-code", {
    method: "POST",
    body: { email: (body as { email: string }).email },
  });
  return jsonResponse(result.body, result.status);
}
