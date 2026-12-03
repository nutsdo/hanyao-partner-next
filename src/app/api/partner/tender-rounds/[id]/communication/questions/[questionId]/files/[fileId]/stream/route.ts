import { NextResponse } from "next/server";
import { partnerStreamRequest } from "@/lib/partner-session";
export async function GET(request:Request,context:{params:Promise<{id:string;questionId:string;fileId:string}>}):Promise<Response>{
 const {id,questionId,fileId}=await context.params;
 if(![id,questionId,fileId].every(value=>/^[1-9][0-9]*$/.test(value)))return NextResponse.json({message:"答疑附件编号无效"},{status:400});
 return partnerStreamRequest(request,`partner/tender-rounds/${id}/communication/questions/${questionId}/files/${fileId}/stream${new URL(request.url).searchParams.get("preview")==="1"?"?preview=1":""}`);
}
