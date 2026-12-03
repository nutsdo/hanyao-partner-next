import assert from "node:assert/strict";
import { test } from "node:test";
import { PartnerRequestError, partnerErrorMessage, readPartnerResponse } from "../src/lib/partner-response.mjs";

test("Go business codes and actionable messages survive the supplier BFF", async () => {
  const scenarios = [
    [400, 102604, "投标文件编号无效或重复"],
    [403, 102601, "本企业未通过报名审核"],
    [404, 102603, "公告不存在或未公开"],
    [409, 102602, "投标版本已变化，请刷新后重试"],
  ];
  for (const [status, code, msg] of scenarios) {
    const response = Response.json({ code, msg, sub_msg: msg }, { status });
    await assert.rejects(readPartnerResponse(response), error =>
      error instanceof PartnerRequestError && error.status === status &&
      error.code === code && error.message === msg
    );
  }
});

test("BFF errors without Go codes retain useful messages", async () => {
  await assert.rejects(
    readPartnerResponse(Response.json({ message: "后端服务地址尚未配置" }, { status: 503 })),
    error => error instanceof PartnerRequestError && error.message === "后端服务地址尚未配置"
  );
  await assert.rejects(
    readPartnerResponse(Response.json({ sub_msg: "上传文件编号无效" }, { status: 400 })),
    /上传文件编号无效/
  );
});

test("missing and malformed response bodies return safe HTTP-specific fallbacks", async () => {
  assert.match(partnerErrorMessage(null, 401), /登录/);
  assert.match(partnerErrorMessage(null, 409), /刷新/);
  assert.equal(partnerErrorMessage({ msg: " " }, 503), "招标服务暂不可用，请稍后重试");
  assert.equal(partnerErrorMessage({ msg: "x".repeat(260) }, 502), "暂时无法连接招标服务，请稍后重试");
  assert.equal(partnerErrorMessage({ msg: "SQL connection token secret" }, 500), "服务暂时不可用，请稍后重试");
  await assert.rejects(readPartnerResponse(new Response("<html>error</html>", { status: 502 })), /无法连接/);
});

test("successful payloads are not altered by the error adapter", async () => {
  const payload = { registration_id: 19, round_id: 7, status: "SUBMITTED" };
  assert.deepEqual(await readPartnerResponse(Response.json(payload)), payload);
});
