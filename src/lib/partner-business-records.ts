import type { FileItem } from "@douyinfe/semi-ui/lib/es/upload";
import { uploadCertificate } from "@/lib/partner-upload";

export type BusinessProof={document_id:string;file_id:string;original_name:string;mime_type:string};
export type QualificationSnapshot={qualification_id:number;qualification_name:string;certificate_no:string;review_status:string;valid_to?:string;document_id?:number};
export type CooperationApplication={application_id:string;cooperation_type_code:string;business_scope:string;description:string;status:string;submitted_at:string;reviewed_at?:string;review_remark:string;row_version:number;qualifications:QualificationSnapshot[];documents:BusinessProof[]};
export type PerformanceFields={project_name:string;project_type:string;customer_name:string;project_location?:string;contract_amount_cent?:number|null;signed_at?:string;completion_date?:string;performance_status:string;description?:string};
export type Performance=PerformanceFields&{performance_id:string;row_version:number;documents:BusinessProof[]};
export const performanceTypes:Record<string,string>={MATERIAL_EQUIPMENT:"设备及材料供应",CONSTRUCTION:"工程施工",DESIGN_CONSULTING:"设计咨询",OTHER_SERVICE:"其他专业服务"};
export const performanceStatuses:Record<string,string>={COMPLETED:"已完成",IN_PROGRESS:"进行中"};

export async function uploadBusinessProofs(files:FileItem[]|undefined,cache:WeakMap<File,string>):Promise<string[]>{
  const result:string[]=[];
  for(const item of files||[]){
    const file=item.fileInstance;
    if(!file)throw new Error("证明文件无效，请重新选择");
    let id=cache.get(file);
    if(!id){
      const uploaded=await uploadCertificate(file);
      if(!Number.isSafeInteger(uploaded)||uploaded<=0)throw new Error("上传文件编号超出安全范围");
      id=String(uploaded);cache.set(file,id);
    }
    if(result.includes(id))throw new Error("证明文件重复");
    result.push(id);
  }
  return result;
}

export function parsePerformanceAmount(raw:string|undefined):number|null{
  const value=(raw||"").trim();
  if(!value)return null;
  if(!/^\d{1,14}(\.\d{1,2})?$/.test(value))throw new Error("合同金额应为非负金额，最多两位小数");
  const [whole,fraction=""]=value.split(".");
  const cents=BigInt(whole)*BigInt(100)+BigInt(fraction.padEnd(2,"0"));
  if(cents>BigInt(Number.MAX_SAFE_INTEGER))throw new Error("合同金额超出有效范围");
  return Number(cents);
}


export function filterPerformances(items:Performance[],filters:{type:string;status:string;keyword:string}):Performance[]{
  const keyword=filters.keyword.trim().toLowerCase();
  return items.filter(row=>(!filters.type||row.project_type===filters.type)
    &&(!filters.status||row.performance_status===filters.status)
    &&(!keyword||[row.project_name,row.customer_name,row.project_location||""].some(value=>value.toLowerCase().includes(keyword))));
}
