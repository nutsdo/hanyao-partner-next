export type FinanceFields = {
 taxpayer_type: string; taxpayer_number: string; invoice_title: string; invoice_type: string;
 invoice_address: string; invoice_phone: string; account_name: string; bank_name: string;
 bank_account: string; bank_address: string; bank_code: string; bank_proof_file_id: string;
};
export type FinanceResponse = { finance?: FinanceFields | null; row_version: number; updated_at?: string };
export type FinanceChange = { row_version:number; account_id:string; changed_at:string; before?:FinanceFields; after:FinanceFields };
export const emptyFinance: FinanceFields = { taxpayer_type:"",taxpayer_number:"",invoice_title:"",invoice_type:"",invoice_address:"",invoice_phone:"",account_name:"",bank_name:"",bank_account:"",bank_address:"",bank_code:"",bank_proof_file_id:"" };
export const financeLabels: [keyof FinanceFields,string][] = [
 ["taxpayer_type","纳税人类型"],["taxpayer_number","纳税人识别号"],["invoice_title","发票抬头"],["invoice_type","发票类型"],["invoice_address","开票地址"],["invoice_phone","开票电话"],["account_name","账户名称"],["bank_name","开户银行"],["bank_account","银行账号"],["bank_address","开户地址"],["bank_code","银行联行号"]
];
export function financeDefaults(name:string,credit:string,address:string,phone:string,finance?:Partial<FinanceFields>|null):FinanceFields {
 return {...emptyFinance,...finance,account_name:name.trim(),taxpayer_number:credit.trim().toUpperCase(),invoice_title:finance?.invoice_title||name.trim(),invoice_address:finance?.invoice_address??address,invoice_phone:finance?.invoice_phone??phone};
}
export function validateFinance(f:FinanceFields):string {
 if (!["一般纳税人","小规模纳税人","其他"].includes(f.taxpayer_type)) return "请选择纳税人类型";
 if (!["增值税专用发票","增值税普通发票"].includes(f.invoice_type)) return "请选择发票类型";
 if (!f.taxpayer_number.trim()||!f.invoice_title.trim()||!f.account_name.trim()||!f.bank_name.trim()) return "请填写完整开票及对公账户信息";
 if (!/^[0-9]{6,40}$/.test(f.bank_account.trim())) return "请输入有效的银行账号（6–40位数字）";
 if (f.bank_code.trim()&&!/^[0-9]{12}$/.test(f.bank_code.trim())) return "银行联行号必须为12位数字";
 if (!/^[1-9][0-9]*$/.test(f.bank_proof_file_id)) return "请上传开户证明";
 return "";
}
export function maskAccount(value:string){return value ? "**** "+value.slice(-4) : "—";}
