import { iamRequest, jsonResponse, sameOriginRequest } from "@/lib/iam-client";

export async function POST(request: Request): Promise<Response> {
  if (!sameOriginRequest(request)) return jsonResponse({ message: "请求来源无效" }, 403);
  const body = await request.json().catch(() => null);
  if (typeof body?.email !== "string") return jsonResponse({ message: "请输入有效邮箱" }, 400);
  const result = await iamRequest("partner/auth/register/email-code", { method: "POST", body: { email: body.email } });
  return jsonResponse(result.body, result.status);
}
