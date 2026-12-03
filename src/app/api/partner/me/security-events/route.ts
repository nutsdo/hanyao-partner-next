import { partnerSessionRequest } from "@/lib/partner-session";
export async function GET(request:Request){
 const incoming=new URL(request.url).searchParams;
 const query=new URLSearchParams();
 for(const key of ["page","limit"]){
  const value=incoming.get(key);
  if(value!==null){
   if(!/^[1-9][0-9]*$/.test(value)||Number(value)>(key==="page"?1000000:100))return Response.json({message:"分页参数无效"},{status:400});
   query.set(key,value);
  }
 }
 return partnerSessionRequest(request,"partner/me/security-events?"+query.toString(),"GET");
}
