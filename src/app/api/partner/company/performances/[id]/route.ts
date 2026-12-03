import { partnerSessionRequest } from "@/lib/partner-session";
type Context={params:Promise<{id:string}>};
export async function GET(request: Request,context:Context) {
  const {id}=await context.params;
  if(!/^[1-9][0-9]*$/.test(id))return Response.json({message:"业务编号无效"},{status:400});
  return partnerSessionRequest(request,`partner/company/performances/${id}`,"GET");
}
export async function PUT(request: Request,context:Context) {
  const {id}=await context.params;
  if(!/^[1-9][0-9]*$/.test(id))return Response.json({message:"业务编号无效"},{status:400});
  return partnerSessionRequest(request,`partner/company/performances/${id}`,"PUT");
}
