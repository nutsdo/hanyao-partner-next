"use client";
import {useEffect,useState} from "react";
import { Banner,Select,Typography } from "@douyinfe/semi-ui";
import {readPartnerResponse} from "@/components/workspace-layout";
import type {ProductOption,ResourceList} from "@/lib/supply-directory";

export default function SupplyProductSelect({materialID,value,onChange,disabled=false}:{materialID:number;value?:number;onChange:(p?:ProductOption)=>void;disabled?:boolean}){
 const [search,setSearch]=useState(""),[rows,setRows]=useState<ProductOption[]>([]),[loading,setLoading]=useState(false),[error,setError]=useState("");
 useEffect(()=>{
  const controller=new AbortController();
  setRows([]);setError("");
  if(!materialID||disabled){setLoading(false);return;}
  setLoading(true);
  const q=new URLSearchParams({material_id:String(materialID),keyword:search,limit:"100"});
  void fetch("/api/partner/material-products/options?"+q,{cache:"no-store",signal:controller.signal}).then(readPartnerResponse<ResourceList<ProductOption>>).then(r=>{if(!controller.signal.aborted)setRows(r.items||[])}).catch(e=>{if(!controller.signal.aborted)setError(e instanceof Error?e.message:"产品选项读取失败")}).finally(()=>{if(!controller.signal.aborted)setLoading(false)});
  return()=>controller.abort();
 },[materialID,search,disabled]);
 const options=rows.map(p=>({value:p.product_id,label:[p.code,p.name,p.brand_name,p.model].filter(Boolean).join(" · ")}));
 if(value&&!options.some(o=>o.value===value))options.unshift({value,label:"已关联产品 #"+value});
 return <div style={{width:"100%"}}>
 <Select style={{width:"100%"}} value={value} placeholder="选择已登记产品（可不选）" showClear filter remote onSearch={setSearch} optionList={options} disabled={disabled||!materialID} loading={loading} onChange={v=>{if(!v)onChange(undefined);else{if(loading)return;const p=rows.find(r=>r.product_id===Number(v)&&r.material_id===materialID);if(p)onChange(p);}}}/>
 {error?<Banner type="warning" fullMode={false} closeIcon={null} description={error}/>:<Typography.Text size="small" type="secondary">不选择具体产品时按标准物资供货。</Typography.Text>}
 </div>;
}
