import assert from "node:assert/strict";
import fs from "node:fs";
import {test} from "node:test";
import vm from "node:vm";
import ts from "typescript";
const source=ts.transpileModule(fs.readFileSync(new URL("../src/lib/purchase-quote.ts",import.meta.url),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017}}).outputText;
const exports={};vm.runInNewContext(source,{exports,BigInt,Number});
const {lineAmountCent,quotePrices,quoteResponses,quoteTerms,buildPurchaseQuote}=exports;
const list={version_id:2,items:[{item_id:11,quantity:"1.5",material_name:"管件"},{item_id:12,quantity:"2",material_name:"螺栓"}]};
const termsFor=list=>Object.fromEntries(list.items.map(r=>[r.item_id,{tax_rate:"13",freight_included:false,installation_included:true}]));
test("line amounts round to integer cents, including half cents",()=>{
 assert.equal(lineAmountCent("1.5","0.01"),2);
 assert.equal(lineAmountCent("3","0.333333"),100);
 for(const price of ["-1","1e3","0.1234567","90071992547409.92"])assert.throws(()=>lineAmountCent("1",price));
 assert.throws(()=>lineAmountCent("0","1"));
});
test("drafts can omit items; final quotes require every item and positive total",()=>{
 assert.equal(buildPurchaseQuote(list,{11:"0.01"},false).total_amount_cent,2);
 assert.throws(()=>buildPurchaseQuote(list,{11:"0.01"},true,{},termsFor(list)));
 assert.throws(()=>buildPurchaseQuote(list,{11:"0",12:"0"},true,{},termsFor(list)));
 const quote=buildPurchaseQuote(list,{11:"0.01",12:"0.02",999:"100"},true,{},termsFor(list));
 assert.equal(quote.total_amount_cent,6);
 assert.equal(quote.items.length,2);
 assert.equal(quote.lot_item_version_id,2);
 assert.equal(quote.lines[0].quantity,"1.5");
});
test("an old list quote never populates a new list",()=>{
 const quote=buildPurchaseQuote(list,{11:"1",12:"2"},true,{},termsFor(list));
 assert.equal(quotePrices(list,quote)[11],"1");
 assert.equal(Object.keys(quotePrices({...list,version_id:3},quote)).length,0);
});

const requiredList={version_id:8,items:[
 {item_id:81,sort_no:1,material_code:"MAT1",material_name:"水泵",quantity:"2",brand_required:true,model_required:true,deviation_required:true,attribute_snapshot:[{code:"power",name:"功率",data_type:"DECIMAL",required:true}]},
 {item_id:82,sort_no:2,material_code:"MAT1",material_name:"水泵",quantity:"3",brand_required:true,model_required:true,deviation_required:true,attribute_snapshot:[{code:"phase",name:"相数",data_type:"MULTI_ENUM",required:true}]}
]};
const responses={81:{brand_name:"A",model:"A1",technical_deviation:"NONE",response_attributes:{power:"50"}},82:{brand_name:"B",model:"B2",technical_deviation:"NEGATIVE",deviation_description:"偏离说明",response_attributes:{phase:'["3"]'}}};
test("repeated material has independent prices and responses, frozen by line and list version",()=>{
 const q=buildPurchaseQuote(requiredList,{81:"100",82:"200"},true,responses,termsFor(requiredList));
 assert.equal(q.total_amount_cent,80000);
 assert.equal(q.items[0].response.brand_name,"A");
 assert.equal(q.items[1].response.brand_name,"B");
 assert.equal(quoteResponses(requiredList,q)[82].model,"B2");
 assert.equal(Object.keys(quoteResponses({...requiredList,version_id:9},q)).length,0);
});
test("final quote validates frozen brand, model, deviation and required attributes",()=>{
 const prices={81:"100",82:"200"};
 for(const invalid of [
  {...responses,81:{...responses[81],brand_name:""}},
  {...responses,81:{...responses[81],model:""}},
  {...responses,81:{...responses[81],technical_deviation:undefined}},
  {...responses,82:{...responses[82],deviation_description:""}},
  {...responses,81:{...responses[81],response_attributes:{}}},
  {...responses,82:{...responses[82],response_attributes:{phase:"[]"}}}
 ])assert.throws(()=>buildPurchaseQuote(requiredList,prices,true,invalid,termsFor(requiredList)));
});
test("draft refuses to silently discard an entered response with no price",()=>{
 assert.throws(()=>buildPurchaseQuote(requiredList,{81:"100"},false,responses),/第2项已填写技术响应/);
 const draft=buildPurchaseQuote(requiredList,{81:"100"},false,{81:responses[81]});
 assert.equal(draft.items[0].response.brand_name,"A");
 assert.equal(draft.items.length,1);
});

test("optional linked product and version survive draft quotation roundtrip without changing the amount",()=>{
 const linked={...responses,81:{...responses[81],product_id:31,product_row_version:7}};
 const q=buildPurchaseQuote(requiredList,{81:"100",82:"200"},true,linked,termsFor(requiredList));
 assert.equal(q.items[0].response.product_id,31);
 assert.equal(q.items[0].response.product_row_version,7);
 assert.equal(q.total_amount_cent,80000);
 assert.equal(quoteResponses(requiredList,q)[81].product_id,31);
 assert.equal(quoteResponses(requiredList,q)[82].product_id,undefined);
});

test("tax rate and freight/installation flags are explicit and preserve zero and false",()=>{
 const prices={11:"1",12:"2"};
 const terms=termsFor(list);
 terms[11]={tax_rate:"0",freight_included:false,installation_included:false};
 const quote=buildPurchaseQuote(list,prices,true,{},terms);
 assert.equal(quote.items[0].tax_rate,"0");
 assert.equal(quote.items[0].freight_included,false);
 assert.equal(quoteTerms(list,quote)[11].installation_included,false);
 assert.equal(Object.keys(quoteTerms({...list,version_id:3},quote)).length,0);
 assert.throws(()=>buildPurchaseQuote(list,prices,true,{},{}),/必须填写税率/);
 assert.throws(()=>buildPurchaseQuote(list,prices,true,{},{...terms,11:{...terms[11],tax_rate:"101"}}),/税率必须/);
 assert.throws(()=>buildPurchaseQuote(list,prices,true,{},{...terms,11:{...terms[11],freight_included:undefined}}),/必须填写税率/);
 assert.equal(buildPurchaseQuote(list,prices,false).items[0].tax_rate,undefined);
});
