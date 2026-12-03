/** @param {Record<string, unknown>} payload @param {number} status @param {boolean} isBusinessCode */
function responseMessages(payload, status, isBusinessCode) {
  if (status >= 500 && !isBusinessCode) return [payload.message];
  return [payload.msg, payload.message, payload.sub_msg];
}

/** Display only bounded, plain-text application messages; do not surface raw response objects. */
export function partnerErrorMessage(payload, status) {
  const isBusinessCode = payload && typeof payload === "object" &&
    Number.isInteger(payload.code) && payload.code >= 102601 && payload.code <= 102607;
  // Generic Go 500 responses can contain internal exception details in "msg".
  // Only surface application messages for recognized business errors or 4xx.
  const messages = payload && typeof payload === "object"
    ? responseMessages(payload, status, isBusinessCode)
    : [];
  const detail = messages.find(value =>
    typeof value === "string" && value.trim().length > 0 && value.length <= 250
  );
  if (detail) return detail.trim();
  const fallbacks = {
    400: "提交的资料不符合要求，请检查后重试",
    401: "合作商登录已失效，请重新登录",
    403: "当前账号或企业没有操作权限",
    404: "业务记录不存在或已失效",
    409: "业务状态已变化，请刷新页面后重试",
    429: "操作过于频繁，请稍后重试",
    502: "暂时无法连接招标服务，请稍后重试",
    503: "招标服务暂不可用，请稍后重试",
  };
  return fallbacks[status] || "服务暂时不可用，请稍后重试";
}

export class PartnerRequestError extends Error {
  /** @param {string} message @param {number} status @param {number | undefined} code */
  constructor(message, status, code) {
    super(message);
    this.name = "PartnerRequestError";
    this.status = status;
    this.code = code;
  }
}

/**
 * @template T
 * @param {Response} response
 * @returns {Promise<T>}
 */
export async function readPartnerResponse(response) {
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const code = payload && typeof payload === "object" &&
      typeof payload.code === "number" ? payload.code : undefined;
    throw new PartnerRequestError(partnerErrorMessage(payload, response.status), response.status, code);
  }
  return /** @type {T} */ (payload);
}
