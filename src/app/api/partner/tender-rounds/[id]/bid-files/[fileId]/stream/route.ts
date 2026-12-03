import { NextResponse } from "next/server";
import { partnerStreamRequest } from "@/lib/partner-session";

export async function GET(request: Request, context: { params: Promise<{ id: string; fileId: string }> }): Promise<Response> {
  const { id, fileId } = await context.params;
  if (!/^[1-9][0-9]*$/.test(id) || !/^[1-9][0-9]*$/.test(fileId)) return NextResponse.json({ message: "投标附件编号无效" }, { status: 400 });
  return partnerStreamRequest(request, `partner/tender-rounds/${id}/bid-files/${fileId}/stream`);
}
