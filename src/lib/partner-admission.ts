import { financeDefaults, validateFinance, type FinanceFields } from "./partner-finance";
import type { PortalProfile } from "@/lib/iam-client";

export type AdmissionMaterial = {
  kind: "QUALIFICATION" | "AUTHORIZATION";
  name: string;
  file_id: string;
  certificate_no?: string;
  valid_to?: string;
};
export type AdmissionDetails = {
  finance?: FinanceFields;
  legal_representative: string;
  enterprise_nature: string;
  registered_capital_cent: number;
  established_at: string;
  business_term: string;
  registered_address: string;
  business_scope: string;
  introduction: string;
  cooperation_types: string[];
  product_categories: string;
  main_products: string;
  business_model: string;
  contact_position: string;
  license_file_id: string;
  authorization_file_id: string;
  personal_photo_file_id: string;
  identity_card_file_id: string;
  is_legal_representative: boolean;
  materials: AdmissionMaterial[];
  commitment_confirmed: boolean;
};
export type AdmissionDraft = {
  enterprise_name: string;
  credit_code: string;
  contact_name: string;
  contact_phone: string;
  details: AdmissionDetails;
};
export type AdmissionHistory = { status: string; remark: string; reviewed_at?: string };
// Ownership classification for partner admission. Keep in sync with backend admission validation.
export const enterpriseNatures = [
  "国有企业",
  "私有企业",
  "集体企业",
  "外商投资企业",
  "港澳台投资企业",
  "其他企业",
];

export function enterpriseNatureOptions() {
  return enterpriseNatures.map(value => ({ label: value, value }));
}

export function isEnterpriseNature(value?: string) {
  return !!value && enterpriseNatures.includes(value);
}

export const cooperationTypes = [
  { value: "MATERIAL", label: "材料", description: "原材料、辅材及耗材" },
  { value: "EQUIPMENT", label: "设备", description: "设备、仪器及成套装置" },
  { value: "CONSTRUCTION", label: "施工", description: "工程施工及专业安装" },
  { value: "SERVICE", label: "服务", description: "设计、咨询、运维、检测等服务" },
];
export function cooperationTypeLabel(value: string) {
  return cooperationTypes.find(role => role.value === value)?.label || value;
}
export const emptyDetails: AdmissionDetails = {
  legal_representative: "", enterprise_nature: "", registered_capital_cent: 0,
  established_at: "", business_term: "长期", registered_address: "", business_scope: "",
  introduction: "", cooperation_types: [], product_categories: "", main_products: "", business_model: "",
  contact_position: "", license_file_id: "", authorization_file_id: "", personal_photo_file_id: "", identity_card_file_id: "", is_legal_representative: false, materials: [], commitment_confirmed: false,
};

export function capitalToCent(value: string): number | null {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value.trim())) return null;
  const [integer, decimal = ""] = value.trim().split(".");
  const amount = Number(integer) * 100 + Number(decimal.padEnd(2, "0"));
  return Number.isSafeInteger(amount) && amount >= 0 ? amount : null;
}
// Semi DatePicker exposes both the formatted text and the selected Date.
export function admissionDateValue(value: unknown, date?: unknown): string {
  const format = (input: unknown): string => {
    if (typeof input === "string") {
      const text = input.trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return "";
      const parsed = new Date(text + "T00:00:00Z");
      return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === text ? text : "";
    }
    if (input instanceof Date && Number.isFinite(input.getTime())) {
      return [String(input.getFullYear()).padStart(4, "0"), String(input.getMonth() + 1).padStart(2, "0"), String(input.getDate()).padStart(2, "0")].join("-");
    }
    return "";
  };
  // Prefer the displayed calendar date to avoid UTC conversion shifting the day.
  return (typeof value === "string" ? format(value) : "") ||
    (typeof date === "string" ? format(date) : "") || format(value) || format(date);
}

export function validateAdmissionStep(draft: AdmissionDraft, step: number, capital: string): string {
  const d = draft.details;
  if (step === 0) {
    if (draft.enterprise_name.trim().length < 2) return "请填写企业全称";
    if (!/^[0-9A-Z]{18}$/.test(draft.credit_code.trim().toUpperCase())) return "请输入18位统一社会信用代码";
    if (!d.legal_representative.trim()) return "请填写法定代表人";
    if (!isEnterpriseNature(d.enterprise_nature)) return "请选择企业性质";
    if (capitalToCent(capital) === null) return "请填写有效的注册资本（元，最多两位小数）";
    if (!d.established_at?.trim()) return "请选择成立日期";
    if (!admissionDateValue(d.established_at)) return "成立日期格式无效，请重新选择";
    if (!d.business_term?.trim()) return "请选择营业期限或勾选长期";
    if (d.business_term !== "长期" && !admissionDateValue(d.business_term)) return "营业期限格式无效，请重新选择";
    if (!d.registered_address?.trim()) return "请填写注册地址";
    if (!d.business_scope?.trim()) return "请填写经营范围";
    if (Array.from(d.business_scope.trim()).length > 500) return "经营范围不能超过500字";
    if (Array.from(d.introduction.trim()).length > 500) return "企业简介不能超过500字";
    if (!d.license_file_id) return "请上传营业执照";
    if (!d.is_legal_representative && !d.authorization_file_id && !d.materials.some(item => item.kind === "AUTHORIZATION" && item.file_id)) return "非法定代表人申请时请上传授权委托书";
  }
  if (step === 1) {
    if (!d.cooperation_types.length || !d.product_categories.trim() || !d.main_products.trim()) return "请完善合作类型、产品或服务分类及主要产品或服务";
    if (new Set(d.cooperation_types).size !== d.cooperation_types.length || d.cooperation_types.some(code => !cooperationTypes.some(option => option.value === code))) return "合作类型无效或重复";
    if (!draft.contact_name.trim() || !draft.contact_phone.trim()) return "请填写联系人姓名及联系电话";
    if (d.materials.some(item => !item.name.trim() || !item.file_id)) return "请补全已添加的证明材料，或移除未填写的材料";
    const financeError=validateFinance(financeDefaults(draft.enterprise_name,draft.credit_code,d.registered_address,draft.contact_phone,d.finance));
    if (financeError) return financeError;
  }
  if (step === 2 && !d.commitment_confirmed) return "请确认资料真实性及入驻承诺";
  return "";
}

export function admissionDraftFromProfile(profile: PortalProfile): AdmissionDraft {
  const previous = profile.admission_draft;
  const details = previous?.details || profile.admission_details;
  return {
    enterprise_name: previous?.enterprise_name ?? profile.enterprise_name,
    credit_code: previous?.credit_code ?? profile.credit_code ?? "",
    contact_name: previous?.contact_name ?? profile.contact_name ?? "",
    contact_phone: previous?.contact_phone ?? profile.contact_phone ?? "",
    details: { ...emptyDetails, ...details, cooperation_types: details?.cooperation_types || [], materials: details?.materials || [], commitment_confirmed: false },
  };
}

// Use the same validation as the wizard; only a formal submission completes step 3.
export function admissionProgress(profile: PortalProfile) {
  const draft = admissionDraftFromProfile(profile);
  const hasSavedDetails = !!(profile.admission_draft?.details || profile.admission_details);
  const capital = hasSavedDetails ? String(draft.details.registered_capital_cent / 100) : "";
  const enterpriseComplete = !validateAdmissionStep(draft, 0, capital);
  const cooperationComplete = enterpriseComplete && !validateAdmissionStep(draft, 1, capital);
  const submitted = profile.registration_status === "PENDING_REVIEW" || profile.registration_status === "APPROVED";
  const completed = submitted ? 3 : cooperationComplete ? 2 : enterpriseComplete ? 1 : 0;
  const nextStep = completed >= 2 ? 2 : completed;
  return { completed, percent: Math.round(completed / 3 * 100), nextStep, submitted };
}
