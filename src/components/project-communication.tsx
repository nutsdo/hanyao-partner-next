"use client";

import { WorkbenchAttachment } from "@/components/workbench-attachment";

import { useCallback, useEffect, useRef, useState } from "react";
import { Banner, Button, Empty, Form, Input, Modal, Space, Table, Tag, TextArea, Typography, Upload } from "@douyinfe/semi-ui";
import { LoadingState } from "@/components/loading-state";
import { readPartnerResponse } from "@/components/workspace-layout";
import { uploadPortalFile } from "@/components/project-bids";
import { LinkButton } from "@/components/link-button";
import { formatPortalDate, noticeTypeText } from "@/lib/partner-display";
import type { PortalBidHistory, PortalPurchaseRow, PortalPurchaseList } from "@/lib/iam-client";

const {Title,Text,Paragraph}=Typography;
interface QuestionAttachment {file_id:number;file_name:string;file_size:number;mime_type:string;}
interface Question {
 attachments:QuestionAttachment[];
 question_id:number;notice_id:number;subject:string;content:string;status:string;answer_notice_id?:number;created_at:string;
 bid_rule_version?:number;lot_item_version_id?:number;document_ids?:number[];notice_version_no?:number;
 lot_item_version_no?:number;document_versions?:{document_id:number;title?:string;file_name?:string;version_no?:number;status:string;available:boolean}[];
}
interface ChangeNotice {
 attachments:{attachment_id:number;file_name:string;file_size:number;mime_type:string}[];
 available_at?:string;read_at?:string;before_snapshot?:Record<string,string>;after_snapshot?:Record<string,string>;
 previous_list?:PortalPurchaseList;current_list?:PortalPurchaseList;
 notice_id:number;version_no:number;notice_type:string;title:string;content:string;published_at:string;acknowledged_at?:string;previous_list_version_id?:number;list_version_id?:number;
}
interface DecisionHistory {version_no:number;original_valid:boolean;resubmit_required:boolean;reason:string;comparison_basis?:string;decided_at:string;}
interface Impact {
 history:DecisionHistory[];
 notice_id:number;submission_id:number;submission_version:number;original_valid?:boolean;resubmit_required?:boolean;reason?:string;comparison_basis?:string;decided_at?:string;
}
interface Communication {
 question_deadline_at?:string;can_ask:boolean;can_acknowledge:boolean;questions:Question[];notices:ChangeNotice[];impacts:Impact[];
}
const errorText=(err:unknown)=>err instanceof Error?err.message:"操作失败，请刷新后重试";

export function ProjectPurchaseList({roundID}:{roundID:string}){
 const [history,setHistory]=useState<PortalBidHistory>();
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(true);
 useEffect(()=>{
  const controller=new AbortController();
  void (async()=>{try{
    const data=await readPartnerResponse<PortalBidHistory>(await fetch(`/api/partner/tender-rounds/${roundID}/bid-submissions`,{cache:"no-store",signal:controller.signal}));
    if(!controller.signal.aborted)setHistory(data);
  }catch(e){if(!controller.signal.aborted)setError(errorText(e));}finally{if(!controller.signal.aborted)setBusy(false);}})();
  return ()=>controller.abort();
 },[roundID]);
 const list=history?.purchase_list;
 if(busy&&!history)return <LoadingState message="正在读取采购清单…"/>;
 return <div className="workspace-project-panel" aria-busy={busy}>
  <div className="workspace-toolbar"><div><Title heading={5}>正式采购清单</Title><Text type="secondary">清单以正式发布的版本为准</Text></div>{list&&<Tag color="blue">V{list.version_no} · 正式版本</Tag>}</div>
  {error&&<Banner type="danger" fullMode={false} description={error}/>}
  {list?<><Table<PortalPurchaseRow> rowKey="item_id" pagination={false} dataSource={list.items} columns={[
    {title:"序号",dataIndex:"sort_no"},{title:"物资编码",dataIndex:"material_code"},{title:"物资名称",dataIndex:"material_name"},{title:"规格型号",dataIndex:"specification"},{title:"单位",dataIndex:"unit"},{title:"采购数量",dataIndex:"quantity"},{title:"采购要求",render:(_,r)=><Space vertical align="start">{Object.entries(r.attributes||{}).map(([key,value])=><Text key={key}>{key}：{value}</Text>)}{r.technical_requirements&&<Paragraph>技术要求：{r.technical_requirements}</Paragraph>}{r.acceptance_requirements&&<Paragraph>验收要求：{r.acceptance_requirements}</Paragraph>}{r.delivery_requirements&&<Paragraph>交付要求：{r.delivery_requirements}</Paragraph>}</Space>}
  ]}/><div className="workspace-form-actions"><LinkButton theme="solid" href={`/workbench/projects/${roundID}?tab=bids`}>查看投标及逐项报价</LinkButton></div></>:!busy&&!error&&<Empty title="暂无正式采购清单"/>}
 </div>;
}

export default function ProjectCommunication({roundID,requestedNoticeID=""}:{roundID:string;requestedNoticeID?:string}){
 const [data,setData]=useState<Communication>();
 const [busy,setBusy]=useState(true);
 const [error,setError]=useState("");
 const [message,setMessage]=useState("");
 const [subject,setSubject]=useState("");
 const [content,setContent]=useState("");
 const [ask,setAsk]=useState(false);
 const [attachments,setAttachments]=useState<{file_id:number;file_name:string}[]>([]);
 const [uploading,setUploading]=useState(false);
 const uploadingRef=useRef(false);
 const [selectedQuestion,setSelectedQuestion]=useState<Question>();
 const [selected,setSelected]=useState<ChangeNotice>();
 const [ack,setAck]=useState<ChangeNotice>();
 const [historyImpact,setHistoryImpact]=useState<Impact>();
 const running=useRef(false);
 const url=`/api/partner/tender-rounds/${roundID}/communication`;
 const load=useCallback(async(signal?:AbortSignal)=>{
  setBusy(true);setError("");
  try{const next=await readPartnerResponse<Communication>(await fetch(url,{cache:"no-store",signal}));if(!signal?.aborted)setData(next);}
  catch(e){if(!signal?.aborted)setError(errorText(e));}finally{if(!signal?.aborted)setBusy(false);}
 },[url]);
 useEffect(()=>{const controller=new AbortController();void load(controller.signal);return()=>controller.abort();},[load]);
 const openNotice=useCallback(async(notice:ChangeNotice)=>{
  setSelected(notice);
  if(running.current)return;
  try{
   const next=await readPartnerResponse<Communication>(await fetch(url+"/read",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({notice_id:notice.notice_id})}));
   setData(next);
   setSelected(current=>current?.notice_id===notice.notice_id?next.notices.find(n=>n.notice_id===notice.notice_id):current);
  }catch(e){setError("公告打开记录保存失败："+errorText(e));}
 },[url]);
 const openedFromInbox=useRef("");
 useEffect(()=>{
  if(!requestedNoticeID){openedFromInbox.current="";return;}
  if(busy||!data||openedFromInbox.current===requestedNoticeID)return;
  openedFromInbox.current=requestedNoticeID;
  const notice=data.notices.find(n=>String(n.notice_id)===requestedNoticeID);
  if(notice)void openNotice(notice);
  else setError("该公告不存在或当前账号无权查看");
 },[requestedNoticeID,busy,data,openNotice]);
 async function act(path:string,body:unknown,success:string){
  if(running.current)return;
  running.current=true;setBusy(true);setError("");setMessage("");
  try{
   const next=await readPartnerResponse<Communication>(await fetch(url+path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}));
   setData(next);setMessage(success);setAsk(false);setAck(undefined);setSubject("");setContent("");setAttachments([]);
  }catch(e){setError(errorText(e));}finally{running.current=false;setBusy(false);}
 }
 async function addAttachments(chosen:File[]){
  if(uploadingRef.current||running.current||!data?.can_ask||!chosen.length)return;
  if(attachments.length+chosen.length>10){setError("单个答疑问题最多上传10份附件");return;}
  uploadingRef.current=true;setUploading(true);setError("");
  try{for(const f of chosen){const id=await uploadPortalFile(f);setAttachments(old=>[...old,{file_id:id,file_name:f.name}]);}}
  catch(e){setError(errorText(e));}finally{uploadingRef.current=false;setUploading(false);}
 }
 if(busy&&!data)return <LoadingState message="正在读取答疑与变更公告…"/>;
 return <div className="workspace-project-panel" aria-busy={busy}>
  {busy&&<LoadingState message="正在处理公告业务…" variant="compact"/>}
  <div className="workspace-toolbar"><div><Title heading={5}>答疑、澄清及补遗</Title><Text type="secondary">答疑截止：{formatPortalDate(data?.question_deadline_at)}</Text></div><Space><Button onClick={()=>void load()} disabled={busy}>刷新</Button><Button theme="solid" disabled={busy||!data?.can_ask} onClick={()=>setAsk(true)}>提交问题</Button></Space></div>
  {error&&<Banner type="danger" fullMode={false} closeIcon={null} description={error}/>}
  {message&&<Banner type="success" fullMode={false} closeIcon={null} description={message}/>}
  {data&&!data.can_ask&&<Banner type="info" fullMode={false} closeIcon={null} description="当前答疑未开放、已截止或账号没有提交权限；仍可查看本企业问题与正式公告。"/>}
  <section className="workspace-panel workspace-inline-message">
   <Title heading={5}>本企业问题</Title>
   <Table<Question> rowKey="question_id" size="small" pagination={false} dataSource={data?.questions||[]} empty={<Empty title="暂无问题"/>} columns={[
    {title:"问题",render:(_,r)=><Space vertical align="start"><Text strong>{r.subject}</Text><Paragraph ellipsis={{rows:2,expandable:true}} style={{maxWidth:480}}>{r.content}</Paragraph></Space>},
    {title:"提交时间",render:(_,r)=>formatPortalDate(r.created_at)},
    {title:"状态",render:(_,r)=><Tag color={r.status==="ANSWERED"?"green":"orange"}>{r.status==="ANSWERED"?"已正式答复":"待答复"}</Tag>},
    {title:"正式答复",render:(_,r)=>{const n=data?.notices.find(n=>n.notice_id===r.answer_notice_id);return <Space><Button theme="borderless" onClick={()=>setSelectedQuestion(r)}>问题详情{r.attachments?.length?"（"+r.attachments.length+"份附件）":""}</Button>{n&&<Button theme="borderless" onClick={()=>void openNotice(n)}>查看澄清</Button>}</Space>;}}
   ]}/>
  </section>
  <section className="workspace-panel workspace-inline-message"><Title heading={5}>正式澄清与补遗</Title>
   <Table<ChangeNotice> rowKey="notice_id" size="small" pagination={false} dataSource={data?.notices||[]} empty={<Empty title="暂无正式公告"/>} columns={[
    {title:"版本",render:(_,r)=>"V"+r.version_no},{title:"类型",render:(_,r)=><Tag>{noticeTypeText(r.notice_type)}</Tag>},{title:"公告标题",dataIndex:"title"},
    {title:"发布时间",render:(_,r)=>formatPortalDate(r.published_at)},
    {title:"企业打开状态",render:(_,r)=><Tag color={r.read_at?"green":"grey"}>{r.read_at?"已打开":"未打开"}</Tag>},{title:"知悉状态",render:(_,r)=><Tag color={r.acknowledged_at?"green":"orange"}>{r.acknowledged_at?"已知悉":"待知悉"}</Tag>},
    {title:"操作",render:(_,r)=><Space><Button theme="borderless" onClick={()=>void openNotice(r)}>查看详情</Button>{!r.acknowledged_at&&data?.can_acknowledge&&<Button theme="borderless" onClick={()=>setAck(r)}>确认知悉</Button>}</Space>}
   ]}/>
  </section>
  <section className="workspace-panel workspace-inline-message"><Title heading={5}>原投标处理决定</Title>
   <Table<Impact> rowKey={r=>r?String(r.notice_id)+":"+r.submission_id:""} size="small" pagination={false} dataSource={data?.impacts||[]} empty={<Empty title="暂无受补遗影响的投标"/>} columns={[
    {title:"补遗",render:(_,r)=>data?.notices.find(n=>n.notice_id===r.notice_id)?.title||"变更公告"},
    {title:"原投标",render:(_,r)=>"V"+r.submission_version},
    {title:"原投标效力",render:(_,r)=><Tag color={r.original_valid===undefined?"orange":r.original_valid?"green":"red"}>{r.original_valid===undefined?"待决定":r.original_valid?"有效":"无效"}</Tag>},
    {title:"是否要求重提",render:(_,r)=>r.resubmit_required===undefined?"待决定":r.resubmit_required?"要求重提":"不要求重提"},
    {title:"处理依据",render:(_,r)=><Space vertical align="start"><Text>{r.reason||"—"}</Text>{r.comparison_basis&&<Text type="secondary">{r.comparison_basis}</Text>}</Space>},
    {title:"处理时间",render:(_,r)=>formatPortalDate(r.decided_at)}, {title:"历史",render:(_,r)=><Button theme="borderless" disabled={!r.history?.length} onClick={()=>setHistoryImpact(r)}>查看历史</Button>}
   ]}/>
   <Text type="secondary">确认知悉不等于接受补遗或重新提交投标。原投标效力与是否要求重提为发标人的独立决定。</Text>
   <div className="workspace-form-actions"><LinkButton href={`/workbench/projects/${roundID}?tab=bids`}>前往投标文件</LinkButton></div>
  </section>
  <Modal visible={ask} title="提交答疑问题" onCancel={()=>{if(!uploading)setAsk(false);}} okText="提交问题" confirmLoading={busy} okButtonProps={{disabled:!subject.trim()||!content.trim()||!data?.can_ask||uploading}} onOk={()=>void act("/questions",{subject,content,attachment_ids:attachments.map(f=>f.file_id)},"问题已提交，等待正式答复。")}>
   <Form.Label text="问题标题" required/><Input value={subject} maxLength={300} onChange={setSubject}/><Form.Label text="问题内容" required/><TextArea rows={5} maxLength={5000} value={content} onChange={setContent}/><Form.Label text="补充材料"/>{attachments.map(f=><div key={f.file_id} className="workspace-toolbar"><Text>{f.file_name}</Text><Button theme="borderless" disabled={busy||uploading} onClick={()=>setAttachments(old=>old.filter(a=>a.file_id!==f.file_id))}>移除</Button></div>)}
   <Upload action="" uploadTrigger="custom" multiple fileList={[]} disabled={uploading||busy||!data?.can_ask} accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.zip" onChange={({fileList})=>void addAttachments(fileList.map(f=>f.fileInstance).filter((f):f is File=>!!f))}><Button loading={uploading} disabled={busy||uploading}>上传答疑附件</Button></Upload>
   <Paragraph type="secondary">提问仅本企业及有权采购人员可见，正式答复向有权合作商统一发布。</Paragraph>
  </Modal>
  <Modal visible={!!selectedQuestion} title={selectedQuestion?.subject||"问题详情"} onCancel={()=>setSelectedQuestion(undefined)} footer={<Button onClick={()=>setSelectedQuestion(undefined)}>关闭</Button>}>
   {selectedQuestion&&<><Text type="secondary">{formatPortalDate(selectedQuestion.created_at)}</Text><Paragraph style={{whiteSpace:"pre-wrap"}}>{selectedQuestion.content}</Paragraph>
   <Title heading={6}>提问时适用的版本记录</Title>
   <Space vertical align="start">
     <Text>正式公告：{selectedQuestion.notice_version_no?`V${selectedQuestion.notice_version_no} · `:""}编号 {selectedQuestion.notice_id||"—"}</Text>
     <Text>投标规则版本：{selectedQuestion.bid_rule_version?`V${selectedQuestion.bid_rule_version}`:"未记录"}</Text>
     <Text>采购清单版本：{selectedQuestion.lot_item_version_no?`V${selectedQuestion.lot_item_version_no} · `:""}{selectedQuestion.lot_item_version_id?`记录编号 ${selectedQuestion.lot_item_version_id}`:"未记录"}</Text>
     <Text>关联招标文件版本记录</Text>
     {selectedQuestion.document_versions?.length?<Table rowKey="document_id" pagination={false} size="small" dataSource={selectedQuestion.document_versions} columns={[
       {title:"文件名称",render:(_,r)=><Space vertical align="start"><Text>{r.title||"历史文件信息不可用"}</Text>{r.file_name&&<Text type="secondary">{r.file_name}</Text>}</Space>},
       {title:"版本",render:(_,r)=>r.version_no?`V${r.version_no}`:"—"},
       {title:"记录编号",dataIndex:"document_id"},
       {title:"当前状态",render:(_,r)=><Tag color={r.available?"green":"grey"}>{r.available?"当前可查看":r.status==="REPLACED"?"已替换":r.status==="REVOKED"?"已撤销":"不可访问"}</Tag>}
     ]}/>:<Text type="secondary">{selectedQuestion.document_ids?.length?selectedQuestion.document_ids.join("、"):"未记录"}</Text>}
     <Text type="secondary">以上来自提交问题时保存的版本引用；不是当前招标文件版本，也不代表历史文件仍可下载。</Text>
     <LinkButton href={`/workbench/projects/${roundID}?tab=documents`} theme="borderless">查看当前可访问的招标文件</LinkButton>
     {selectedQuestion.answer_notice_id&&data?.notices.some(n=>n.notice_id===selectedQuestion.answer_notice_id)&&<Button theme="borderless" onClick={()=>{const n=data.notices.find(n=>n.notice_id===selectedQuestion.answer_notice_id);setSelectedQuestion(undefined);if(n)void openNotice(n);}}>查看正式答复公告</Button>}
   </Space><Title heading={6}>补充材料</Title>{(selectedQuestion.attachments||[]).map(f=>{const urlPath=url+"/questions/"+selectedQuestion.question_id+"/files/"+f.file_id+"/stream";return <WorkbenchAttachment key={f.file_id} name={f.file_name} mime={f.mime_type} url={urlPath}/>;})}{!selectedQuestion.attachments?.length&&<Text type="secondary">暂无附件</Text>}</>}
  </Modal>
  <Modal visible={!!selected} width={1080} title={selected?.title||"公告详情"} onCancel={()=>setSelected(undefined)} footer={<Button onClick={()=>setSelected(undefined)}>关闭</Button>}>
   {selected&&<><Text type="secondary">V{selected.version_no} · {noticeTypeText(selected.notice_type)} · {formatPortalDate(selected.published_at)}</Text><Paragraph style={{whiteSpace:"pre-wrap",marginTop:16}}>{selected.content}</Paragraph>
   {selected.attachments?.length>0&&<><Title heading={6}>正式公告附件</Title>{selected.attachments.map(f=>{const path=url+"/notices/"+selected.notice_id+"/attachments/"+f.attachment_id+"/stream";return <WorkbenchAttachment key={f.attachment_id} name={f.file_name} mime={f.mime_type} url={path}/>;})}</>}
   {selected.available_at&&<Text type="secondary">站内通知可用时间：{formatPortalDate(selected.available_at)}</Text>}
   {selected.read_at&&<Text type="secondary" style={{display:"block"}}>本企业首次打开：{formatPortalDate(selected.read_at)}</Text>}
   {selected.before_snapshot&&selected.after_snapshot&&<><Title heading={6}>时间变更对照</Title><Table pagination={false} rowKey="key" size="small" dataSource={Object.entries({registration_deadline_at:"报名截止",bid_deadline_at:"投标截止",opening_at:"开标时间",question_deadline_at:"答疑截止",opening_COMMERCIAL_at:"商务标开标",opening_TECHNICAL_at:"技术标开标",opening_PRICE_at:"价格标开标"}).filter(([key])=>selected.before_snapshot?.[key]!==selected.after_snapshot?.[key]).map(([key,label])=>({key,label,before:formatPortalDate(selected.before_snapshot?.[key]),after:formatPortalDate(selected.after_snapshot?.[key])}))} columns={[{title:"项目",dataIndex:"label"},{title:"变更前",dataIndex:"before"},{title:"变更后",dataIndex:"after"}]}/></>}
{selected.previous_list_version_id!==selected.list_version_id&&<Banner type="info" fullMode={false} description="采购清单已更新，请查看正式清单并按当前版本报价。"/>}{(selected.previous_list||selected.current_list)&&<><Title heading={5}>补遗前后采购清单</Title><Text type="secondary">完整原始清单版本，预算及参考价格不公开。序号为各版本内顺序。</Text>{[selected.previous_list,selected.current_list].map((list,i)=><section key={i} style={{marginTop:16}}><Space><Title heading={6}>{i===0?"变更前":"变更后"}</Title>{list&&<Tag>V{list.version_no}</Tag>}</Space>{list?<Table<PortalPurchaseRow> rowKey="item_id" pagination={false} size="small" dataSource={list.items} columns={[{title:"序号",dataIndex:"sort_no"},{title:"编码",dataIndex:"material_code"},{title:"物资名称",dataIndex:"material_name"},{title:"规格",dataIndex:"specification"},{title:"单位",dataIndex:"unit"},{title:"数量",dataIndex:"quantity"},{title:"采购要求",render:(_,r)=><Space vertical align="start">{Object.entries(r.attributes||{}).map(([key,value])=><Text key={key}>{key}：{value}</Text>)}{r.technical_requirements&&<Paragraph>{r.technical_requirements}</Paragraph>}{r.acceptance_requirements&&<Paragraph>{r.acceptance_requirements}</Paragraph>}{r.delivery_requirements&&<Paragraph>{r.delivery_requirements}</Paragraph>}</Space>} ]}/>:<Empty title="无清单版本"/>}</section>)}</>}
   {selected.acknowledged_at&&<Text type="secondary">知悉时间：{formatPortalDate(selected.acknowledged_at)}</Text>}</>}
  </Modal>
  <Modal visible={!!historyImpact} width={900} title="原投标处理决定历史" onCancel={()=>setHistoryImpact(undefined)} footer={<Button onClick={()=>setHistoryImpact(undefined)}>关闭</Button>}>
   <Table<DecisionHistory> rowKey="version_no" size="small" pagination={false} dataSource={historyImpact?.history||[]} columns={[{title:"决定版本",render:(_,r)=>"V"+r.version_no},{title:"原投标",render:(_,r)=>r.original_valid?"有效":"无效"},{title:"重提",render:(_,r)=>r.resubmit_required?"要求":"不要求"},{title:"依据",dataIndex:"reason"},{title:"跨版本依据",dataIndex:"comparison_basis"},{title:"决定时间",render:(_,r)=>formatPortalDate(r.decided_at)}]}/>
  </Modal>
  <Modal visible={!!ack} title="确认知悉变更公告" onCancel={()=>setAck(undefined)} okText="确认知悉" confirmLoading={busy} onOk={()=>{if(ack)void act("/acknowledge",{notice_id:ack.notice_id},"已记录本企业知悉时间。");}}>
   <Paragraph>{ack?.title}</Paragraph><Paragraph>仅记录本企业已知悉该正式公告，不改变原投标效力，也不代表已重新提交。</Paragraph>
  </Modal>
 </div>;
}
