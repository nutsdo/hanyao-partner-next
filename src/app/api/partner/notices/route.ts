import { iamRequest, jsonResponse } from "@/lib/iam-client";

export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const page = Math.max(1, Math.min(10000, Number(params.get("page")) || 1));
  const limit = Math.max(1, Math.min(30, Number(params.get("limit")) || 10));
  const result = await iamRequest(`partner/notices?page=${page}&limit=${limit}`);
  return jsonResponse(result.body, result.status);
}
