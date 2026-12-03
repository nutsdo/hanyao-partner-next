import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import ts from "typescript";
import vm from "node:vm";
const root=path.join(import.meta.dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
const mod={};
vm.runInNewContext(ts.transpileModule(read("src/lib/partner-contracts.ts"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:mod});
const record={link_id:1,contract_id:3,contract_no:"HT-01",contract_name:"设备采购",contract_status:"EFFECTIVE",version_no:2,pricing_mode:"FIXED_TOTAL",currency_code:"CNY",contract_amount_cent:123456,round_id:42,round_no:2,tender_name:"光伏采购",lot_name:"第一标段"};
test("contract totals use exact cents; non-fixed and unavailable amounts are not fictitious zero",()=>{
 assert.equal(mod.contractAmountText(record),"1,234.56 元");
 assert.equal(mod.contractAmountText({...record,contract_amount_cent:0}),"0.00 元");
 assert.equal(mod.contractAmountText({...record,contract_amount_cent:undefined}),"—");
 assert.equal(mod.contractAmountText({...record,pricing_mode:"FRAMEWORK"}),"非固定总价");
 assert.equal(mod.contractAmountText({...record,pricing_mode:"UNIT_PRICE"}),"非固定总价");
 assert.equal(mod.contractAmountText({...record,contract_amount_cent:-1}),"—");
});
test("keyword status and round filtering retain independent rounds",()=>{
 const second={...record,link_id:2,round_id:43,contract_status:"COMPLETED",contract_no:"HT-02"};
 const third={...record,link_id:3,round_id:42,contract_name:"施工",contract_status:"TERMINATED"};
 const list=[record,second,third];
 const ids=(filters)=>Array.from(mod.filterContracts(list,filters),r=>r.link_id);
 assert.deepEqual(ids({keyword:" ht-01 ",status:"EFFECTIVE",roundID:"42"}),[1]);
 assert.deepEqual(ids({keyword:"光伏",status:"COMPLETED",roundID:"42"}),[]);
 assert.deepEqual(ids({keyword:"第一标段",status:"",roundID:"42"}),[1,3]);
 assert.deepEqual(ids({keyword:"",status:"",roundID:""}),[1,2,3]);
});
test("contract statuses come from master status without fabricated fulfillment progress",()=>{
 for(const status of ["EFFECTIVE","CHANGING","COMPLETED","TERMINATED","CANCELLED"])assert.notEqual(mod.contractStatusText(status),"状态待确认");
 assert.equal(mod.contractStatusText("UNKNOWN"),"状态待确认");
 const detail=read("src/app/workbench/contracts/[id]/page.tsx");
 assert.match(detail,/不推算履约百分比/);
 assert.match(detail,/r.completed_at/);assert.match(detail,/r.terminated_at/);
 assert.doesNotMatch(detail,/method:"POST"|method:"PUT"|method:"DELETE"/);
});
test("contract BFF exposes GET only; independent detail is linked by association ID",()=>{
 const list=read("src/app/api/partner/company/contracts/route.ts");
 const detail=read("src/app/api/partner/company/contracts/[id]/route.ts");
 for(const route of [list,detail]){assert.match(route,/partnerSessionRequest/);assert.doesNotMatch(route,/export async function (POST|PUT|DELETE|PATCH)/);}
 assert.match(detail,/\^\[1-9\]\[0-9\]\*\$/);
 const page=read("src/app/workbench/contracts/page.tsx");
 assert.match(page,/r.link_id/);assert.match(page,/AbortController/);
 const navigation={};
 vm.runInNewContext(ts.transpileModule(read("src/lib/workbench-navigation.ts"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:navigation});
 assert.equal(navigation.workbenchSelectedKey("/workbench/contracts/123"),"/workbench/contracts");
 assert.match(read("src/components/workspace-layout.tsx"),/workbenchSelectedKey\(pathname\)/);
});
