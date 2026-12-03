import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { createRequire } from "node:module";
import ts from "typescript";

const root = new URL("../src/", import.meta.url);
const read = file => readFileSync(new URL(file, root), "utf8");
const require = createRequire(import.meta.url);
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

// Render the actual shared component with a stand-in for the Semi icon.
// Verify the message is a sibling, not constrained by Spin's 20px wrapper.
const code = ts.transpileModule(read("components/loading-state.tsx"), {
  compilerOptions: {jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS}
}).outputText;
const module = { exports: {} };
new Function("require", "module", "exports", code)(
  name => name === "@douyinfe/semi-ui" ? {Spin: () => React.createElement("i", {className: "semi-spin"})} : require(name),
  module, module.exports
);
const { LoadingState } = module.exports;

test("loading text is outside the Semi spinner's narrow wrapper", () => {
  const html = renderToStaticMarkup(React.createElement(LoadingState, {message:"正在读取企业资料…",variant:"page"}));
  assert.match(html, /role="status"/);
  assert.match(html, /aria-busy="true"/);
  assert.match(html, /<span class="portal-loading-indicator" aria-hidden="true"><i class="semi-spin"><\/i><\/span><span class="portal-loading-message">正在读取企业资料…<\/span>/);
  assert.match(html, /portal-loading--page/);
});
test("all standalone loading placeholders use the shared component", () => {
  for (const file of readdirSync(root,{recursive:true})) {
    if (typeof file !== "string" || !file.endsWith(".tsx") || file === "components/loading-state.tsx") continue;
    assert.doesNotMatch(read(file), /<Spin\b/, file);
  }
});
test("page and compact loading layouts reserve space and allow normal wrapping", () => {
  const css = read("app/globals.css");
  assert.match(css, /\.portal-loading\s*\{[^}]*width:\s*100%[^}]*min-height:\s*144px/);
  assert.match(css, /\.portal-loading--page\s*\{[^}]*min-height:\s*240px/);
  assert.match(css, /\.portal-loading--compact\s*\{[^}]*min-height:\s*72px/);
  assert.match(css, /\.portal-loading-message\s*\{[^}]*white-space:\s*normal/);
});
test("empty table state is not shown until initial requests finish", () => {
  assert.match(read("components/project-table.tsx"), /if \(loading && projects.length === 0\) return <LoadingState/);
  assert.match(read("components/workbench-list.tsx"), /loading && projects.length === 0 \? <LoadingState/);
  assert.match(read("app/workbench/awards/page.tsx"), /<WorkbenchList mode="award" projects=\{rows\} loading=\{loading\|\|\(approved&&\(busy\|\|portfolio.loading\)\)\}/);
});

test("PDF attachment preview uses the shared accessible loading state", () => {
  const attachment = read("components/workbench-attachment.tsx");
  assert.match(attachment, /import \{ LoadingState \} from "@\/components\/loading-state"/);
  assert.match(attachment, /<LoadingState variant="page" message="正在读取 PDF…" \/>/);
  assert.doesNotMatch(read("app/globals.css"), /\.workbench-pdf-loading\b/);
});
