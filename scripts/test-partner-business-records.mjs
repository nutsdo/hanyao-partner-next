import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import ts from "typescript";
import vm from "node:vm";
const file=path.join(import.meta.dirname,"../src/lib/partner-business-records.ts");
const {outputText}=ts.transpileModule(fs.readFileSync(file,"utf8"),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}});
const business={};
vm.runInNewContext(outputText,{exports:business,require:()=>({uploadCertificate:async()=>1}),Number,BigInt,Error});
test("performance amount uses exact decimal cents with explicit absence",()=>{
 assert.equal(business.parsePerformanceAmount(""),null);
 assert.equal(business.parsePerformanceAmount("0"),0);
 assert.equal(business.parsePerformanceAmount("12.3"),1230);
 assert.equal(business.parsePerformanceAmount("0.01"),1);
 assert.equal(business.parsePerformanceAmount("90071992547409.91"),Number.MAX_SAFE_INTEGER);
 for(const raw of ["-1","1.234","1e3","90071992547409.92","abc"]){assert.throws(()=>business.parsePerformanceAmount(raw));}
});
test("business proof upload rejects missing local files",async()=>{
 await assert.rejects(()=>business.uploadBusinessProofs([{}],new WeakMap()),/证明文件无效/);
});

test("performance keyword, type and status filters compose without changing original records",()=>{
 const items=[
  {performance_id:"1",project_name:"设备采购",customer_name:"客户 A",project_location:"河北",project_type:"MATERIAL_EQUIPMENT",performance_status:"COMPLETED"},
  {performance_id:"2",project_name:"工程施工",customer_name:"客户 B",project_location:"河北",project_type:"CONSTRUCTION",performance_status:"IN_PROGRESS"},
  {performance_id:"3",project_name:"设计咨询",customer_name:"客户 A",project_type:"DESIGN_CONSULTING",performance_status:"COMPLETED"},
 ];
 const filter=(type,status,keyword)=>Array.from(business.filterPerformances(items,{type,status,keyword}),row=>row.performance_id);
 assert.deepEqual(filter("","",""),["1","2","3"]);
 assert.deepEqual(filter("","","  客户 a  "),["1","3"]);
 assert.deepEqual(filter("","","河北"),["1","2"]);
 assert.deepEqual(filter("CONSTRUCTION","IN_PROGRESS","河北"),["2"]);
 assert.deepEqual(filter("CONSTRUCTION","COMPLETED","河北"),[]);
 assert.deepEqual(filter("","","设计"),["3"]);
 assert.equal(items.length,3);
});
test("performance page matches prototype metrics and filter controls",()=>{
 const page=fs.readFileSync(path.join(import.meta.dirname,"../src/app/workbench/performance/page.tsx"),"utf8");
 assert.match(page,/design-metrics performance-metrics/);
 assert.match(page,/filterPerformances\(items,filters\)/);
 assert.match(page,/setFilters\(\{type:"",status:"",keyword:""\}\)/);
 assert.match(page,/未找到符合筛选条件的业绩/);
});
test("business details cancel stale requests and block duplicate opening",()=>{
 for(const file of ["../src/components/partner-cooperation-applications.tsx","../src/app/workbench/performance/page.tsx"]){
  const page=fs.readFileSync(path.join(import.meta.dirname,file),"utf8");
  assert.match(page,/detailRequest\.current\?\.abort\(\)/);
  assert.match(page,/signal:request\.signal/);
  assert.match(page,/disabled=\{detailLoading\}/);
 }
});

test("cooperation apply and detail use the independent workspace view",()=>{
 const page=fs.readFileSync(path.join(import.meta.dirname,"../src/app/workbench/business/page.tsx"),"utf8");
 const application=fs.readFileSync(path.join(import.meta.dirname,"../src/components/partner-cooperation-applications.tsx"),"utf8");
 assert.match(page,/applicationView==="list"&&<section/);
 assert.match(page,/onViewChange=\{setApplicationView\}/);
 assert.match(application,/onViewChange\(editor\?"apply":selected\?"detail":"list"\)/);
});
