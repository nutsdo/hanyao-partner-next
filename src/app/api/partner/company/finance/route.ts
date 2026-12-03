import { partnerSessionRequest } from "@/lib/partner-session";
export async function GET(request:Request){return partnerSessionRequest(request,"partner/company/finance","GET");}
export async function PUT(request:Request){return partnerSessionRequest(request,"partner/company/finance","PUT");}
