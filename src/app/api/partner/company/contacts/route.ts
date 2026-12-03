import { partnerSessionRequest } from "@/lib/partner-session";
export async function GET(request: Request) {
  return partnerSessionRequest(request,"partner/company/contacts","GET");
}
export async function POST(request: Request) {
  return partnerSessionRequest(request,"partner/company/contacts","POST");
}
