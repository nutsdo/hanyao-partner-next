/**
 * Next.js may normalize request.url to localhost even when the browser uses
 * 127.0.0.1. Validate the browser Origin against the actual HTTP Host instead.
 * Preserve exact scheme/host/port matching and reject malformed origins.
 * @param {Request} request
 */
export function sameOriginRequest(request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const target = new URL(request.url);
    const actualHost = request.headers.get("host") || target.host;
    if (!actualHost || /[\s,/@?#\\]/.test(actualHost)) return false;
    const expected = new URL(`${target.protocol}//${actualHost}`);
    const supplied = new URL(origin);
    return (target.protocol === "http:" || target.protocol === "https:") &&
      supplied.origin === origin && supplied.origin === expected.origin;
  } catch {
    return false;
  }
}
