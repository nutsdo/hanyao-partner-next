import { partnerSessionRequest } from "@/lib/partner-session";
export async function GET(request:Request):Promise<Response>{
 const input=new URL(request.url).searchParams;
 const params=new URLSearchParams();
 for(const key of ["page","limit","notice_type","read_status"]){const value=input.get(key);if(value)params.set(key,value);}
 return partnerSessionRequest(request,"partner/inbox?"+params,"GET");
}
