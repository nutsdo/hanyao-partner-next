export function isNoticeHTML(value = '') {
  return /<\/?(?:p|h[1-6]|strong|b|em|i|u|s|del|ul|ol|li|blockquote|pre|code|br|hr|a)(?:\s[^>]*|\/?)>/i.test(value);
}
export function safeNoticeLink(value = '') {
  try {
    const url = new URL(value.trim());
    return ['http:', 'https:', 'mailto:'].includes(url.protocol) ? url.href : null;
  } catch { return null; }
}
export function noticeEditorContent(value = '') {
  if (isNoticeHTML(value)) return value;
  const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return value.split(/\r\n?|\n/).map(line => '<p>' + escape(line) + '</p>').join('');
}
export function noticeBodyError(value = '') {
  if (new TextEncoder().encode(value).length > 100000) return '公告正文超过100000字节，请精简内容';
  let text = value.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '').replace(/<[^>]*>/g, '');
  text = text.replace(/&nbsp;|&#160;|&#x0*a0;/gi, ' ').replace(/&#(x[0-9a-f]+|[0-9]+);/gi, (_, code) => {
    const n = code[0].toLowerCase() === 'x' ? parseInt(code.slice(1), 16) : Number(code);
    return n <= 0x10ffff ? String.fromCodePoint(n) : '';
  }).replace(/[\u200b-\u200d\ufeff]/g, '');
  return text.trim() ? '' : '请填写公告正文';
}
export const noticeTags = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'b', 'em', 'i', 'u', 's', 'del', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'br', 'hr', 'a']);
export const noticeDroppedTags = new Set(['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'form', 'input', 'button', 'textarea', 'select', 'img', 'video', 'audio', 'template']);
