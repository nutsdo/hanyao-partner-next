import type { AdmissionDetails, AdmissionDraft, AdmissionHistory } from "@/lib/partner-admission";

/** Only server Route Handlers import this file. Never expose IAM's internal URL to browsers. */
export const sessionCookie = "hanyao_partner_session";

export interface PublicNotice {
  round_no?: number;
  bid_rule_version?: number;
  bid_sections?: PortalBidSection[];
  opening_mode?: string;
  round_id: number;
  tender_id: number;
  tender_code: string;
  tender_name: string;
  notice_title?: string;
  notice_content?: string;
  lot_id: number;
  lot_name: string;
  procurement_category: string;
  published_at?: string | null;
  registration_deadline_at?: string | null;
  bid_deadline_at?: string | null;
}

export interface PortalProfile {
  account_id: number;
  login_name: string;
  real_name: string;
  account_status: string;
  phone?: string;
  last_login_at?: string;
  registration_status: string;
  enterprise_name: string;
  supplier_id?: number | null;
  role: string;
  email?: string;
  credit_code?: string;
  contact_name?: string;
  contact_phone?: string;
  admission_details?: AdmissionDetails | null;
  admission_draft?: AdmissionDraft | null;
  review_remark?: string;
  reviewed_at?: string;
  submitted_at?: string;
  review_history?: AdmissionHistory[] | null;
  tender_enabled?: boolean;
  admitted_cooperation_types?: string[] | null;
}

export async function iamRequest(
  path: string,
  options: { method?: "GET" | "POST" | "PUT" | "DELETE"; body?: unknown; token?: string } = {},
): Promise<{ status: number; body: unknown }> {
  const baseUrl = process.env.IAM_API_INTERNAL_URL;
  if (!baseUrl) return { status: 503, body: { message: "合作商服务暂不可用，请稍后重试" } };
  const url = new URL(path, baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`);
  try {
    const response = await fetch(url, {
      method: options.method ?? "GET",
      headers: {
        Accept: "application/json",
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
    const body: unknown = await response.json().catch(() => ({ message: "后端响应格式不正确" }));
    return { status: response.status, body };
  } catch {
    return { status: 502, body: { message: "暂时无法连接招标服务，请稍后再试" } };
  }
}

export function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** Reject cross-origin credential-changing requests. Browser sends Origin on POST. */
export { sameOriginRequest } from "./partner-origin.mjs";

export interface PublicNoticeChange {
  notice_id: number;
  notice_type: "CLARIFICATION" | "ADDENDUM" | "CORRECTION" | "EXTENSION";
  version_no: number;
  title: string;
  content: string;
  published_at?: string | null;
}

export interface PortalTenderDocument {
  bid_type?: "ALL" | "COMMERCIAL" | "TECHNICAL" | "PRICE";
  tender_document_id: number;
  round_id: number;
  file_name: string;
  file_size: number;
  mime_type: string;
  title: string;
  version_no: number;
  document_type: string;
}

export interface PortalBidFile {
  file_id: number;
  file_name: string;
  file_size: number;
  document_type: "TECHNICAL" | "COMMERCIAL" | "PRICE" | "OTHER";
}
export type PortalBidType = "COMMERCIAL" | "TECHNICAL" | "PRICE";
export interface PortalTechnicalResponse {
 product_id?:number;product_row_version?:number;
 brand_name?:string;model?:string;manufacturer?:string;origin?:string;
 response_attributes?:Record<string,string>;
 technical_deviation?:'NONE'|'POSITIVE'|'NEGATIVE'|'MIXED';
 deviation_description?:string;delivery_days?:number;warranty_months?:number;remark?:string;
}
export interface PortalPurchaseAttribute {code:string;name:string;data_type:string;value:string;unit?:string;display_value:string;required?:boolean;options?:{value:string;label:string;enabled:boolean}[];}
export interface PortalPurchaseRow {
  material_id?:number;
  attachment_snapshot?:{attachment_id:number;file_id:number;name:string;attachment_type:string;version?:string;file_size:number;mime_type:string}[];
  delivery_location?:string;required_delivery_date?:string;uom_precision?:number;brand_required?:boolean;model_required?:boolean;deviation_required?:boolean;attribute_snapshot?:PortalPurchaseAttribute[];
  attributes?:Record<string,string>;
  technical_requirements?:string;
  acceptance_requirements?:string;
  delivery_requirements?:string;
  item_id:number;
  sort_no:number;
  material_code:string;
  material_name:string;
  specification:string;
  unit:string;
  quantity:string;
}
export interface PortalPurchaseList {
  version_id:number;
  version_no:number;
  items:PortalPurchaseRow[];
}
export interface PortalQuoteTerms {
  tax_rate?:string|null;
  freight_included?:boolean|null;
  installation_included?:boolean|null;
}
export interface PortalBidQuote {
  lot_item_version_id?:number;
  items?:(PortalQuoteTerms & {item_id:number;unit_price:string;response?:PortalTechnicalResponse})[];
  lines?:(PortalPurchaseRow & PortalQuoteTerms & {unit_price:string;amount_cent:number;response?:PortalTechnicalResponse})[];
  currency: string;
  total_amount_cent: number;
  untaxed_amount_cent?: number | null;
  tax_amount_cent?: number | null;
}
export interface PortalBidSection {
  bid_type: PortalBidType;
  required: boolean;
  file_requirement?: string;
}
export interface PortalBidDraft {
  row_version: number;
  bid_rule_version: number;
  base_version_no: number;
  files: PortalBidFile[];
  quote?: PortalBidQuote | null;
  remark: string;
  updated_at: string;
}
export interface PortalBidHistory {
  unacknowledged_changes?:number;
  addendum_decision_pending?:boolean;
  addendum_resubmit_required?:boolean;
  addendum_original_invalid?:boolean;
  purchase_list?:PortalPurchaseList|null;
  round_status?: string;
  award_result?: { status: "WON" | "NOT_WON"; published_at: string };
  items: PortalBidSubmission[];
  bid_rule_version?: number;
  sections?: PortalBidSection[];
  draft?: PortalBidDraft | null;
  bid_start_at?: string | null;
  bid_deadline_at?: string | null;
  can_edit?: boolean;
  can_withdraw?: boolean;
}
export interface PortalBidSubmission {
  bid_rule_version?: number;
  quote?: PortalBidQuote | null;
  remark?: string;
  submission_id: number;
  round_id: number;
  version_no: number;
  status: "SUBMITTED" | "WITHDRAWN";
  submitted_at: string;
  withdrawn_at?: string;
  bid_deadline_at?: string;
  files: PortalBidFile[];
}

export interface PublicAwardAnnouncement {
  publicity_id: number;
  round_id: number;
  publicity_type: 'CANDIDATE' | 'RESULT';
  title: string;
  content: string;
  published_at: string;
  end_at?: string | null;
}
export interface PartnerAwardNotice {
  notice_id: number;
  round_id: number;
  notice_no: string;
  title: string;
  content: string;
  award_amount_cent: number;
  issued_at: string;
}

export interface PartnerAwardPDF {
  notice_id: number;
  status: 'UNSIGNED' | 'SIGNED';
  pdf_base64: string;
  pdf_sha256: string;
}
export interface PartnerAwardReceipt {
  notice_id: number;
  result: 'RECEIVED' | 'DISPUTED';
  remark: string;
  received_at: string;
}

export interface PartnerAwardDelivery {
  notice_id: number;
  status: 'SENT' | 'VIEWED';
  sent_at: string;
  viewed_at?: string;
}
export interface PartnerAwardObjection {
  notice_id: number;
  status: 'PENDING' | 'RESOLVED';
  supplier_reason: string;
  resolution?: 'ACCEPTED' | 'REJECTED';
  resolution_reason: string;
  supplier_acknowledged: boolean;
}

export interface PartnerAwardFinalAcceptance {
  notice_id: number;
  signed_sha256: string;
  accepted_at: string;
}

export interface PartnerAwardRevision {
  revision_id: number;
  version_no: number;
  notice_no: string;
  title: string;
  content: string;
  amount_cent: number;
  pdf_base64: string;
  pdf_sha256: string;
  sent_at: string;
  receipt_result?: 'RECEIVED' | 'DISPUTED';
  receipt_remark?: string;
  active_for_receipt: boolean;
  resolution?: 'ACCEPTED' | 'REJECTED';
  resolution_reason?: string;
  supplier_acknowledged: boolean;
  final_accepted: boolean;
}

export interface PartnerInboxItem {
 delivery_id:number;round_id:number;notice_id:number;tender_name:string;lot_name:string;title:string;notice_type:string;version_no:number;available_at:string;read_at?:string;acknowledged_at?:string;
}
export interface PartnerInboxResponse {items:PartnerInboxItem[];total:number;unread:number;}
