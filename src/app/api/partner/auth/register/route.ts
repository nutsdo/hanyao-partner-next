import { iamRequest, jsonResponse, sameOriginRequest } from "@/lib/iam-client";

export async function POST(request: Request): Promise<Response> {
  if (!sameOriginRequest(request)) return jsonResponse({ message: "请求来源无效" }, 403);
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return jsonResponse({ message: "请填写完整的注册信息" }, 400);
  }
  const result = await iamRequest("partner/auth/register", { method: "POST", body });
  return jsonResponse(result.body, result.status);
}
