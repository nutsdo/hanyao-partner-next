import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
const root=path.join(import.meta.dirname,"..");
const read=(file)=>fs.readFileSync(path.join(root,file),"utf8");
test("every workspace sidebar entry resolves to a real App Router page",()=>{
 const nav=read("src/components/workspace-layout.tsx");
 const routes=[...new Set(Array.from(nav.matchAll(/itemKey:\s*"(\/workbench(?:\/[a-z-]+)?)"/g),m=>m[1]))];
 assert.ok(routes.length>=15);
 for(const route of routes)assert.ok(fs.existsSync(path.join(root,"src/app",route.slice(1),"page.tsx")),route);
 assert.ok(routes.includes("/workbench/supply-materials"));
 assert.ok(routes.includes("/workbench/messages"));
 assert.ok(routes.includes("/workbench/contracts"));
 assert.ok(!routes.some(r=>r.includes("fulfillment")));
});
test("workbench business pages, member activation and high-risk BFF routes are present",()=>{
 for(const file of [
  "src/app/workbench/admission/page.tsx","src/app/workbench/company/page.tsx","src/app/workbench/qualifications/page.tsx","src/app/workbench/business/page.tsx","src/app/workbench/performance/page.tsx",
  "src/app/workbench/notices/page.tsx","src/app/workbench/registrations/page.tsx","src/app/workbench/bids/page.tsx","src/app/workbench/projects/[id]/page.tsx","src/app/workbench/awards/[id]/page.tsx","src/app/workbench/contracts/[id]/page.tsx","src/app/workbench/members/page.tsx","src/app/workbench/account/page.tsx","src/app/member-activation/page.tsx",
  "src/app/api/partner/company/members/route.ts","src/app/api/partner/company/contracts/route.ts","src/app/api/partner/me/security-events/route.ts","src/app/api/partner/supply-materials/route.ts","src/app/api/partner/inbox/route.ts"
 ])assert.ok(fs.existsSync(path.join(root,file)),file);
 assert.ok(!fs.existsSync(path.join(root,"src/components/company-tabs.tsx")));
});
