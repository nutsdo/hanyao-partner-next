import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const page = readFileSync(new URL("../src/app/workbench/qualifications/page.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
const certificate = page.slice(page.indexOf('className="qualification-certificate"'), page.indexOf('className="qualification-card-footer"'));
const footer = page.slice(page.indexOf('className="qualification-card-footer"'), page.indexOf("</Card>", page.indexOf('className="qualification-card-footer"')));

test("image and PDF previews open by clicking certificate thumbnails", () => {
  assert.match(certificate, /className="qualification-certificate-preview"/);
  assert.match(certificate, /onClick=\{\(\) => openPreview\(document, url\)\}/);
  assert.match(certificate, /format === "image"/);
  assert.match(certificate, /PDF 文件/);
  assert.match(certificate, /aria-label=\{\x60预览/);
  assert.match(css, /\.qualification-certificate-preview:hover \.qualification-certificate-preview-hint/);
});

test("each certificate downloads from the icon beside its filename", () => {
  const info = certificate.slice(certificate.indexOf('className="qualification-certificate-info"'));
  assert.match(info, /document\.original_name/);
  assert.match(info, /icon=\{<IconDownload \/>\}/);
  assert.match(info, /download=\{document\.original_name\}/);
  assert.match(info, /aria-label=\{\x60下载/);
  assert.doesNotMatch(footer, /attachments\?\.map|IconDownload|IconEyeOpened/);
});

test("card footer stays dedicated to review status and business actions", () => {
  assert.match(footer, /qualification-rejection/);
  assert.match(footer, /setReviewDetails\(q\)/);
  assert.match(footer, /handleRecordAction\(q, "edit"\)/);
  assert.match(footer, /handleRecordAction\(q, "withdraw"\)/);
});

test("non-previewable formats remain downloadable without a dead preview control", () => {
  assert.match(certificate, /format === "file" \? \(/);
  assert.match(certificate, /此格式不支持在线预览/);
  assert.match(certificate, /className="qualification-certificate-file-preview"/);
});
