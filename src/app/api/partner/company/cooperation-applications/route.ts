import { partnerSessionRequest } from "@/lib/partner-session";
export async function GET(request: Request) {
  return partnerSessionRequest(request,"partner/company/cooperation-applications","GET");
}
export async function POST(request: Request) {
  return partnerSessionRequest(request,"partner/company/cooperation-applications","POST");
}
