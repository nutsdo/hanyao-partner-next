import { partnerSessionRequest } from "@/lib/partner-session";

export async function GET(request: Request): Promise<Response> {
  return partnerSessionRequest(request, "partner/awards/notices", "GET");
}
