// Decode only for scheduling and matching cookies; IAM verifies all signatures.
function claims(token) {
  try { return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8")); }
  catch { return null; }
}

export function usableAccess(access, refresh, now = Date.now()) {
  const a = claims(access), r = claims(refresh);
  return !!(a && r && a.kind === "partner_access" && r.kind === "partner_refresh" &&
    a.sub === r.sub && a.credential_fingerprint === r.credential_fingerprint &&
    Number.isFinite(a.exp) && a.exp * 1000 > now + 60000);
}

export function accessPayload(value) {
  return !!(value && typeof value.access_token === "string" && value.access_token &&
    Number.isFinite(value.expires_in) && value.expires_in > 0);
}

// Refresh tokens are fixed for the session; parallel BFF instances can safely
// refresh independently. Within one process collapse overlapping refreshes.
export function createSessionResolver(refreshRequest) {
  const pending = new Map();
  async function refreshAccess(refresh) {
    if (!refresh) return { status: 401 };
    let task = pending.get(refresh);
    if (!task) {
      task = Promise.resolve().then(() => refreshRequest(refresh)).then(result => {
        if (result.status === 200 && accessPayload(result.body)) {
          return { status: 200, token: result.body.access_token, expiresIn: result.body.expires_in };
        }
        return { status: result.status === 401 ? 401 : 502 };
      }).catch(() => ({ status: 502 })).finally(() => pending.delete(refresh));
      pending.set(refresh, task);
    }
    return task;
  }
  return async function resolve(access, refresh, force = false) {
    if (!refresh) return { status: 401 };
    if (!force && usableAccess(access, refresh)) return { status: 200, token: access };
    return refreshAccess(refresh);
  };
}
