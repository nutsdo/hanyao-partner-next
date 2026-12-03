/** Supplier-facing labels only. Persisted/API values remain unchanged. */
const registrationStatuses: Record<string, string> = {
  DRAFT: "草稿",
  PENDING_REVIEW: "待审核",
  PENDING: "待审核",
  UNDER_REVIEW: "审核中",
  SUBMITTED: "已提交，待审核",
  APPROVED: "审核通过",
  REJECTED: "审核未通过",
  WITHDRAWN: "已撤回",
  CANCELLED: "已取消",
  CANCELED: "已取消",
  EXPIRED: "已过期",
  NOT_REGISTERED: "尚未申请",
  NOT_APPLIED: "尚未申请",
};

const qualificationStatuses: Record<string, string> = {
  DRAFT: "草稿",
  PENDING_REVIEW: "待审核",
  APPROVED: "审核通过",
  REJECTED: "审核未通过",
  EXPIRED: "已过期",
  REVOKED: "已撤销",
};

const companyStatuses: Record<string, string> = {
  DRAFT: "未完善",
  UNVERIFIED: "待核验",
  PENDING_REVIEW: "待核验",
  PENDING: "待核验",
  VERIFIED: "已核验",
  APPROVED: "已核验",
  REJECTED: "核验未通过",
  ACTIVE: "正常",
  SUSPENDED: "已暂停",
  DISABLED: "已停用",
};

const noticeTypes: Record<string, string> = {
  CLARIFICATION: "澄清公告",
  ADDENDUM: "补遗公告",
  CORRECTION: "更正公告",
  EXTENSION: "延期公告",
};

const procurementCategories: Record<string, string> = {
  GOODS: "货物采购",
  SERVICE: "服务采购",
  SERVICES: "服务采购",
  WORKS: "工程采购",
  ENGINEERING: "工程采购",
  OTHER: "其他",
};

const documentTypes: Record<string, string> = {
  TECHNICAL: "技术标",
  COMMERCIAL: "商务标",
  PRICE: "报价文件",
  OTHER: "其他附件",
  TENDER: "招标文件",
  TENDER_DOCUMENT: "招标文件",
  ADDENDUM: "补充文件",
  QUALIFICATION: "资质文件",
};

function label(values: Record<string, string>, status: string | null | undefined, fallback: string): string {
  if (!status?.trim()) return fallback;
  // Display unknown codes as an unconfirmed status; never present internal codes
  // as customer-facing copy or silently mark them approved.
  return values[status.trim().toUpperCase()] ?? fallback;
}

export const registrationStatusText = (status?: string | null) =>
  label(registrationStatuses, status, "状态待确认");

export const qualificationStatusText = (status?: string | null) =>
  label(qualificationStatuses, status, "状态待确认");

export const partnerRoleText = (role?: string | null) =>
  label({ADMIN:"企业管理员",BID_MANAGER:"业务操作员",VIEWER:"查看人员"}, role, "角色待确认");

export const companyStatusText = (status?: string | null) =>
  label(companyStatuses, status, "待核实");

export const noticeTypeText = (status?: string | null) =>
  label(noticeTypes, status, "公告变更");

export function procurementCategoryText(status?: string | null): string {
  if (!status?.trim()) return "未注明";
  const raw = status.trim();
  return procurementCategories[raw.toUpperCase()] ??
    (/^[A-Z][A-Z0-9_]*$/i.test(raw) ? "其他采购类别" : raw);
}

export const documentTypeText = (status?: string | null) =>
  label(documentTypes, status, "业务附件");

export const bidStatusText = (status?: string | null) =>
  label({ SUBMITTED: "已提交", WITHDRAWN: "已撤回" }, status, "状态待确认");

/** Use backend version numbers, not an assumed API order, to select the latest bid. */
export function sortBidHistory<T extends { version_no: number; submission_id: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => b.version_no - a.version_no || b.submission_id - a.submission_id);
}

const portalDateTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Shanghai",
  year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit",
  hourCycle: "h23",
});

export function formatPortalDate(value?: string | null, empty = "未公布"): string {
  if (!value) return empty;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return empty;
  const parts = Object.fromEntries(portalDateTimeFormatter.formatToParts(date).map(part => [part.type, part.value]));
  return parts.year + "-" + parts.month + "-" + parts.day + " " + parts.hour + ":" + parts.minute + ":" + parts.second;
}

export function formatPortalDateOnly(value?: string | null, empty = "未设置"): string {
  if (!value) return empty;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const formatted = formatPortalDate(value, "");
  return formatted ? formatted.slice(0, 10) : empty;
}

export function formatPortalAmount(amountCent: number): string {
  if (!Number.isSafeInteger(amountCent)) return "金额待确认";
  return new Intl.NumberFormat("zh-CN", {
    style: "currency", currency: "CNY", minimumFractionDigits: 2, maximumFractionDigits: 2,
  }).format(amountCent / 100);
}
