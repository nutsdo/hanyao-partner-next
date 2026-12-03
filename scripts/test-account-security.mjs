import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import ts from "typescript";
import vm from "node:vm";
const root=path.join(import.meta.dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
const mod={};
vm.runInNewContext(ts.transpileModule(read("src/lib/account-security.ts"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:mod});
test("all ten security events have explicit labels and unknown values are safe",()=>{
 assert.equal(Object.keys(mod.securityEventLabels).length,10);
 for(const kind of ["REGISTERED","LOGIN","PASSWORD_CHANGED","PASSWORD_RESET","PERSONAL_UPDATED","MEMBER_CREATED","MEMBER_ACTIVATED","ROLE_CHANGED","MEMBER_DISABLED","MEMBER_REOPENED"])assert.notEqual(mod.securityEventText(kind),"未知安全事件");
 assert.equal(mod.securityEventText("MISSING"),"未知安全事件");
 assert.equal(mod.securityActorText("SELF"),"本人");
 assert.equal(mod.securityActorText("ADMIN"),"企业管理员");
 assert.equal(mod.securityActorText("MISSING"),"未知");
});
test("security history BFF only forwards bounded page and limit with portal session",()=>{
 const route=read("src/app/api/partner/me/security-events/route.ts");
 assert.match(route,/\["page","limit"\]/);
 assert.match(route,/partnerSessionRequest\(request,"partner\/me\/security-events/);
 assert.doesNotMatch(route,/account_id|actor_account_id|user_id/);
});
test("security history aborts stale requests and renders role transitions only",()=>{
 const page=read("src/components/account-security-history.tsx");
 assert.match(page,/request\.abort\(\)/);
 assert.match(page,/cache:"no-store"/);
 assert.match(page,/r.event_type==="ROLE_CHANGED"/);
 assert.match(page,/不补造过去的登录记录/);
 assert.doesNotMatch(page,/account_id|actor_account_id/);
});
test("member controls and account self-edit use the expected portal role boundary",()=>{
 const members=read("src/app/workbench/members/page.tsx");
 assert.match(members,/approved&&profile\?\.role==="ADMIN"/);
 assert.match(members,/expected_status:target\.member_status/);
 assert.match(members,/expected_role:target\.role/);
 assert.match(members,/本人不可变更/);
 const account=read("src/app/workbench/account/page.tsx");
 assert.match(account,/profile\?\.phone/);
 assert.doesNotMatch(account,/profile\?\.contact_phone/);
 assert.match(account,/AccountSecurityHistory/);
});
