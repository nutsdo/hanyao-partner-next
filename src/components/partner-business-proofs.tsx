"use client";
import { Empty } from "@douyinfe/semi-ui";
import { WorkbenchAttachment } from "@/components/workbench-attachment";
import type { BusinessProof } from "@/lib/partner-business-records";

export function PartnerBusinessProofs({documents,base}:{documents:BusinessProof[];base:string}){
  return documents.length ? <div className="workbench-attachment-grid">{documents.map(doc=><WorkbenchAttachment key={doc.document_id} name={doc.original_name} mime={doc.mime_type} url={base+"/documents/"+encodeURIComponent(doc.document_id)+"/stream"}/>)}</div> : <Empty title="暂无证明附件"/>;
}
