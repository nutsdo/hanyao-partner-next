import { partnerSessionRequest } from "@/lib/partner-session";
export async function POST(request: Request, context:{params:Promise<{id:string}>}) {
  const {id}=await context.params;
  if(!/^[1-9][0-9]*$/.test(id))return Response.json({message:"联系人编号无效"},{status:400});
  return partnerSessionRequest(request,`partner/company/contacts/${id}/remove`,"POST");
}
