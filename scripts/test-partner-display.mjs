import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import ts from "typescript";
import vm from "node:vm";

const file = path.join(import.meta.dirname, "../src/lib/partner-display.ts");
const { outputText } = ts.transpileModule(fs.readFileSync(file, "utf8"), {
  fileName: file,
  reportDiagnostics: true,
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
});
const displayExports = {};
vm.runInNewContext(outputText, { exports: displayExports, Date, Intl, Number }, { filename: file });

test("supplier review statuses show business wording, never raw API codes", () => {
  assert.equal(displayExports.registrationStatusText("PENDING_REVIEW"), "待审核");
  assert.equal(displayExports.registrationStatusText("APPROVED"), "审核通过");
  assert.equal(displayExports.registrationStatusText("REJECTED"), "审核未通过");
  assert.equal(displayExports.registrationStatusText("UNKNOWN_STATUS"), "状态待确认");
  assert.equal(displayExports.qualificationStatusText("DRAFT"), "草稿");
  assert.equal(displayExports.qualificationStatusText("PENDING_REVIEW"), "待审核");
  assert.equal(displayExports.qualificationStatusText("APPROVED"), "审核通过");
  assert.equal(displayExports.qualificationStatusText("REVOKED"), "已撤销");
  assert.equal(displayExports.companyStatusText("VERIFIED"), "已核验");
  assert.equal(displayExports.companyStatusText("NOT_MAPPED"), "待核实");
  assert.equal(displayExports.bidStatusText("SUBMITTED"), "已提交");
});

test("notices, procurement and file categories use readable labels", () => {
  assert.equal(displayExports.noticeTypeText("EXTENSION"), "延期公告");
  assert.equal(displayExports.noticeTypeText("ADDENDUM"), "补遗公告");
  assert.equal(displayExports.noticeTypeText("SOME_UNKNOWN_CODE"), "公告变更");
  assert.equal(displayExports.procurementCategoryText("GOODS"), "货物采购");
  assert.equal(displayExports.procurementCategoryText("工程建设"), "工程建设");
  assert.equal(displayExports.procurementCategoryText("UNKNOWN_CODE"), "其他采购类别");
  assert.equal(displayExports.documentTypeText("TECHNICAL"), "技术标");
  assert.equal(displayExports.documentTypeText("COMMERCIAL"), "商务标");
  assert.equal(displayExports.documentTypeText("OTHER"), "其他附件");
  assert.equal(displayExports.documentTypeText("INTERNAL_ENUM"), "业务附件");
});

test("dates and amounts render actual values or explicit unavailable states", () => {
  assert.equal(displayExports.formatPortalDate(), "未公布");
  assert.equal(displayExports.formatPortalDate("not a date"), "未公布");
  assert.equal(displayExports.formatPortalDate("2026-11-28T08:30:00Z"), "2026-11-28 16:30:00");
  assert.equal(displayExports.formatPortalDate("2026-01-02T16:03:04Z"), "2026-01-03 00:03:04");
  assert.equal(displayExports.formatPortalDate("2026-11-28T16:30:07+08:00"), "2026-11-28 16:30:07");
  assert.equal(displayExports.formatPortalDate(null, "未提供"), "未提供");
  assert.equal(displayExports.formatPortalDateOnly("2026-11-28"), "2026-11-28");
  assert.equal(displayExports.formatPortalDateOnly("invalid"), "未设置");
  assert.match(displayExports.formatPortalAmount(123456), /1,234\.56/);
  assert.equal(displayExports.formatPortalAmount(Number.NaN), "金额待确认");
});

test("bid history uses real version numbers without mutating the API data", () => {
  const source = [
    { version_no: 1, submission_id: 11 },
    { version_no: 3, submission_id: 31 },
    { version_no: 2, submission_id: 21 },
  ];
  const sorted = displayExports.sortBidHistory(source);
  assert.deepEqual(Array.from(sorted, item => item.version_no), [3, 2, 1]);
  assert.deepEqual(source.map(item => item.version_no), [1, 3, 2]);
});

test("public and supplier pages do not reintroduce staging copy or placeholder listings", () => {
  for (const relative of [
    "src/app/page.tsx",
    "src/app/notices/page.tsx",
    "src/app/notices/[id]/page.tsx",
    "src/app/workbench/page.tsx",
    "src/app/workbench/registrations/page.tsx",
  ]) {
    const text = fs.readFileSync(path.join(import.meta.dirname, "..", relative), "utf8");
    for (const staged of ["验收后开放", "分阶段建设", "IAM 招标服务", "招标轮次 #", "PARTNER WORKBENCH", "PUBLIC TENDER"]) {
      assert.equal(text.includes(staged), false, `unexpected non-production copy in ${relative}: ${staged}`);
    }
  }
});

test("portal account roles are localized and unknown codes stay explicit",()=>{
 assert.equal(displayExports.partnerRoleText("ADMIN"),"企业管理员");
 assert.equal(displayExports.partnerRoleText("BID_MANAGER"),"业务操作员");
 assert.equal(displayExports.partnerRoleText("UNKNOWN"),"角色待确认");
});
