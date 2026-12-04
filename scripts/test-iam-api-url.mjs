import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { getIamApiUrl } from "../src/lib/iam-api-url.mjs";

test("IAM URL is read at request time for JSON, upload and private streaming", () => {
  const saved = process.env.IAM_API_URL;
  try {
    delete process.env.IAM_API_URL;
    assert.equal(getIamApiUrl("partner/me"), null);
    process.env.IAM_API_URL = "http://127.0.0.1:8880";
    assert.equal(getIamApiUrl("partner/me").href, "http://127.0.0.1:8880/partner/me");
    process.env.IAM_API_URL = "https://api.example.test:8080/";
    assert.equal(getIamApiUrl("partner/uploads/local").href, "https://api.example.test:8080/partner/uploads/local");
    assert.equal(getIamApiUrl("partner/admission/files/1/stream?inline=1").href, "https://api.example.test:8080/partner/admission/files/1/stream?inline=1");
    assert.equal(getIamApiUrl("//other.example.test/path"), null);
    for (const bad of ["", "invalid", "ftp://example.test", "https://user:pass@example.test", "https://api.example.test?x=1"]) {
      process.env.IAM_API_URL = bad;
      assert.equal(getIamApiUrl("partner/me"), null);
    }
  } finally {
    if (saved === undefined) delete process.env.IAM_API_URL;
    else process.env.IAM_API_URL = saved;
  }
});

test("all IAM transport entry points share the URL resolver", () => {
  for (const path of ["src/lib/iam-client.ts", "src/lib/partner-session.ts", "src/app/api/partner/uploads/local/route.ts"]) {
    const source = readFileSync(new URL("../" + path, import.meta.url), "utf8");
    assert.match(source, /getIamApiUrl\(/);
    assert.doesNotMatch(source, /process\.env\.[A-Z_]*API[A-Z_]*/);
  }
});
