export type PartnerContract={
 link_id:number;contract_id:number;contract_no:string;contract_name:string;contract_status:string;version_no:number;
 pricing_mode:string;currency_code:string;contract_amount_cent?:number|null;
 round_id:number;round_no:number;tender_name:string;lot_name:string;linked_at:string;
 signed_date?:string;effective_date?:string;start_date?:string;end_date?:string;completed_at?:string;terminated_at?:string;
};
export const contractStatuses:Record<string,string>={EFFECTIVE:"已生效",CHANGING:"变更中",COMPLETED:"已完成",TERMINATED:"已终止",CANCELLED:"已取消"};
export const pricingModes:Record<string,string>={FIXED_TOTAL:"固定总价",UNIT_PRICE:"单价合同",FRAMEWORK:"框架合同"};
export function contractStatusText(value:string){return contractStatuses[value]||"状态待确认";}
export function contractAmountText(c:PartnerContract){
 if(c.pricing_mode!=="FIXED_TOTAL")return "非固定总价";
 if(c.contract_amount_cent==null||!Number.isSafeInteger(c.contract_amount_cent)||c.contract_amount_cent<0)return "—";
 const raw=String(c.contract_amount_cent).padStart(3,"0");
 return raw.slice(0,-2).replace(/\B(?=(\d{3})+(?!\d))/g,",")+"."+raw.slice(-2)+" "+(c.currency_code==="CNY"?"元":c.currency_code||"");
}
export function filterContracts(items:PartnerContract[],filters:{keyword:string;status:string;roundID:string}){
 const word=filters.keyword.trim().toLowerCase();
 return items.filter(r=>(!filters.status||r.contract_status===filters.status)&&(!filters.roundID||String(r.round_id)===filters.roundID)&&(!word||[r.contract_no,r.contract_name,r.tender_name,r.lot_name].some(v=>v.toLowerCase().includes(word))));
}
