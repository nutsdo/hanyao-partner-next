import type { PortalBidFile, PortalBidQuote, PortalBidSection, PublicNotice, PortalBidHistory } from "@/lib/iam-client";

// Monetary fields are converted with decimal strings, never floating point
// multiplication. JSON integers must remain exact in the browser.
export function amountToCent(value: string): number | undefined {
  const v=value.trim();
  if(!v)return undefined;
  if(!/^\d+(?:\.\d{1,2})?$/.test(v))throw new Error("金额须为非负数字，最多保留两位小数");
  const [whole,decimal=""]=v.split(".");
  const cent=BigInt(whole)*BigInt(100)+BigInt(decimal.padEnd(2,"0"));
  if(cent>BigInt(Number.MAX_SAFE_INTEGER))throw new Error("金额超出允许范围");
  return Number(cent);
}
export function centToAmount(value?: number | null): string {
  if(value===null||value===undefined)return "";
  if(!Number.isSafeInteger(value)||value<0)throw new Error("报价金额超出可安全显示范围");
  return String(Math.floor(value/100))+"."+String(value%100).padStart(2,"0");
}
export type QuoteFields={ total:string; untaxed:string; tax:string };
export function quoteFields(q?:PortalBidQuote|null):QuoteFields{
  return {total:centToAmount(q?.total_amount_cent),untaxed:centToAmount(q?.untaxed_amount_cent),tax:centToAmount(q?.tax_amount_cent)};
}
export function buildQuote(fields:QuoteFields,enabled:boolean):PortalBidQuote|undefined{
  if(!enabled)return undefined;
  const total=amountToCent(fields.total),untaxed=amountToCent(fields.untaxed),tax=amountToCent(fields.tax);
  if(total===undefined&&untaxed===undefined&&tax===undefined)return undefined;
  if(total===undefined||total<=0)throw new Error("请填写大于0的含税总报价");
  if((untaxed!==undefined&&untaxed>total)||(tax!==undefined&&tax>total))throw new Error("不含税金额或税额不得超过含税总报价");
  if(untaxed!==undefined&&tax!==undefined&&untaxed!==total-tax)throw new Error("含税总报价应等于不含税金额与税额之和");
  return {currency:"CNY",total_amount_cent:total,untaxed_amount_cent:untaxed,tax_amount_cent:tax};
}
export function incompleteBid(sections:PortalBidSection[],files:PortalBidFile[],quote?:PortalBidQuote):string {
  if(!sections.length)return "分类规则尚未取得";
  if(files.length>20)return "最多上传20份投标文件";
  if(sections.some(s=>s.required&&!files.some(f=>f.document_type===s.bid_type)))return "请补齐所有必交标书";
  if(sections.some(s=>s.bid_type==="PRICE")&&(!quote||!files.some(f=>f.document_type==="PRICE")))return "请填写报价并上传价格标附件";
  return "";
}

export const bidTypeName=(v:string)=>(({COMMERCIAL:"商务标",TECHNICAL:"技术标",PRICE:"价格标"} as Record<string,string>)[v]||v);
export function publicBidRequirement(notice?:PublicNotice|null):string{
  if(!notice?.bid_rule_version)return "分类规则不可用";
  return notice.bid_sections?.map(s=>bidTypeName(s.bid_type)+(s.required?"（必交）":"（选交）")).join("、")||"分类规则待核实";
}
export function bidCompleteness(history?:PortalBidHistory):string{
  if(!history?.bid_rule_version||!history.sections?.length)return "—";
  const latest=[...(history.items||[])].sort((a,b)=>b.version_no-a.version_no)[0];
  if(latest?.status==="SUBMITTED")return "已提交";
  const files=history.draft?.files||[];
  const done=history.sections.filter(s=>files.some(f=>f.document_type===s.bid_type)&&(s.bid_type!=="PRICE"||!!history.draft?.quote)).length;
  return done+" / "+history.sections.length+" 类";
}
