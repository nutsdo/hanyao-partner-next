import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import ts from "typescript";
import vm from "node:vm";
const root=path.join(import.meta.dirname,"..");
const file=path.join(root,"src/lib/workbench-stage.ts");
const stage={};
vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:stage,Date,Number});
const now=Date.parse("2026-12-02T12:00:00+08:00");
const future="2026-12-03T12:00:00+08:00";
const past="2026-12-01T12:00:00+08:00";
const project=(extra={},history={})=>({roundID:42,registration:{registration_id:1,round_id:42,status:"APPROVED"},bidHistory:{items:[],round_status:"ACTIVE",bid_deadline_at:future,can_edit:true,...history},...extra});
test("registration all persisted statuses are mapped including UNDER_REVIEW",()=>{
 for(const [raw,expected] of Object.entries({DRAFT:"DRAFT",SUBMITTED:"PENDING",UNDER_REVIEW:"PENDING",APPROVED:"APPROVED",REJECTED:"REJECTED",WITHDRAWN:"CLOSED",CANCELLED:"CLOSED",UNRECOGNIZED:"UNKNOWN"})){
  assert.equal(stage.workbenchRegistrationState({roundID:42,registration:{status:raw}}),expected);
 }
});
test("deadline closes submissions, not an active tender project",()=>{
 const p=project({}, {bid_deadline_at:past,can_edit:false});
 assert.equal(stage.workbenchBidState(p,now),"CLOSED");
 assert.equal(stage.projectProgress(p,now).ended,false);
 assert.equal(stage.projectAction(p,now).label,"查看投标");
 assert.equal(stage.projectCanEditBid(p,now),false);
});
test("manual round failure is terminal even if no public notice or bid history remains",()=>{
 for(const [state,label] of Object.entries({FAILED:"已流标",VOIDED:"已废标",TERMINATED:"已终止"})){
  const p={roundID:42,registration:{status:"SUBMITTED",round_status:state}};
  assert.equal(stage.projectProgress(p,now).label,label);
  assert.equal(stage.projectProgress(p,now).ended,true);
  assert.equal(stage.projectAction(p,now).href,"/workbench/projects/42");
 }
});
test("award outcome remains authoritative on a completed round",()=>{
 const p=project({}, {round_status:"COMPLETED",award_result:{status:"WON"}});
 assert.equal(stage.projectProgress(p,now).label,"已中标，待通知书");
 assert.equal(stage.projectProgress(p,now).ended,true);
 assert.equal(stage.projectAction(p,now).href,"/workbench/projects/42?tab=award");
 assert.equal(stage.projectProgress(project({}, {award_result:{status:"NOT_WON"}}),now).label,"未中标");
});
test("write affordances depend on explicit backend can_edit rather than registration alone",()=>{
 for(const [p,state] of [
  [project(),"WAIT"],
  [project({}, {can_edit:false}),"READ_ONLY"],
  [project({}, {can_edit:undefined}),"READ_ONLY"],
  [project({bidError:"error"}),"UNKNOWN"],
  [project({bid:{status:"WITHDRAWN"}}, {can_edit:false}),"WITHDRAWN"],
  [project({bid:{status:"SUBMITTED"}}, {can_edit:false}),"SUBMITTED"],
 ]){
  assert.equal(stage.workbenchBidState(p,now),state);
  assert.equal(stage.projectCanEditBid(p,now),state==="WAIT");
 }
});
test("addendum effects remain separate from acknowledgement and permission",()=>{
 const submitted={bid:{status:"SUBMITTED",version_no:1}};
 const pending=project(submitted,{can_edit:false,addendum_decision_pending:true});
 assert.equal(stage.workbenchBidState(pending,now),"DECISION_PENDING");
 assert.equal(stage.projectAction(pending,now).href,"/workbench/projects/42?tab=communication");
 const invalid=project(submitted,{can_edit:false,addendum_original_invalid:true,addendum_resubmit_required:false});
 assert.equal(stage.projectProgress(invalid,now).label,"原投标无效");
 assert.equal(stage.projectCanEditBid(invalid,now),false);
 const resubmit=project(submitted,{can_edit:true,addendum_original_invalid:false,addendum_resubmit_required:true});
 assert.equal(stage.projectProgress(resubmit,now).label,"要求重新投标");
 assert.equal(stage.projectAction(resubmit,now).label,"查看重提要求");
 assert.equal(stage.workbenchBidState(project({}, {unacknowledged_changes:1}),now),"ACK_PENDING");
});
test("historical registration fallback and question references do not substitute current content",()=>{
 const projects=fs.readFileSync(path.join(root,"src/lib/workbench-projects.ts"),"utf8");
 const communication=fs.readFileSync(path.join(root,"src/components/project-communication.tsx"),"utf8");
 assert.match(projects,/round_summary\?\.round_id===roundID/);
 for(const field of ["notice_version_no","bid_rule_version","lot_item_version_id","document_ids"])assert.match(communication,new RegExp("selectedQuestion\\."+field));
 assert.match(communication,/不代表历史文件仍可下载/);
});
test("award notice mutations require writable portal role and current receipt state",()=>{
 const page=fs.readFileSync(path.join(root,"src/components/project-award-notice.tsx"),"utf8");
 assert.match(page,/const canWrite=approved&&!profileLoading/);
 assert.equal((page.match(/if \(!canWrite \|\| !actionStateReady/g)||[]).length,5);
 assert.match(page,/!revision\.active_for_receipt/);
});

test("award receipt distinguishes dispute, acknowledgement, acceptance and superseded versions",()=>{
 const base={revision_id:1,version_no:2,active_for_receipt:true,supplier_acknowledged:false,final_accepted:false};
 for(const [data,state] of [
  [base,"WAIT"],[{...base,active_for_receipt:false},"UNKNOWN"],[{...base,receipt_result:"RECEIVED"},"DONE"],
  [{...base,receipt_result:"DISPUTED"},"DISPUTED"],
  [{...base,receipt_result:"DISPUTED",resolution:"ACCEPTED"},"ACK_DECISION"],
  [{...base,receipt_result:"DISPUTED",resolution:"ACCEPTED",supplier_acknowledged:true},"WAIT_REVISION"],
  [{...base,receipt_result:"DISPUTED",resolution:"REJECTED",supplier_acknowledged:true},"FINAL_ACCEPT"],
  [{...base,receipt_result:"DISPUTED",resolution:"REJECTED",supplier_acknowledged:true,final_accepted:true},"DONE"],
 ])assert.equal(stage.awardReceiptState([data]),state);
 assert.equal(stage.awardReceiptState([],{result:"DISPUTED"},{status:"PENDING"}),"DISPUTED");
 assert.equal(stage.awardReceiptState([],{result:"DISPUTED"},{status:"RESOLVED",resolution:"REJECTED",supplier_acknowledged:true}),"FINAL_ACCEPT");
 assert.equal(stage.awardReceiptState([],{result:"DISPUTED"},{status:"RESOLVED",resolution:"REJECTED",supplier_acknowledged:true},{notice_id:1}),"DONE");
});

test("retender links preserve the original round and do not reuse the old registration",()=>{
 const source=fs.readFileSync(path.join(root,"src/components/retender-notice.tsx"),"utf8");
 assert.match(source,/本轮报名、投标及报价记录保留为历史记录/);
 assert.match(source,/href=\{`\/workbench\/projects\/\$\{next.round_id\}`\}/);
 const details=fs.readFileSync(path.join(root,"src/app/workbench/projects/[id]/page.tsx"),"utf8");
 assert.match(details,/RetenderNotice registration=\{project.registration\}/);
});
test("historical question versions distinguish replaced revoked and unavailable files",()=>{
 const page=fs.readFileSync(path.join(root,"src/components/project-communication.tsx"),"utf8");
 for(const field of ["lot_item_version_no","document_versions","r.version_no","r.file_name","r.available"])assert.ok(page.includes(field),field);
 assert.match(page,/已替换/);assert.match(page,/已撤销/);assert.match(page,/不可访问/);
 assert.match(page,/不代表历史文件仍可下载/);
});
test("dashboard never offers bid submission for a read-only or closed project",()=>{
 const home=fs.readFileSync(path.join(root,"src/app/workbench/page.tsx"),"utf8");
 assert.match(home,/projectCanEditBid\(project,now\)/);
});
