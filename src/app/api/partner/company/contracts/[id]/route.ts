import { partnerSessionRequest } from "@/lib/partner-session";
export async function GET(request:Request,context:{params:Promise<{id:string}>}){
 const {id}=await context.params;
 if(!/^[1-9][0-9]*$/.test(id))return Response.json({message:"合同关联编号无效"},{status:400});
 return partnerSessionRequest(request,`partner/company/contracts/${id}`,"GET");
}
