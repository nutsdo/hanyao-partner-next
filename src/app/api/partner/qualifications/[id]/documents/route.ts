import { NextResponse } from "next/server";
import { partnerSessionRequest } from "@/lib/partner-session";

type RouteContext = { params: Promise<{ id: string }> };

async function forward(request: Request, context: RouteContext, method: "GET" | "POST"): Promise<Response> {
  const { id } = await context.params;
  if (!/^[1-9][0-9]*$/.test(id)) {
    return NextResponse.json({ message: "资质编号无效" }, { status: 400 });
  }
  return partnerSessionRequest(request, `partner/qualifications/${id}/documents`, method);
}

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  return forward(request, context, "GET");
}

export async function POST(request: Request, context: RouteContext): Promise<Response> {
  return forward(request, context, "POST");
}
