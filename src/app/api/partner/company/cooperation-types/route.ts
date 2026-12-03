import { partnerSessionRequest } from "@/lib/partner-session";
export async function GET(request: Request) {
  return partnerSessionRequest(request,"partner/company/cooperation-types","GET");
}
