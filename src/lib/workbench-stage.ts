import type { WorkbenchProject } from "@/lib/workbench-projects";
import type { PartnerAwardRevision,PartnerAwardReceipt,PartnerAwardObjection,PartnerAwardFinalAcceptance } from "@/lib/iam-client";

const terminalRoundLabels:Record<string,string>={FAILED:"已流标",VOIDED:"已废标",TERMINATED:"已终止",CLOSED:"已关闭",COMPLETED:"已完成"};
type ProgressColor="green"|"grey"|"red"|"amber"|"blue";
type Progress={label:string;color:ProgressColor;ended:boolean};
const progress=(label:string,color:ProgressColor,ended=false):Progress=>({label,color,ended});
const roundStatus=(p:WorkbenchProject)=>p.bidHistory?.round_status||p.registration?.round_status||"";
const deadline=(p:WorkbenchProject)=>p.bidHistory?.bid_deadline_at||p.bid?.bid_deadline_at||p.notice?.bid_deadline_at;
const bidClosed=(p:WorkbenchProject,now:number)=>{const d=deadline(p);return !!d&&Number.isFinite(Date.parse(d))&&now>=Date.parse(d);};
export function workbenchRegistrationState(p:WorkbenchProject){
  const status=p.registration?.status||"";
  if(status==="APPROVED"||status==="REJECTED"||status==="DRAFT")return status;
  if(["SUBMITTED","UNDER_REVIEW","PENDING","PENDING_REVIEW"].includes(status))return "PENDING";
  if(["WITHDRAWN","CANCELLED","CANCELED","EXPIRED"].includes(status))return "CLOSED";
  return "UNKNOWN";
}
export function projectCanEditBid(p:WorkbenchProject,now:number){
 return p.registration?.status==="APPROVED"&&!p.bidError&&!p.award&&!p.bidHistory?.award_result
   &&!terminalRoundLabels[roundStatus(p)]&&!bidClosed(p,now)
   &&p.bidHistory?.can_edit===true;
}
export function workbenchBidState(p:WorkbenchProject,now:number){
 if(p.bidError)return "UNKNOWN";
 if(terminalRoundLabels[roundStatus(p)]||p.award||p.bidHistory?.award_result)return "CLOSED";
 if(bidClosed(p,now))return "CLOSED";
 const h=p.bidHistory;
 if(!h)return "UNKNOWN";
 if(h.addendum_decision_pending)return "DECISION_PENDING";
 if(h.addendum_resubmit_required||h.addendum_original_invalid)return "RESUBMIT";
 if(h.unacknowledged_changes&&projectCanEditBid(p,now))return "ACK_PENDING";
 if(p.bid?.status==="SUBMITTED")return "SUBMITTED";
 if(h.draft)return "DRAFT";
 if(p.bid?.status==="WITHDRAWN")return "WITHDRAWN";
 return projectCanEditBid(p,now)?"WAIT":"READ_ONLY";
}
export function projectProgress(p:WorkbenchProject,now:number):Progress{
 const closed=terminalRoundLabels[roundStatus(p)];
 if(closed&&["FAILED","VOIDED","TERMINATED"].includes(roundStatus(p)))return progress(closed,"grey",true);
 if(p.award)return progress("已中标","green",true);
 if(p.bidHistory?.award_result?.status==="WON")return progress("已中标，待通知书","green",true);
 if(p.bidHistory?.award_result?.status==="NOT_WON")return progress("未中标","grey",true);
 if(closed)return progress(closed,"grey",true);
 const registration=workbenchRegistrationState(p);
 if(registration==="REJECTED")return progress("报名未通过","red",true);
 if(registration==="CLOSED")return progress("报名已结束","grey",true);
 if(registration==="DRAFT")return progress("报名草稿","amber");
 if(registration==="PENDING")return progress("报名审核中","amber");
 if(registration!=="APPROVED"||p.bidError||!p.bidHistory)return progress("进度待确认","grey");
 // Bid cutoff closes submission, not the whole project. Await authoritative results/events.
 if(bidClosed(p,now))return progress("投标已截止，等待后续结果","blue");
 switch(workbenchBidState(p,now)){
  case "DECISION_PENDING":return progress("补遗影响待决定","amber");
  case "RESUBMIT":return progress(p.bidHistory.addendum_resubmit_required?"要求重新投标":"原投标无效","amber");
  case "ACK_PENDING":return progress("公告待知悉","amber");
  case "SUBMITTED":return progress("已投标","blue");
  case "DRAFT":return progress("草稿待提交","blue");
  case "WITHDRAWN":return progress("已撤回","grey");
  case "WAIT":return progress("待投标","blue");
  default:return progress("当前不可编辑投标","grey");
 }
}
export type AwardReceiptState="WAIT"|"DONE"|"DISPUTED"|"WAIT_REVISION"|"ACK_DECISION"|"FINAL_ACCEPT"|"UNKNOWN";

export function awardReceiptState(revisions:PartnerAwardRevision[],receipt?:PartnerAwardReceipt,objection?:PartnerAwardObjection,finalAcceptance?:PartnerAwardFinalAcceptance):AwardReceiptState{
 const latest=[...revisions].sort((a,b)=>b.version_no-a.version_no)[0];
 if(latest){
  if(!latest.active_for_receipt)return "UNKNOWN";
  if(!latest.receipt_result)return "WAIT";
  if(latest.receipt_result==="RECEIVED"||latest.final_accepted)return "DONE";
  if(latest.receipt_result!=="DISPUTED")return "UNKNOWN";
  if(!latest.resolution)return "DISPUTED";
  if(!latest.supplier_acknowledged)return "ACK_DECISION";
  return latest.resolution==="ACCEPTED"?"WAIT_REVISION":"FINAL_ACCEPT";
 }
 if(!receipt)return "WAIT";
 if(receipt.result==="RECEIVED"||finalAcceptance)return "DONE";
 if(receipt.result!=="DISPUTED"||!objection)return "UNKNOWN";
 if(objection.status==="PENDING")return "DISPUTED";
 if(objection.status!=="RESOLVED"||!objection.resolution)return "UNKNOWN";
 if(!objection.supplier_acknowledged)return "ACK_DECISION";
 return objection.resolution==="ACCEPTED"?"WAIT_REVISION":"FINAL_ACCEPT";
}

export function projectAction(p:WorkbenchProject,now:number){
 const base=`/workbench/projects/${p.roundID}`;
 if(["FAILED","VOIDED","TERMINATED"].includes(roundStatus(p)))return {label:"查看轮次详情",href:base};
 if(p.award)return {label:p.awardReceiptState==="ACK_DECISION"?"查看异议处理决定":p.awardReceiptState==="FINAL_ACCEPT"?"查看最终接受事项":p.needsReceipt===true?"签收通知书":"查看通知书",href:`${base}?tab=award`};
 if(p.bidHistory?.award_result)return {label:"查看中标结果",href:`${base}?tab=award`};
 if(terminalRoundLabels[roundStatus(p)])return {label:"查看轮次详情",href:base};
 if(p.registration?.status!=="APPROVED")return {label:"查看报名",href:`/workbench/registrations?round_id=${p.roundID}`};
 const state=workbenchBidState(p,now);
 if(state==="DECISION_PENDING"||state==="ACK_PENDING")return {label:state==="DECISION_PENDING"?"查看补遗决定":"查看待知悉公告",href:`${base}?tab=communication`};
 if(state==="RESUBMIT"&&projectCanEditBid(p,now))return {label:"查看重提要求",href:`${base}?tab=bids`};
 return {label:projectCanEditBid(p,now)?p.bidHistory?.draft?"继续投标":"提交投标":"查看投标",href:`${base}?tab=bids`};
}
