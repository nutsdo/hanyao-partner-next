import { NextResponse } from "next/server";
import { partnerSessionRequest } from "@/lib/partner-session";
export async function DELETE(request:Request,context:{params:Promise<{id:string}>}){
 const {id}=await context.params,version=new URL(request.url).searchParams.get("row_version")||"";
 if(!/^[1-9][0-9]*$/.test(id)||!/^[1-9][0-9]*$/.test(version))return NextResponse.json({message:"供货目录编号或版本无效"},{status:400});
 return partnerSessionRequest(request,"partner/supply-materials/"+id+"?row_version="+version,"DELETE");
}
