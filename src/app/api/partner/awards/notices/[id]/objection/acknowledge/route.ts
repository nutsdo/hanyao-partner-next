import { NextResponse } from "next/server";
import { partnerSessionRequest } from "@/lib/partner-session";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await context.params;
  if (!/^[1-9][0-9]*$/.test(id)) return NextResponse.json({ message: "通知书编号无效" }, { status: 400 });
  return partnerSessionRequest(request, `partner/awards/notices/${id}/objection/acknowledge`, "POST");
}
