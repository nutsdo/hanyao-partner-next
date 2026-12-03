import { NextResponse } from "next/server";
import { partnerSessionRequest } from "@/lib/partner-session";

/** Supplier-only authenticated BFF, never a direct employee IAM request. */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await context.params;
  if (!/^[1-9][0-9]*$/.test(id)) {
    return NextResponse.json({ message: "资质编号无效" }, { status: 400 });
  }
  return partnerSessionRequest(request, `partner/qualifications/${id}/submit`, "POST", { allowEmptyBody: true });
}
