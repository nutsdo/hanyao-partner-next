import { partnerSessionRequest } from "@/lib/partner-session";

export async function POST(request: Request): Promise<Response> {
  return partnerSessionRequest(request, "partner/qualifications/submit-new", "POST");
}
