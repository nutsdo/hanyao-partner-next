import { NextResponse } from "next/server";
import { partnerStreamRequest } from "@/lib/partner-session";

export async function GET(request: Request, context: {
  params: Promise<{ id: string; documentId: string }>;
}): Promise<Response> {
  const { id, documentId } = await context.params;
  if (!/^[1-9][0-9]*$/.test(id) || !/^[1-9][0-9]*$/.test(documentId)) {
    return NextResponse.json({ message: "招标文件编号无效" }, { status: 400 });
  }
  const preview = new URL(request.url).searchParams.get("preview") === "1";
  return partnerStreamRequest(request, `partner/tender-rounds/${id}/documents/${documentId}/stream${preview?"?preview=1":""}`);
}
