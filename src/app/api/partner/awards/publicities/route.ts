import { iamRequest, jsonResponse } from "@/lib/iam-client";

export async function GET(): Promise<Response> {
  const result = await iamRequest("partner/awards/publicities");
  return jsonResponse(result.body, result.status);
}
