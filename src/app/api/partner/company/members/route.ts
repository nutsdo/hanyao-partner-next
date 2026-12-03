import { partnerSessionRequest } from "@/lib/partner-session";
export async function GET(request:Request){return partnerSessionRequest(request,"partner/company/members","GET");}
export async function POST(request:Request){return partnerSessionRequest(request,"partner/company/members","POST");}
