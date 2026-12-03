import { partnerStreamRequest } from "@/lib/partner-session";
import { NextResponse } from "next/server";
export async function GET(request:Request,context:{params:Promise<{id:string}>}){
 const {id}=await context.params;
 if(!/^[1-9][0-9]*$/.test(id))return NextResponse.json({message:"附件编号无效"},{status:400});
 return partnerStreamRequest(request,`partner/company/finance/files/${id}/stream?preview=1`);
}
