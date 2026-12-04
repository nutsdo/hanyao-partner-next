/** Resolve IAM endpoints at request time, never in browser code. */
export function getIamApiUrl(path) {
  const base = process.env.IAM_API_URL?.trim();
  if (!base) return null;
  try {
    const root = new URL(base.endsWith("/") ? base : base + "/");
    if (!["http:", "https:"].includes(root.protocol) || root.username || root.password || root.search || root.hash) return null;
    const url = new URL(path, root);
    if (url.origin !== root.origin) return null;
    return url;
  } catch {
    return null;
  }
}
