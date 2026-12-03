import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { createSessionResolver, usableAccess } from "../src/lib/partner-session-core.mjs";

function token(kind, exp, sub = "1") {
  return "x." + Buffer.from(JSON.stringify({kind, exp, sub, credential_fingerprint:"hash"})).toString("base64url") + ".x";
}
const now = Math.floor(Date.now()/1000);
const access = token("partner_access", now+3600);
const refresh = token("partner_refresh", now+604800);
test("access scheduling distinguishes expired, absent and mismatched cookies", () => {
  assert.equal(usableAccess(access, refresh), true);
  assert.equal(usableAccess(token("partner_access", now+30), refresh), false);
  assert.equal(usableAccess(access, token("partner_refresh", now+604800, "2")), false);
  assert.equal(usableAccess(undefined, refresh), false);
  assert.equal(usableAccess(refresh, refresh), false);
});
test("overlapping refreshes share one request; force refresh works; cookies required", async () => {
  let calls = 0;
  const resolve = createSessionResolver(async () => {
    calls++;
    await Promise.resolve();
    return {status:200,body:{access_token:access,expires_in:7200}};
  });
  assert.equal((await resolve(access,refresh)).token,access);
  assert.equal(calls,0);
  const result = await Promise.all(Array.from({length:10},()=>resolve(undefined,refresh)));
  assert.equal(calls,1);
  assert.ok(result.every(item=>item.token===access && item.expiresIn===7200));
  assert.equal((await resolve(access,refresh,true)).status,200);
  assert.equal(calls,2);
  assert.equal((await resolve(access,undefined)).status,401);
});
test("invalid refresh is distinguished from temporary upstream failure", async () => {
  for (const [status, expected] of [[401,401],[503,502],[200,502]]) {
    const resolve = createSessionResolver(async()=>({status,body:{}}));
    assert.equal((await resolve(undefined,refresh)).status,expected);
  }
  const resolve = createSessionResolver(async()=>{throw Error("offline")});
  assert.equal((await resolve(undefined,refresh)).status,502);
});
test("all authenticated BFF entry points use session helpers; both cookies cleared", () => {
  const read = path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
  const common=read("src/lib/partner-session.ts");
  assert.match(common,/result.status === 401 && !session.expiresIn/);
  assert.match(common,/upstream.status === 401 && !session.expiresIn/);
  assert.match(common,/new NextResponse\(upstream.body/);
  assert.match(common,/\[sessionCookie, refreshCookie\]/);
  assert.match(read("src/app/api/partner/auth/login/route.ts"),/setRefreshCookie\(response/);
  assert.match(read("src/app/api/partner/auth/logout/route.ts"),/clearPartnerSession\(response\)/);
  assert.match(read("src/app/api/partner/me/route.ts"),/partnerSessionRequest\(request, "partner\/me", "GET"\)/);
  const upload=read("src/app/api/partner/uploads/local/route.ts");
  assert.ok(upload.indexOf("await getPartnerSession()") < upload.indexOf("body: request.body"));
  assert.equal((upload.match(/await fetch\(/g)||[]).length,1);
});
