import { NextResponse } from "next/server";
import { partnerStreamRequest } from "@/lib/partner-session";
export async function GET(request:Request,context:{params:Promise<{id:string;noticeId:string;attachmentId:string}>}):Promise<Response>{
 const {id,noticeId,attachmentId}=await context.params;
 if(![id,noticeId,attachmentId].every(value=>/^[1-9][0-9]*$/.test(value)))return NextResponse.json({message:"公告附件编号无效"},{status:400});
 return partnerStreamRequest(request,`partner/tender-rounds/${id}/communication/notices/${noticeId}/attachments/${attachmentId}/stream${new URL(request.url).searchParams.get("preview")==="1"?"?preview=1":""}`);
}
