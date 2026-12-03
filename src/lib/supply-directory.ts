export interface MaterialOption {
 material_id:number;code:string;name:string;specification:string;unit:string;precision:number;
}
export interface ProductOption {
 product_id:number;material_id:number;code:string;name:string;brand_name?:string;model?:string;manufacturer?:string;origin?:string;
 specification?:string;attributes?:Record<string,string>;warranty_months?:number;row_version:number;
}
export interface ResourceList<T>{items:T[];total:number}
export type SupplyType='MANUFACTURER'|'AUTHORIZED_AGENT'|'DISTRIBUTOR'|'TRADER'|'OTHER';
export type SupplyStatus='ACTIVE'|'DISABLED';
export interface SupplyRecord {
 partner_material_id:number;material_id:number;material_code:string;material_name:string;unit:string;
 product_id?:number;product_name?:string;product_model?:string;partner_material_code?:string;partner_material_name?:string;
 supply_type:SupplyType;lead_time_days?:number;minimum_order_quantity?:string;reference_price?:string;reference_price_date?:string;
 warranty_months?:number;status:SupplyStatus;remark?:string;row_version:number;
 qualification_status:'UNVERIFIED'|'QUALIFIED'|'UNQUALIFIED';qualification_remark?:string;qualified_at?:string;effective:boolean;
}
export const supplyTypes=[{value:"MANUFACTURER",label:"制造商"},{value:"AUTHORIZED_AGENT",label:"授权代理商"},{value:"DISTRIBUTOR",label:"经销商"},{value:"TRADER",label:"贸易商"},{value:"OTHER",label:"其他"}];
export const supplyQualifications={UNVERIFIED:"未确认",QUALIFIED:"合格",UNQUALIFIED:"不合格"};
export function supplyPayload(r:SupplyRecord){
 return {partner_material_id:r.partner_material_id||undefined,row_version:r.row_version,material_id:r.material_id,product_id:r.product_id,
 partner_material_code:r.partner_material_code,partner_material_name:r.partner_material_name,supply_type:r.supply_type,
 lead_time_days:r.lead_time_days,minimum_order_quantity:r.minimum_order_quantity,reference_price:r.reference_price,reference_price_date:r.reference_price_date,
 warranty_months:r.warranty_months,status:r.status,remark:r.remark};
}
