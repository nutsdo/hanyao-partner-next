import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import ts from "typescript";
import vm from "node:vm";
const root=path.join(import.meta.dirname,"..");
const read=f=>fs.readFileSync(path.join(root,f),"utf8");
const component=read("src/components/workbench-attachment.tsx");
const {outputText}=ts.transpileModule(component,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2020}});
const exports={};
vm.runInNewContext(outputText,{exports,require:()=>({})});
test("attachment formats distinguish safe previews from download-only files",()=>{
  for(const name of ["photo.jpg","photo.PNG","photo.webp"]) assert.equal(exports.attachmentKind(name),"image");
  assert.equal(exports.attachmentKind("file.pdf","application/pdf"),"pdf");
  assert.equal(exports.attachmentKind("file.pdf","application/octet-stream"),"pdf");
  for(const name of ["file.zip","file.docx","file.xlsx","file.svg","file.html"]) assert.equal(exports.attachmentKind(name),"file");
  assert.equal(exports.attachmentKind("fake.pdf","text/html"),"file");
});
test("common attachment preview uses an authenticated URL, validates PDF and cleans up object URLs",()=>{
  assert.match(component,/cache:"no-store",signal:controller.signal/);
  assert.match(component,/%PDF-/);
  assert.match(component,/URL.revokeObjectURL/);
  assert.match(component,/download=\{name\}/);
  assert.match(component,/不支持在线预览/);
});
test("enterprise files and related workbench modules use common attachment presentation",()=>{
  for(const file of ["src/app/workbench/company/page.tsx","src/components/partner-finance-panel.tsx"]) assert.match(read(file),/<AdmissionFilePreview[^>]*\brow\b/);
  for(const file of ["src/components/partner-business-proofs.tsx","src/components/project-documents.tsx","src/components/project-communication.tsx","src/components/classified-bid-panel.tsx","src/app/workbench/qualifications/page.tsx"]) assert.match(read(file),/<WorkbenchAttachment/);
  for(const file of ["src/app/workbench/contracts/[id]/page.tsx","src/app/workbench/projects/[id]/page.tsx","src/app/workbench/business/page.tsx","src/app/workbench/performance/page.tsx","src/components/project-registration.tsx"]) assert.match(read(file),/<WorkbenchDetails/);
});
