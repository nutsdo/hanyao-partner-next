import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import ts from "typescript";
const require=createRequire(import.meta.url);
const read=path=>readFileSync(new URL("../src/"+path,import.meta.url),"utf8");
const code=ts.transpileModule(read("lib/partner-admission.ts"),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
const admissionModule={exports:{}};
const financeModule={exports:{}};
new Function("require","module","exports",ts.transpileModule(read("lib/partner-finance.ts"),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(require,financeModule,financeModule.exports);
new Function("require","module","exports",code)(id=>id==="./partner-finance"?financeModule.exports:require(id),admissionModule,admissionModule.exports);
const finance={...financeModule.exports.emptyFinance,taxpayer_type:"一般纳税人",invoice_type:"增值税普通发票",bank_name:"示例银行",bank_account:"1234567890",bank_proof_file_id:"301"};
const {admissionProgress,emptyDetails}=admissionModule.exports;
const profile={enterprise_name:"示例企业",registration_status:"DRAFT"};
const draft={enterprise_name:"示例企业",credit_code:"913101000000000001",contact_name:"",contact_phone:"",details:{...emptyDetails,legal_representative:"示例法人",enterprise_nature:"私有企业",registered_capital_cent:100,established_at:"2020-01-01",registered_address:"示例地址",business_scope:"设备供应",license_file_id:"100",is_legal_representative:true}};
test("admission progress follows saved draft instead of example percentages",()=>{
  assert.deepEqual(admissionProgress(profile),{completed:0,percent:0,nextStep:0,submitted:false});
  assert.deepEqual(admissionProgress({...profile,admission_draft:draft}),{completed:1,percent:33,nextStep:1,submitted:false});
  const complete={...draft,contact_name:"联系人",contact_phone:"123456",details:{...draft.details,finance,cooperation_types:["EQUIPMENT"],product_categories:"设备",main_products:"设备",is_legal_representative:true}};
  assert.deepEqual(admissionProgress({...profile,admission_draft:complete}),{completed:2,percent:67,nextStep:2,submitted:false});
  assert.equal(admissionProgress({...profile,registration_status:"PENDING_REVIEW"}).percent,100);
  assert.notEqual(admissionProgress({...profile,registration_status:"REJECTED",admission_draft:complete}).percent,100);
});
test("unadmitted dashboard renders all four designed sections with real API announcements",()=>{
  const s=read("components/admission-home.tsx");
  for(const name of ["admission-home-hero","admission-home-flow","待办理事项","最新招标公告"])assert.ok(s.includes(name),name);
  assert.ok(s.includes("/api/partner/notices?page=1&limit=3"));
  assert.ok(s.includes('/notices/${item.round_id}'));
  assert.doesNotMatch(s,/环保除尘系统设备采购项目|生产线环保改造工程/);
  assert.match(read("app/workbench/page.tsx"), /!approved \? <AdmissionHome profile=\{profile\}/);
});
test("dashboard grid has two desktop columns and responsive single column",()=>{
  const css=read("app/globals.css");
  assert.match(css,/\.admission-home-grid\s*\{[^}]*repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(css,/@media \(max-width: 1000px\)\s*\{\s*\.admission-home-grid\s*\{[^}]*minmax\(0,1fr\)/);
});

test("enterprise nature uses ownership options without interpreting legacy legal forms", () => {
  const { enterpriseNatureOptions, isEnterpriseNature } = admissionModule.exports;
  assert.deepEqual(enterpriseNatureOptions().map(item => item.value), ["国有企业","私有企业","集体企业","外商投资企业","港澳台投资企业","其他企业"]);
  assert.equal(isEnterpriseNature("有限责任公司（自然人独资）"), false);
  assert.equal(isEnterpriseNature("私有企业"), true);
  assert.equal(admissionProgress({...profile,admission_draft:{...draft,details:{...draft.details,enterprise_nature:"有限责任公司"}}}).completed,0);
  assert.match(read("components/partner-admission-form.tsx"), /<Field label="企业性质" required><Select[^>]*aria-label="企业性质"/);
});

test("admission identity attachments are separate fields and retain legacy authorization", () => {
  const { admissionDraftFromProfile, validateAdmissionStep } = admissionModule.exports;
  const details = {...draft.details, finance,cooperation_types:["EQUIPMENT"],product_categories:"设备",main_products:"设备",is_legal_representative:false,authorization_file_id:"201",personal_photo_file_id:"202",identity_card_file_id:"203"};
  const complete = {...draft,contact_name:"联系人",contact_phone:"123456",details};
  const restored = admissionDraftFromProfile({...profile,admission_draft:complete});
  assert.equal(restored.details.authorization_file_id,"201");
  assert.equal(restored.details.personal_photo_file_id,"202");
  assert.equal(restored.details.identity_card_file_id,"203");
  assert.equal(validateAdmissionStep(restored,1,"1"),"");
  assert.match(validateAdmissionStep({...restored,details:{...details,authorization_file_id:""}},0,"1"),/授权委托书/);
  assert.equal(validateAdmissionStep({...restored,details:{...details,authorization_file_id:"",materials:[{kind:"AUTHORIZATION",name:"授权书",file_id:"204"}]}},0,"1"),"");
  const form=read("components/partner-admission-form.tsx");
  const firstStep=form.slice(form.indexOf("{step === 0 &&"),form.indexOf("{step === 1 &&"));
  for(const field of ["申请人身份","授权委托书","本人照片","身份证扫描件"]) assert.ok(firstStep.includes('label="'+field+'"'),field+" must be in step one");
  assert.equal(validateAdmissionStep(restored,0,"1"),"");
});

test("enterprise scope and optional introduction are limited to 500 characters", () => {
  const { validateAdmissionStep } = admissionModule.exports;
  const details = {...draft.details,business_scope:"甲".repeat(500),introduction:"乙".repeat(500)};
  assert.equal(validateAdmissionStep({...draft,details},0,"1"),"");
  assert.match(validateAdmissionStep({...draft,details:{...details,business_scope:"甲".repeat(501)}},0,"1"),/经营范围不能超过500字/);
  assert.match(validateAdmissionStep({...draft,details:{...details,introduction:"乙".repeat(501)}},0,"1"),/企业简介不能超过500字/);
  assert.equal(validateAdmissionStep({...draft,details:{...details,introduction:""}},0,"1"),"");
  const form=read("components/partner-admission-form.tsx");
  assert.doesNotMatch(form,/企业简介（选填）/);
  assert.match(form, /label="经营范围"[^\n]+maxLength=\{500\}/);
  assert.match(form, /label="企业简介"[^\n]+maxLength=\{500\}/);
});

test("admission uploads and confirmation share private image and PDF previews", () => {
  const form=read("components/partner-admission-form.tsx");
  const preview=read("components/admission-file-preview.tsx");
  assert.match(form, /<AdmissionFilePreview fileId=\{fileId\} localFile=\{localFile\}/);
  assert.match(form, /<AdmissionSummary draft=\{\{\.\.\.draft,details:\{\.\.\.d,finance\}\}\} email=\{profile.email\} localFiles=\{localFiles\}/);
  for(const field of ["license_file_id","authorization_file_id","personal_photo_file_id","identity_card_file_id"]) assert.ok(form.includes("fileId={d."+field+"}"));
  assert.match(preview, /URL.createObjectURL\(blob\)/);
  assert.match(preview, /URL.revokeObjectURL\(objectUrl\)/);
  assert.match(preview, /<WorkbenchImagePreview src=\{current.url\}/);
  assert.match(preview, /<Modal visible/);
  assert.ok(preview.includes("/api/partner/admission/files/"));
  assert.match(read("app/api/partner/admission/files/[id]/stream/route.ts"), /return partnerStreamRequest/);
});

test("finance is mandatory before admission submission",()=>{const {validateAdmissionStep}=admissionModule.exports; const complete={...draft,contact_name:"联系人",contact_phone:"123456",details:{...draft.details,cooperation_types:["EQUIPMENT"],product_categories:"设备",main_products:"设备"}};assert.match(validateAdmissionStep(complete,1,"1"),/纳税人类型/);assert.match(validateAdmissionStep({...complete,details:{...complete.details,finance:{...finance,bank_proof_file_id:""}}},1,"1"),/开户证明/);assert.equal(validateAdmissionStep({...complete,details:{...complete.details,finance}},1,"1"),"");});

test("admission validates each of the four required enterprise fields independently", () => {
  const { validateAdmissionStep } = admissionModule.exports;
  const validate = patch => validateAdmissionStep({...draft,details:{...draft.details,...patch}},0,"1");
  assert.equal(validate({}), "");
  assert.equal(validate({business_term:"2099-12-31"}), "");
  for (const [field, message] of [
    ["established_at","请选择成立日期"],
    ["business_term","请选择营业期限或勾选长期"],
    ["registered_address","请填写注册地址"],
    ["business_scope","请填写经营范围"],
  ]) {
    assert.equal(validate({[field]:""}),message);
    assert.equal(validate({[field]:"   "}),message);
  }
  assert.match(validate({established_at:"2023-02-29"}), /成立日期格式无效/);
  assert.match(validate({business_term:"2024-13-01"}), /营业期限格式无效/);
});

test("Semi single-date callbacks preserve the chosen local calendar day and clearing", () => {
  const { admissionDateValue } = admissionModule.exports;
  const date = new Date(2020,0,2);
  assert.equal(admissionDateValue("2020-01-02",date),"2020-01-02");
  assert.equal(admissionDateValue(date,"2020-01-02"),"2020-01-02");
  assert.equal(admissionDateValue(date),"2020-01-02");
  assert.equal(admissionDateValue(undefined,date),"2020-01-02");
  assert.equal(admissionDateValue("2024-02-29"),"2024-02-29");
  assert.equal(admissionDateValue("2023-02-29"),"");
  assert.equal(admissionDateValue(undefined,undefined),"");
  assert.equal(admissionDateValue("",undefined),"");
  const form=read("components/partner-admission-form.tsx");
  assert.match(form,/onChange=\{\(text, date\) => onChange\(admissionDateValue\(text, date\)\)\}/);
  assert.match(form,/setError\(current => .*\.test\(current\) \? "" : current\)/);
});
