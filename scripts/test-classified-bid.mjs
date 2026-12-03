import assert from "node:assert/strict";
import fs from "node:fs";
import {test} from "node:test";
import vm from "node:vm";
import ts from "typescript";
const source=ts.transpileModule(fs.readFileSync(new URL("../src/lib/classified-bid.ts",import.meta.url),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017}}).outputText;
const exports={};vm.runInNewContext(source,{exports,BigInt,Number});
test("amount conversion preserves integer cents and rejects invalid decimals",()=>{
 assert.equal(exports.amountToCent("2500000.01"),250000001);
 assert.equal(exports.amountToCent("0.29"),29);
 assert.equal(exports.amountToCent(""),undefined);
 for(const v of ["-1","1.234","1e3","90071992547409.92"])assert.throws(()=>exports.amountToCent(v));
 assert.equal(exports.centToAmount(0),"0.00");
 assert.equal(exports.centToAmount(250000001),"2500000.01");
});
test("draft permits incomplete quote and enforces tax equality",()=>{
 assert.equal(exports.buildQuote({total:"",tax:"",untaxed:""},true),undefined);
 assert.throws(()=>exports.buildQuote({total:"100",tax:"10",untaxed:"91"},true));
 assert.equal(exports.buildQuote({total:"100",tax:"10",untaxed:"90"},true).total_amount_cent,10000);
});
test("completeness follows enabled rule and quote, never restores withdrawn version",()=>{
 const sections=[{bid_type:"COMMERCIAL",required:true},{bid_type:"PRICE",required:true}];
 const files=[{document_type:"COMMERCIAL"},{document_type:"PRICE"}];
 assert.notEqual(exports.incompleteBid(sections,files), "");
 assert.equal(exports.incompleteBid(sections,files,{total_amount_cent:10}),"");
 assert.equal(exports.bidCompleteness({bid_rule_version:1,sections,items:[{version_no:2,status:"WITHDRAWN"},{version_no:1,status:"SUBMITTED"}]}),"0 / 2 类");
});
test("classified confirmation sends exact draft version rather than overwriting its files",()=>{
 const src=fs.readFileSync(new URL("../src/components/classified-bid-panel.tsx",import.meta.url),"utf8");
 assert.match(src,/expected_draft_version:confirmed.row_version/);
 assert.match(src,/bid_rule_version:confirmed.bid_rule_version\}/);
 assert.doesNotMatch(src,/bid_rule_version:confirmed.bid_rule_version,files:/);
 assert.match(src,/disabled=\{!canEdit\|\|!ack\}/);
});
