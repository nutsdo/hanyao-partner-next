"use client";
import { useState } from "react";
import { Button, Input, Select, Tabs, Table, Tag, Space } from "@douyinfe/semi-ui";
import { IconSearch } from "@douyinfe/semi-icons";
import { LoadingState } from "@/components/loading-state";
import { LinkButton } from "@/components/link-button";
import { formatPortalDate, procurementCategoryText, registrationStatusText, formatPortalAmount } from "@/lib/partner-display";
import { bidCompleteness, publicBidRequirement } from "@/lib/classified-bid";
import { workbenchBidState, workbenchRegistrationState, projectAction, projectCanEditBid, type WorkbenchProject } from "@/lib/workbench-projects";

const statusOptions = {
  registration: [{value:"ALL",label:"全部报名"},{value:"PENDING",label:"审核中"},{value:"APPROVED",label:"已通过"},{value:"REJECTED",label:"未通过"},{value:"DRAFT",label:"草稿"},{value:"CLOSED",label:"已结束"},{value:"UNKNOWN",label:"待确认"}],
  bid: [{value:"ALL",label:"全部投标"},{value:"WAIT",label:"待提交"},{value:"DRAFT",label:"草稿"},{value:"SUBMITTED",label:"已提交"},{value:"WITHDRAWN",label:"已撤回"},{value:"ACK_PENDING",label:"待知悉"},{value:"DECISION_PENDING",label:"补遗待决定"},{value:"RESUBMIT",label:"补遗影响"},{value:"CLOSED",label:"投标已截止/结束"},{value:"READ_ONLY",label:"当前不可编辑"},{value:"UNKNOWN",label:"待确认"}],
  award: [{value:"ALL",label:"全部中标"},{value:"WAIT",label:"待签收"},{value:"DONE",label:"已签收/接受"},{value:"DISPUTED",label:"异议待处理"},{value:"WAIT_REVISION",label:"待补发"},{value:"ACK_DECISION",label:"处理结果待知悉"},{value:"FINAL_ACCEPT",label:"待确认接受"},{value:"UNKNOWN",label:"待确认"}],
};
export function WorkbenchList({mode, projects, loading, now}: {mode:keyof typeof statusOptions;projects:WorkbenchProject[];loading:boolean;now:number}) {
  const [tab,setTab]=useState("ALL"), [status,setStatus]=useState("ALL"), [query,setQuery]=useState(""), [category,setCategory]=useState("ALL");
  const [filter,setFilter]=useState({query:"",category:"ALL",status:"ALL"});
  const options=statusOptions[mode];
  const state=(p:WorkbenchProject)=>{
    if(mode==="registration")return workbenchRegistrationState(p);
    if(mode==="award")return p.awardReceiptState||"UNKNOWN";
    return workbenchBidState(p,now);
  };
  const name=(p:WorkbenchProject)=>p.notice?.tender_name||p.award?.title||"项目公告暂不可用";
  const data=projects.filter(p=>(tab==="ALL"||state(p)===tab)&&(filter.status==="ALL"||state(p)===filter.status)&&(filter.category==="ALL"||p.notice?.procurement_category===filter.category)&&[name(p),p.notice?.tender_code,p.notice?.lot_name,p.award?.notice_no].join(" ").toLowerCase().includes(filter.query.toLowerCase()));
  return <section className="workspace-panel design-list">
    <Tabs activeKey={tab} onChange={setTab} tabList={options.map(o=>({itemKey:o.value,tab:o.label}))}/>
    <div className="workspace-filters">
      <Input prefix={<IconSearch/>} placeholder="请输入关键字" value={query} onChange={setQuery} onEnterPress={()=>setFilter({query:query.trim(),category,status})} showClear style={{width:240}}/>
      <Select value={status} onChange={v=>setStatus(String(v))} optionList={options.map(o=>({...o,label:o.value==="ALL"?"全部状态":o.label}))} style={{width:148}}/>
      {mode!=="award"&&<Select value={category} onChange={v=>setCategory(String(v))} optionList={[{value:"ALL",label:"全部项目类型"},...Array.from(new Set(projects.map(p=>p.notice?.procurement_category).filter((v):v is string=>!!v))).map(v=>({value:v,label:procurementCategoryText(v)}))]} style={{width:148}}/>}
      <Button theme="solid" onClick={()=>setFilter({query:query.trim(),category,status})}>查询</Button>
      <Button type="tertiary" theme="outline" onClick={()=>{setQuery("");setCategory("ALL");setStatus("ALL");setTab("ALL");setFilter({query:"",category:"ALL",status:"ALL"});}}>重置</Button>
    </div>
    {loading && projects.length === 0 ? <LoadingState message="正在加载业务记录…" variant="page"/> : <Table<WorkbenchProject> rowKey={p=>mode==="award"?String(p?.award?.notice_id):String(p?.roundID)} loading={loading} dataSource={data} pagination={{pageSize:10,showSizeChanger:true}} empty="暂无符合条件的记录" columns={[
      {title:"项目名称",render:(_,p)=>name(p)},
      {title:"标段",render:(_,p)=>p.notice?.lot_name||"—"},
      {title:"轮次",render:(_,p)=>p.notice?.round_no?"第 "+p.notice.round_no+" 轮":"—"},
      ...(mode==="registration"?[{title:"投标要求",render:(_:unknown,p:WorkbenchProject)=>publicBidRequirement(p.notice)}]:mode==="bid"?[{title:"提交版本",render:(_:unknown,p:WorkbenchProject)=>p.bidHistory?.draft?(p.bid?`V${p.bid.version_no} · 有草稿`:"草稿"):p.bid?`V${p.bid.version_no}`:"未提交"},{title:"文件情况",render:(_:unknown,p:WorkbenchProject)=>p.bidHistory?.bid_rule_version?bidCompleteness(p.bidHistory):p.bid?`${new Set(p.bid.files.map(f=>f.document_type)).size} 类文件`:"未正式提交"},{title:"投标截止",render:(_:unknown,p:WorkbenchProject)=>formatPortalDate(p.bidHistory?.bid_deadline_at||p.bid?.bid_deadline_at||p.notice?.bid_deadline_at)}]:[{title:"中标时间",render:(_:unknown,p:WorkbenchProject)=>formatPortalDate(p.award?.issued_at)},{title:"中标金额",render:(_:unknown,p:WorkbenchProject)=>p.award ? formatPortalAmount(p.award.award_amount_cent) : "—"}]),
      ...(mode==="bid"?[{title:"中标结果",render:(_:unknown,p:WorkbenchProject)=>p.bidHistory?.award_result?<Tag color={p.bidHistory.award_result.status==="WON"?"green":"grey"}>{p.bidHistory.award_result.status==="WON"?"已中标":"未中标"}</Tag>:"—"}]:[]),
      {title:mode==="award"?"签收状态":mode==="bid"?"投标状态":"审核状态",render:(_,p)=>{const s=state(p);return <Tag color={["APPROVED","DONE"].includes(s)?"green":s==="REJECTED"?"red":s==="SUBMITTED"?"blue":["PENDING","WAIT"].includes(s)?"amber":"grey"}>{mode==="registration"?registrationStatusText(p.registration?.status||""):options.find(o=>o.value===s)?.label||"待确认"}</Tag>}},
      {title:"操作",render:(_,p)=><Space wrap>{mode==="award"&&p.award?<LinkButton href={`/workbench/awards/${p.award.notice_id}`} theme="borderless">{p.needsReceipt?"查看通知书 / 签收":p.awardReceiptState==="ACK_DECISION"?"查看异议处理决定":p.awardReceiptState==="FINAL_ACCEPT"?"查看最终接受事项":"查看通知书"}</LinkButton>:mode==="bid"?<LinkButton href={`/workbench/bids?round_id=${p.roundID}`} theme="borderless">{projectCanEditBid(p,now)&&["WAIT","DRAFT","WITHDRAWN","RESUBMIT"].includes(state(p))?(p.bidHistory?.draft?"继续编辑":"编辑投标"):"查看详情"}</LinkButton>:<><LinkButton href={`/workbench/registrations?round_id=${p.roundID}`} theme="borderless">查看详情</LinkButton>{p.registration?.status==="APPROVED"&&<LinkButton href={projectAction(p,now).href} theme="borderless">{projectAction(p,now).label}</LinkButton>}</>}</Space>},
    ]}/>}
  </section>;
}
