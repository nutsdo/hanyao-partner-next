import { NextResponse } from "next/server";
import { sameOriginRequest } from "@/lib/iam-client";

import { clearPartnerSession } from "@/lib/partner-session";

export async function POST(request: Request): Promise<Response> {
  if (!sameOriginRequest(request)) return NextResponse.json({ message: "请求来源无效" }, { status: 403 });
  const response = NextResponse.json({ ok: true });
  clearPartnerSession(response);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
