import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { createRequire } from "node:module";
import ts from "typescript";
import vm from "node:vm";

const root = path.resolve(import.meta.dirname, "..");
const read = relative => fs.readFileSync(path.join(root, relative), "utf8");
const require = createRequire(import.meta.url);

function renderFooter(env) {
  const fileName = path.join(root, "src/components/portal-footer.tsx");
  const { outputText } = ts.transpileModule(read("src/components/portal-footer.tsx"), {
    fileName,
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020 },
  });
  const exports = {};
  vm.runInNewContext(outputText, { exports, require, process: { env }, Date }, { filename: fileName });
  return require("react-dom/server").renderToStaticMarkup(exports.PortalFooter());
}

test("all existing page footers use the same component", () => {
  const pages = [
    "src/app/page.tsx",
    "src/app/notices/page.tsx",
    "src/app/notices/[id]/page.tsx",
    "src/app/awards/page.tsx",
    "src/app/login/page.tsx",
    "src/app/register/page.tsx",
    "src/components/workspace-layout.tsx",
  ];
  for (const page of pages) {
    const code = read(page);
    assert.match(code, /<PortalFooter\s*\/>/, page);
    assert.doesNotMatch(code, /<footer\s/, page);
  }
});

test("the workbench route shares its shell and footer", () => {
  assert.match(read("src/app/workbench/layout.tsx"), /<WorkbenchShell>\{children\}<\/WorkbenchShell>/);
  assert.doesNotMatch(read("src/app/workbench/page.tsx"), /<PortalFooter\s*\/>/);
});

test("shared footer supports copyright, example records, and actual official filing links", () => {
  const footer = read("src/components/portal-footer.tsx");
  assert.match(footer, /getFullYear\(\)/);
  assert.match(footer, /汉尧碳科 版权所有/);
  assert.match(footer, /https:\/\/beian\.miit\.gov\.cn\//);
  assert.match(footer, /NEXT_PUBLIC_SITE_ICP_RECORD/);
  assert.match(footer, /NEXT_PUBLIC_SITE_PUBLIC_SECURITY_RECORD/);
  assert.match(footer, /\(icpRecord \|\| publicSecurityRecord \|\| showExamples\) &&/);
  assert.match(footer, /\{icpRecord &&/);
  assert.doesNotMatch(footer, /ICP备案信息查询/);
});

test("local development shows clearly labeled examples when no record is configured", () => {
  const html = renderFooter({ NODE_ENV: "development" });
  assert.match(html, /冀ICP备2026000000号-1/);
  assert.match(html, /冀公网安备 13010202000000号/);
  assert.match(html, /仅供页面展示，非真实备案信息/);
  assert.match(html, /href="https:\/\/beian\.miit\.gov\.cn\/"[^>]*>示例：冀ICP备2026000000号-1<\/a>/);
  assert.match(html, /href="https:\/\/www\.beian\.gov\.cn\/"[^>]*>示例：冀公网安备 13010202000000号<\/a>/);
  assert.match(html, /target="_blank" rel="noopener noreferrer"/);
});

test("production never renders demo filing numbers", () => {
  const html = renderFooter({ NODE_ENV: "production" });
  assert.match(html, /汉尧碳科 版权所有/);
  assert.match(html, /All Rights Reserved/);
  assert.doesNotMatch(html, /冀ICP备2026000000号-1|冀公网安备|备案信息/);
});

test("configured real records replace examples and link to official filing services", () => {
  const html = renderFooter({
    NODE_ENV: "production",
    NEXT_PUBLIC_SITE_ICP_RECORD: "京ICP备12345678号-2",
    NEXT_PUBLIC_SITE_PUBLIC_SECURITY_RECORD: "京公网安备11010102000001号",
  });
  assert.match(html, /京ICP备12345678号-2/);
  assert.match(html, /京公网安备11010102000001号/);
  assert.match(html, /https:\/\/beian\.miit\.gov\.cn\//);
  assert.match(html, /https:\/\/www\.beian\.gov\.cn\//);
  assert.doesNotMatch(html, /仅供页面展示|冀ICP备2026000000/);
});

test("old business notice is absent from footer and homepage", () => {
  const message = "公开信息无需登录；业务办理需完成相应身份及资格审核";
  assert.equal(read("src/app/page.tsx").includes(message), false);
  assert.equal(read("src/components/portal-footer.tsx").includes(message), false);
});
