import { NextResponse } from "next/server";
import { partnerStreamRequest } from "@/lib/partner-session";

export async function GET(request:Request,context:{params:Promise<{id:string;versionId:string;itemId:string;attachmentId:string}>}):Promise<Response>{
 const {id,versionId,itemId,attachmentId}=await context.params;
 if(![id,versionId,itemId,attachmentId].every(value=>/^[1-9][0-9]*$/.test(value)))return NextResponse.json({message:"采购清单附件编号无效"},{status:400});
 return partnerStreamRequest(request,`partner/tender-rounds/${id}/purchase-list/${versionId}/items/${itemId}/attachments/${attachmentId}/stream`);
}
