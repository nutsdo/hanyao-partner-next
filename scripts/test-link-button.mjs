import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const source = readFileSync(new URL("../src/components/link-button.tsx", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText;
const module = { exports: {} };
new Function("require", "module", "exports", compiled)(require, module, module.exports);
const { LinkButton } = module.exports;

test("admission action renders a real navigable anchor", () => {
  const html = renderToStaticMarkup(React.createElement(LinkButton, { href: "/workbench/admission", theme: "solid" }, "继续完善资料"));
  assert.match(html, /<a\b[^>]*href="\/workbench\/admission"/);
  assert.match(html, /semi-button-solid/);
  assert.match(html, /继续完善资料/);
  assert.doesNotMatch(html, /<button/);
});

test("downloads render a native anchor with download attribute", () => {
  const html = renderToStaticMarkup(React.createElement(LinkButton, { href: "/api/partner/files/1/stream", download: "certificate.pdf" }, "下载"));
  assert.match(html, /<a\b/);
  assert.match(html, /href="\/api\/partner\/files\/1\/stream"/);
  assert.match(html, /download="certificate.pdf"/);
});

test("no unsupported Semi Button tag=a navigation remains", () => {
  const root = new URL("../src/", import.meta.url);
  for (const file of readdirSync(root, { recursive: true })) {
    if (typeof file !== "string" || !file.endsWith(".tsx")) continue;
    assert.doesNotMatch(readFileSync(new URL(file, root), "utf8"), /tag\s*=\s*["']a["']/, file);
  }
  const home = readFileSync(new URL("../src/components/admission-home.tsx", import.meta.url), "utf8");
  assert.match(home, /<LinkButton href="\/workbench\/admission" theme="solid" size="large">.*继续完善资料/);
});
