import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

const root = new URL("../src/", import.meta.url);
const read = path => readFileSync(new URL(path, root), "utf8");

test("portal forms use Semi UI instead of handwritten native form controls", () => {
  for (const file of readdirSync(root, { recursive: true })) {
    if (typeof file !== "string" || !file.endsWith(".tsx")) continue;
    assert.doesNotMatch(read(file), /<(?:input|select|textarea|form|label)\b/, file);
  }
});
test("admission dates, selection and uploads use controlled Semi UI components", () => {
  const form = read("components/partner-admission-form.tsx");
  assert.match(form, /<DatePicker type="date" format="yyyy-MM-dd" value=\{value\}/);
  assert.match(form, /onChangeWithDateFirst=\{false\}/);
  assert.match(form, /<CheckboxGroup[^>]+value=\{d.cooperation_types\}/);
  assert.match(form, /<RadioGroup[^>]+value=\{d.is_legal_representative/);
  assert.match(form, /<Upload action="" uploadTrigger="custom"/);
  assert.match(form, /currentFile\?\.fileInstance/);
  assert.match(form, /await uploadCertificate\(file\)/);
  assert.match(form, /<Form.Label text=\{label\} required=\{required\}/);
});
test("login is a Semi Form with built-in required validation", () => {
  const form = read("app/login/page.tsx");
  assert.match(form, /<Form<LoginFields>[^>]+onSubmit=\{login\}/);
  assert.match(form, /<Form.Input field="login_name"/);
  assert.match(form, /<Form.Input field="password"/);
  assert.match(form, /<Button htmlType="submit"/);
});
