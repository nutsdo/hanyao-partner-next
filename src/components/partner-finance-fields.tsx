"use client";
import type { ReactNode } from "react";
import { Form, Input, Select, Typography } from "@douyinfe/semi-ui";
import type { FinanceFields } from "@/lib/partner-finance";
const inputFields: {key:keyof FinanceFields;label:string;max:number;required?:boolean;fixed?:boolean}[]=[
 {key:"taxpayer_number",label:"纳税人识别号",max:30,required:true,fixed:true},
 {key:"invoice_title",label:"发票抬头",max:200,required:true},
 {key:"invoice_address",label:"开票地址",max:500},
 {key:"invoice_phone",label:"开票电话",max:50},
 {key:"account_name",label:"账户名称",max:200,required:true,fixed:true},
 {key:"bank_name",label:"开户银行",max:200,required:true},
 {key:"bank_account",label:"银行账号",max:40,required:true},
 {key:"bank_address",label:"开户地址",max:500},
 {key:"bank_code",label:"银行联行号",max:12}
];
export function PartnerFinanceFields({value,onChange,disabled,attachment}:{value:FinanceFields;onChange:(f:FinanceFields)=>void;disabled?:boolean;attachment:ReactNode}){
 const set=(key:keyof FinanceFields,v:string)=>onChange({...value,[key]:v});
 const select=(key:keyof FinanceFields,label:string,values:string[])=><div className="admission-field"><Form.Label text={label} required/><Select value={value[key]||undefined} disabled={disabled} optionList={values.map(v=>({label:v,value:v}))} onChange={v=>set(key,String(v||""))}/></div>;
 const render=(items:typeof inputFields)=>items.map(f=><div className="admission-field" key={f.key}><Form.Label text={f.label} required={f.required}/><Input value={value[f.key]||""} maxLength={f.max} disabled={disabled||f.fixed} onChange={v=>set(f.key,v)}/></div>);
 return <><Typography.Title heading={5}>税务及开票信息</Typography.Title><div className="admission-grid">{select("taxpayer_type","纳税人类型",["一般纳税人","小规模纳税人","其他"])}{select("invoice_type","发票类型",["增值税专用发票","增值税普通发票"])}{render(inputFields.slice(0,4))}</div><Typography.Title heading={5}>对公银行账户</Typography.Title><div className="admission-grid">{render(inputFields.slice(4))}<div className="admission-field admission-wide"><Form.Label text="开户证明" required/>{attachment}</div></div></>;
}
