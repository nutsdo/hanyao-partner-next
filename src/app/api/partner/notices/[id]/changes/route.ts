import { iamRequest, jsonResponse } from "@/lib/iam-client";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await context.params;
  if (!/^[1-9][0-9]*$/.test(id)) return jsonResponse({ message: "公告编号无效" }, 400);
  const result = await iamRequest(`partner/notices/${id}/changes`);
  return jsonResponse(result.body, result.status);
}
