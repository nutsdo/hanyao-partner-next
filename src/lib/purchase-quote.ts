import type { PortalBidQuote, PortalPurchaseList, PortalTechnicalResponse, PortalQuoteTerms } from "@/lib/iam-client";
const valid=/^(0|[1-9][0-9]{0,17})(\.[0-9]{1,6})?$/;
const scale=BigInt(1000000), max=BigInt(Number.MAX_SAFE_INTEGER);
function fixed(value:string):bigint{
  if(!valid.test(value))throw new Error("数量或含税单价无效，最多保留六位小数");
  const [whole, fraction=""]=value.split(".");
  return BigInt(whole)*scale+BigInt(fraction.padEnd(6,"0"));
}
export function lineAmountCent(quantity:string,price:string):number{
  const qty=fixed(quantity);
  if(qty<=BigInt(0))throw new Error("采购数量必须大于0");
  const numerator=qty*fixed(price)*BigInt(100),denominator=scale*scale;
  const amount=(numerator+denominator/BigInt(2))/denominator;
  if(amount>max)throw new Error("报价金额超出允许范围");
  return Number(amount);
}
export function quotePrices(list?:PortalPurchaseList|null,quote?:PortalBidQuote|null):Record<number,string>{
  if(!list||quote?.lot_item_version_id!==list.version_id)return {};
  return Object.fromEntries((quote.items||[]).map(r=>[r.item_id,r.unit_price]));
}
export function quoteResponses(list?:PortalPurchaseList|null,quote?:PortalBidQuote|null):Record<number,PortalTechnicalResponse>{
  if(!list||quote?.lot_item_version_id!==list.version_id)return {};
  return Object.fromEntries((quote.items||[]).filter(r=>r.response).map(r=>[r.item_id,r.response!]));
}
export function quoteTerms(list?:PortalPurchaseList|null,quote?:PortalBidQuote|null):Record<number,PortalQuoteTerms>{
  if(!list||quote?.lot_item_version_id!==list.version_id)return {};
  return Object.fromEntries((quote.items||[]).map(r=>[r.item_id,{tax_rate:r.tax_rate??undefined,freight_included:r.freight_included??undefined,installation_included:r.installation_included??undefined}]));
}
function validateTerms(terms:PortalQuoteTerms,required:boolean,sortNo:number):PortalQuoteTerms{
  const rate=terms.tax_rate?.trim();
  if(rate&&(!valid.test(rate)||fixed(rate)>BigInt(100)*scale))throw new Error("第"+sortNo+"项税率必须在0～100%之间，最多6位小数");
  if(required&&(!rate||typeof terms.freight_included!=="boolean"||typeof terms.installation_included!=="boolean"))throw new Error("第"+sortNo+"项必须填写税率、运费及安装费是否包含");
  return {tax_rate:rate||undefined,freight_included:terms.freight_included??undefined,installation_included:terms.installation_included??undefined};
}
export function buildPurchaseQuote(list:PortalPurchaseList|undefined|null,prices:Record<number,string>,required:boolean,responses:Record<number,PortalTechnicalResponse>={},terms:Record<number,PortalQuoteTerms>={}):PortalBidQuote{
  if(!list?.items.length)throw new Error("正式采购清单尚不可用");
  const items:NonNullable<PortalBidQuote["items"]>=[],lines:NonNullable<PortalBidQuote["lines"]>=[];
  let total=BigInt(0);
  for(const row of list.items){
    const price=prices[row.item_id]?.trim()||"";
    const response=responses[row.item_id];
    const priceTerms=validateTerms(terms[row.item_id]||{},required,row.sort_no);
    if(price===""){
      if(required)throw new Error("请填写全部采购清单项目的含税单价");
      if(priceTerms.tax_rate!==undefined||priceTerms.freight_included!==undefined||priceTerms.installation_included!==undefined)throw new Error("第"+row.sort_no+"项已填写价格条件，请先填写含税单价再保存草稿");

      // Drafts may omit entire rows, but must not silently discard entered responses.
      if(response&&Object.entries(response).some(([key,value])=>key==="response_attributes"?Object.values(value||{}).some(v=>String(v).trim()!==""):value!==undefined&&String(value).trim()!=="")){
        throw new Error("第"+row.sort_no+"项已填写技术响应，请先填写含税单价再保存草稿");
      }
      continue;
    }
    const amount=lineAmountCent(row.quantity,price);
    total+=BigInt(amount);
    if(total>max)throw new Error("合计报价超出允许范围");
    if(required&&row.brand_required&&!response?.brand_name?.trim())throw new Error('第'+row.sort_no+'项必须填写品牌');
    if(required&&row.model_required&&!response?.model?.trim())throw new Error('第'+row.sort_no+'项必须填写型号');
    if(required&&row.deviation_required&&!response?.technical_deviation)throw new Error('第'+row.sort_no+'项必须选择技术偏离');
    if((response?.technical_deviation==='NEGATIVE'||response?.technical_deviation==='MIXED')&&!response.deviation_description?.trim())throw new Error('第'+row.sort_no+'项负偏离或混合偏离必须填写说明');
    if(required&&row.deviation_required)for(const f of row.attribute_snapshot||[])if(f.required&&(!response?.response_attributes?.[f.code]?.trim()||(f.data_type==="MULTI_ENUM"&&response.response_attributes[f.code].trim()==="[]")))throw new Error('第'+row.sort_no+'项缺少技术响应：'+f.name);
    items.push({item_id:row.item_id,unit_price:price,...priceTerms,...(response?{response}:{})});
    lines.push({...row,unit_price:price,amount_cent:amount,...priceTerms,...(response?{response}:{})});
  }
  if(required&&total<=BigInt(0))throw new Error("含税总报价必须大于0");
  return {currency:"CNY",lot_item_version_id:list.version_id,items,lines,total_amount_cent:Number(total)};
}
