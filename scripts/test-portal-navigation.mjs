import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import ts from "typescript";
import vm from "node:vm";

const root = path.resolve(import.meta.dirname, "..");
const sourcePath = path.join(root, "src/lib/portal-navigation.ts");
const { outputText } = ts.transpileModule(fs.readFileSync(sourcePath, "utf8"), {
  fileName: sourcePath,
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
});
const navigation = {};
vm.runInNewContext(outputText, { exports: navigation }, { filename: sourcePath });

test("public navigation links directly to the login page", () => {
  assert.deepEqual(
    Array.from(navigation.portalSections, section => [section.href, section.label]),
    [
      ["/", "首页"],
      ["/notices", "招标公告"],
      ["/awards", "中标公示"],
      ["/login", "登录"],
    ],
  );
});

test("the selected navigation section follows the route, including detail pages", () => {
  const cases = [
    ["/", "/"],
    ["/notices", "/notices"],
    ["/notices/18", "/notices"],
    ["/awards", "/awards"],
    ["/workbench", "/login"],
    ["/workbench/company", "/login"],
    ["/workbench/awards/12", "/login"],
    ["/login", "/login"],
    ["/register", "/login"],
  ];
  for (const [pathname, expectedHref] of cases) {
    const active = navigation.portalSections
      .filter(section => navigation.portalCurrent(pathname, section.href) !== undefined);
    assert.equal(active.length, 1, `only one selected item for ${pathname}`);
    assert.equal(active[0].href, expectedHref, `correct selected item for ${pathname}`);
  }
});

test("the account menu marks the current workbench section", () => {
  assert.equal(navigation.portalCurrent("/workbench", "/workbench"), "page");
  assert.equal(navigation.portalCurrent("/workbench/company", "/workbench"), "location");
  assert.equal(navigation.portalCurrent("/notices", "/workbench"), undefined);
});

test("header is mounted only by the root layout; pages cannot replace it", () => {
  const layout = fs.readFileSync(path.join(root, "src/app/layout.tsx"), "utf8");
  assert.match(layout, /<PortalHeader\s*\/>/);
  const app = path.join(root, "src/app");
  function inspect(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) inspect(full);
      else if (entry.name.endsWith(".tsx") && full !== path.join(app, "layout.tsx")) {
        const source = fs.readFileSync(full, "utf8");
        assert.doesNotMatch(source, /<PortalHeader\s*\/>|<header\s+className="site-header"/, `duplicate header: ${full}`);
      }
    }
  }
  inspect(app);
});

test("customer-facing portal wording consistently uses 合作商", () => {
  const src = path.join(root, "src");
  function inspect(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) inspect(full);
      else if (/\.(?:tsx?|mjs|css)$/.test(entry.name)) {
        assert.doesNotMatch(fs.readFileSync(full, "utf8"), /供应商/, `legacy portal text: ${full}`);
      }
    }
  }
  inspect(src);
});
