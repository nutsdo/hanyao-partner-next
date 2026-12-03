import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = path => readFileSync(new URL("../"+path, import.meta.url), "utf8");

test("login links to the password reset page", () => {
  assert.match(read("src/app/login/page.tsx"), /href="\/forgot-password"/);
});

test("password reset uses independent public portal paths", () => {
  const reset = read("src/app/forgot-password/page.tsx");
  const send = read("src/app/api/partner/auth/password/reset/email-code/route.ts");
  const finish = read("src/app/api/partner/auth/password/reset/route.ts");
  assert.match(reset, /\/api\/partner\/auth\/password\/reset\/email-code/);
  assert.match(reset, /\/api\/partner\/auth\/password\/reset/);
  assert.match(reset, /fields\.new_password !== fields\.confirm_password/);
  assert.match(send, /sameOriginRequest\(request\)/);
  assert.match(finish, /sameOriginRequest\(request\)/);
  assert.doesNotMatch(reset, /access_token/);
});

test("workbench password change uses authenticated BFF and invalidates browser cookie", () => {
  const page = read("src/app/workbench/account/page.tsx");
  const route = read("src/app/api/partner/me/password/route.ts");
  const header = read("src/components/portal-header.tsx");
  assert.match(header, /\/workbench\/account/);
  assert.match(page, /fields\.new_password !== fields\.confirm_password/);
  assert.match(page, /fields\.new_password === fields\.current_password/);
  assert.match(page, /\/api\/partner\/me\/password/);
  assert.match(route, /partnerSessionRequest\(request, "partner\/me\/password", "POST"\)/);
  assert.match(route, /clearPartnerSession\(response\)/);
  const session = read("src/lib/partner-session.ts");
  assert.match(session, /\[sessionCookie, refreshCookie\]/);
  assert.match(session, /httpOnly: true/);
});
