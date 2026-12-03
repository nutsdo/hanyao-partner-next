import { NextResponse } from "next/server";
import { partnerSessionRequest } from "@/lib/partner-session";

export async function POST(request: Request, context: { params: Promise<{ id: string; revision_id: string }> }): Promise<Response> {
  const { id, revision_id } = await context.params;
  if (!/^[1-9][0-9]*$/.test(id) || !/^[1-9][0-9]*$/.test(revision_id))
    return NextResponse.json({ message: "通知书或版本编号无效" }, { status: 400 });
  return partnerSessionRequest(request, `partner/awards/notices/${id}/revisions/${revision_id}/receipt`, "POST");
}
