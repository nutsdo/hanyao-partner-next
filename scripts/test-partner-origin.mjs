import assert from "node:assert/strict";
import test from "node:test";
import { sameOriginRequest } from "../src/lib/partner-origin.mjs";

const check = (host, origin, url = "http://localhost:3000/api/partner/auth/login") =>
  sameOriginRequest(new Request(url, { method: "POST", headers: { host, ...(origin ? { origin } : {}) } }));

test("Next.js normalized localhost URL accepts the real same-origin host", () => {
  assert.equal(check("127.0.0.1:3000", "http://127.0.0.1:3000"), true);
  assert.equal(check("localhost:3000", "http://localhost:3000"), true);
});

test("foreign origins, ports, schemes and malformed Host remain forbidden", () => {
  assert.equal(check("127.0.0.1:3000", "http://localhost:3000"), false);
  assert.equal(check("127.0.0.1:3000", "http://127.0.0.1:3001"), false);
  assert.equal(check("127.0.0.1:3000", "https://127.0.0.1:3000"), false);
  assert.equal(check("localhost:3000", "https://evil.example"), false);
  assert.equal(check("localhost:3000", "null"), false);
  assert.equal(check("evil.example@localhost:3000", "http://localhost:3000"), false);
  assert.equal(check("localhost:3000", "http://localhost:3000/path"), false);
});

test("production HTTPS and no-Origin requests preserve existing behavior", () => {
  assert.equal(check("partner.example.com", "https://partner.example.com", "https://partner.example.com/api/partner/auth/login"), true);
  assert.equal(check("localhost:3000", undefined), true);
});
