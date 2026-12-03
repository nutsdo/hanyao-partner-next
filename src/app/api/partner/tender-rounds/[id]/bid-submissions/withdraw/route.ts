import { NextResponse } from "next/server";
import { partnerSessionRequest } from "@/lib/partner-session";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await context.params;
  if (!/^[1-9][0-9]*$/.test(id)) return NextResponse.json({ message: "招标轮次编号无效" }, { status: 400 });
  return partnerSessionRequest(request, `partner/tender-rounds/${id}/bid-submissions/withdraw`, "POST");
}
