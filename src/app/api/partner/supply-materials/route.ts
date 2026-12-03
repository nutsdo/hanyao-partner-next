import { partnerSessionRequest } from "@/lib/partner-session";
export async function GET(request:Request){
 const input=new URL(request.url).searchParams,params=new URLSearchParams();
 for(const k of ["keyword","material_id","page","limit","status"]){const v=input.get(k);if(v!==null)params.set(k,v);}
 return partnerSessionRequest(request,"partner/supply-materials?"+params.toString(),"GET");
}
export async function POST(request:Request){return partnerSessionRequest(request,"partner/supply-materials","POST");}
