import { NextResponse } from "next/server";
import { partnerSessionRequest } from "@/lib/partner-session";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await params;
  if (!/^[1-9][0-9]*$/.test(id)) return NextResponse.json({ message: "资质编号无效" }, { status: 400 });
  return partnerSessionRequest(request, `partner/qualifications/${id}/resubmit`, "POST");
}
