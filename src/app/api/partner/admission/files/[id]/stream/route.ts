import { NextResponse } from "next/server";
import { partnerStreamRequest } from "@/lib/partner-session";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await context.params;
  if (!/^[1-9][0-9]*$/.test(id)) {
    return NextResponse.json({ message: "附件编号无效" }, { status: 400 });
  }
  const download = new URL(request.url).searchParams.get("download") === "1";
  return partnerStreamRequest(request, `partner/admission/files/${id}/stream${download ? "" : "?preview=1"}`);
}
