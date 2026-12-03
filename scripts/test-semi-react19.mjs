import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
const read = path => readFileSync(new URL("../src/" + path, import.meta.url), "utf8");

test("React 19 createRoot is injected into the shared Semi configuration before rendering", () => {
  const source = read("components/semi-provider.tsx");
  assert.match(source, /^"use client";/);
  assert.match(source, /import \{ createRoot \} from "react-dom\/client"/);
  assert.match(source, /import \{ semiGlobal \} from "@douyinfe\/semi-ui"/);
  assert.match(source, /semiGlobal\.config\.createRoot = createRoot;/);
  assert.ok(source.indexOf("semiGlobal.config.createRoot = createRoot;") < source.indexOf("export function SemiProvider"));
});
test("root layout initializes Semi for both public and authenticated pages", () => {
  const layout = read("app/layout.tsx");
  assert.match(layout, /<SemiProvider>\s*<PortalHeader \/>\s*\{children\}\s*<\/SemiProvider>/);
});
