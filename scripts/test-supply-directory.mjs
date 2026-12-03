import assert from "node:assert/strict";
import fs from "node:fs";
import {test} from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source=ts.transpileModule(fs.readFileSync(new URL("../src/lib/supply-directory.ts",import.meta.url),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017}}).outputText;
const exports={};vm.runInNewContext(source,{exports});
const {supplyPayload}=exports;
test("portal sends only own supply facts, never approval fields or arbitrary partner and audit identity",()=>{
 const payload=supplyPayload({partner_material_id:1,material_id:2,product_id:3,row_version:5,partner_id:999,qualification_status:"QUALIFIED",qualification_remark:"forged",qualified_by:7,created_by:8,updated_by_account_id:9,reference_price:"123.123456",reference_price_date:"2026-12-01",supply_type:"DISTRIBUTOR",status:"ACTIVE"});
 assert.equal(payload.material_id,2);
 assert.equal(payload.product_id,3);
 assert.equal(payload.row_version,5);
 assert.equal(payload.reference_price,"123.123456");
 for(const key of ["partner_id","qualification_status","qualification_remark","qualified_by","created_by","updated_by_account_id"])assert.equal(Object.hasOwn(payload,key),false);
});

test("directory filters and deletions clamp invalid pages and don't retain stale resource options",()=>{
 const page=fs.readFileSync(new URL("../src/app/workbench/supply-materials/page.tsx",import.meta.url),"utf8");
 assert.match(page,/setTotal\(0\)/);
 assert.match(page,/if\(page>last\)\{setPage\(last\);return;\}/);
 assert.match(page,/setMaterials\(\[\]\)/);
 assert.match(page,/p.material_id===r.material_id/);
 assert.match(page,/row.status!=="DISABLED"\|\|row.qualification_status!=="UNVERIFIED"/);
 const product=fs.readFileSync(new URL("../src/components/supply-product-select.tsx",import.meta.url),"utf8");
 assert.match(product,/r.material_id===materialID/);
 assert.match(product,/按标准物资供货/);
 assert.doesNotMatch(product,/不限制自由填报/);
});
test("inbox reads require approved portal access, reset stale unread data and preserve independent acknowledgement",()=>{
 const page=fs.readFileSync(new URL("../src/app/workbench/messages/page.tsx",import.meta.url),"utf8");
 assert.match(page,/if\(profileLoading\|\|!approved\)/);
 assert.match(page,/setData\(\{items:\[\],total:0,unread:0\}\)/);
 assert.match(page,/if\(page>last\)\{setPage\(last\);return;\}/);
 assert.match(page,/r.read_at/);assert.match(page,/r.acknowledged_at/);
 assert.match(page,/notice_id=\$\{r.notice_id\}/);
 const route=fs.readFileSync(new URL("../src/app/api/partner/inbox/route.ts",import.meta.url),"utf8");
 assert.match(route,/partnerSessionRequest/);
 assert.doesNotMatch(route,/partner_id|account_id/);
});
