import { NextResponse } from "next/server";
import { partnerSessionRequest } from "@/lib/partner-session";

type Context = { params: Promise<{ id: string }> };
async function forward(request: Request, context: Context, method: "GET" | "POST"): Promise<Response> {
  const { id } = await context.params;
  if (!/^[1-9][0-9]*$/.test(id)) return NextResponse.json({ message: "招标轮次编号无效" }, { status: 400 });
  return partnerSessionRequest(request, `partner/tender-rounds/${id}/publicity-objections`, method);
}
export const GET = (request: Request, context: Context) => forward(request, context, "GET");
export const POST = (request: Request, context: Context) => forward(request, context, "POST");
