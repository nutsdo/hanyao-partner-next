import { NextResponse } from "next/server";
import { partnerSessionRequest, clearPartnerSession } from "@/lib/partner-session";

export async function POST(request: Request): Promise<Response> {
  const result = await partnerSessionRequest(request, "partner/me/password", "POST");
  if (result.status !== 200) return result;
  // Password-bound JWTs are revoked by IAM. Clear the httpOnly cookie now.
  const response = NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
  clearPartnerSession(response);
  return response;
}
