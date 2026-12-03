import { partnerSessionRequest } from "@/lib/partner-session";
export async function GET(request: Request): Promise<Response> {
  return partnerSessionRequest(request, "partner/tender-registrations", "GET");
}
export async function POST(request: Request): Promise<Response> {
  return partnerSessionRequest(request, "partner/tender-registrations", "POST");
}
