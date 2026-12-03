import { NextResponse } from "next/server";
import { partnerSessionRequest } from "@/lib/partner-session";
type Context = { params: Promise<{ id: string }> };
async function forward(request: Request, context: Context, method: "GET" | "POST"): Promise<Response> {
  const { id } = await context.params;
  if (!/^[1-9][0-9]*$/.test(id)) return NextResponse.json({ message: "通知书编号无效" }, { status: 400 });
  return partnerSessionRequest(request, `partner/awards/notices/${id}/final-acceptance`, method);
}
export const GET = (request: Request, context: Context) => forward(request, context, "GET");
export const POST = (request: Request, context: Context) => forward(request, context, "POST");
