"use client";

import { WorkbenchAttachment } from "@/components/workbench-attachment";

import { useRef, useState } from "react";
import { Banner, Button, Checkbox, Form, Input, Modal, Select, Space, Table, Tag, TextArea, Typography, Upload } from "@douyinfe/semi-ui";
import { IconUpload } from "@douyinfe/semi-icons";
import SupplyProductSelect from "@/components/supply-product-select";
import { readPartnerResponse } from "@/components/workspace-layout";
import { useCurrentTime } from "@/lib/use-current-time";
import { PartnerRequestError } from "@/lib/partner-response.mjs";
import { bidTypeName, centToAmount, incompleteBid } from "@/lib/classified-bid";
import { buildPurchaseQuote, lineAmountCent, quotePrices, quoteResponses, quoteTerms } from "@/lib/purchase-quote";
import type { PortalBidDraft, PortalBidFile, PortalBidHistory, PortalBidQuote, PortalBidSection, PortalBidSubmission, PortalPurchaseRow, PortalTechnicalResponse, PortalQuoteTerms, PublicNotice } from "@/lib/iam-client";
import { bidStatusText, formatPortalDate, sortBidHistory } from "@/lib/partner-display";

const {Title, Text, Paragraph}=Typography;
type View="main"|"confirm"|"history"|"detail";
const errorText=(e:unknown)=>e instanceof Error?e.message:"操作失败，请刷新后重试";

function QuoteSummary({quote}:{quote?:PortalBidQuote|null}){
  if(!quote)return null;
  return <><div className="design-info-grid workspace-panel workspace-inline-message">
    <div><Text type="secondary">币种</Text><strong>{quote.currency}</strong></div>
    <div><Text type="secondary">含税总报价（元）</Text><strong>{centToAmount(quote.total_amount_cent)}</strong></div>
    <div><Text type="secondary">不含税金额（元）</Text><strong>{centToAmount(quote.untaxed_amount_cent)||"—"}</strong></div>
    <div><Text type="secondary">税额（元）</Text><strong>{centToAmount(quote.tax_amount_cent)||"—"}</strong></div>
  </div>{quote.lines?.length ? <Table rowKey="item_id" size="small" pagination={false} dataSource={quote.lines} columns={[
    {title:"物资名称",dataIndex:"material_name"},{title:"规格",dataIndex:"specification"},{title:"单位",dataIndex:"unit"},{title:"数量",dataIndex:"quantity"},{title:"含税单价（元）",dataIndex:"unit_price"},{title:"税率",render:(_,r)=>r.tax_rate==null?"未记录":r.tax_rate+"%"},{title:"运费",render:(_,r)=>r.freight_included==null?"未记录":r.freight_included?"含运费":"不含运费"},{title:"安装费",render:(_,r)=>r.installation_included==null?"未记录":r.installation_included?"含安装":"不含安装"},{title:"金额（元）",render:(_,r)=>centToAmount(r.amount_cent)},{title:"技术响应",render:(_,r)=><Space vertical align="start">{r.response?.brand_name&&<Text>品牌：{r.response.brand_name}</Text>}{r.response?.model&&<Text>型号：{r.response.model}</Text>}{r.response?.technical_deviation&&<Text>偏离：{({NONE:"无偏离",POSITIVE:"正偏离",NEGATIVE:"负偏离",MIXED:"混合偏离"})[r.response.technical_deviation]}</Text>}{r.response?.deviation_description&&<Text>{r.response.deviation_description}</Text>}{Object.entries(r.response?.response_attributes||{}).map(([code,value])=><Text key={code}>{code}：{value}</Text>)}</Space>}
  ]}/> : null}</>;
}
function FilesTable({roundID,files}:{roundID:string;files:PortalBidFile[]}){
  return <Table<PortalBidFile> rowKey="file_id" dataSource={files} pagination={false} columns={[
    {title:"标书类型",render:(_,f)=>bidTypeName(f.document_type)},
    {title:"文件",render:(_,f)=><WorkbenchAttachment name={f.file_name} size={f.file_size} url={`/api/partner/tender-rounds/${roundID}/bid-files/${f.file_id}/stream`}/>},
  ]}/>;
}
export function ClassifiedBidPanel({roundID,initial,notice,uploadFile,onUpdated}:{
  roundID:string;initial:PortalBidHistory;notice:PublicNotice|null;uploadFile:(f:File)=>Promise<number>;onUpdated?:()=>void;
}){
  const [history,setHistory]=useState(initial);
  const [files,setFiles]=useState<PortalBidFile[]>(initial.draft?.files||[]);
  const [prices,setPrices]=useState(()=>quotePrices(initial.purchase_list,initial.draft?.quote));
  const [responses,setResponses]=useState(()=>quoteResponses(initial.purchase_list,initial.draft?.quote));
  const [terms,setTerms]=useState(()=>quoteTerms(initial.purchase_list,initial.draft?.quote));
  const patchTerms=(id:number,patch:Partial<PortalQuoteTerms>)=>{setTerms(old=>({...old,[id]:{...old[id],...patch}}));setDirty(true);};

  const [responseID,setResponseID]=useState<number>();
  const responseRow=history.purchase_list?.items.find(r=>r.item_id===responseID);
  const response=responseID?responses[responseID]||{}:{};
  const patchResponse=(patch:Partial<PortalTechnicalResponse>)=>{if(responseID){setResponses(old=>({...old,[responseID]:{...old[responseID],...patch}}));setDirty(true);}};
  const [remark,setRemark]=useState(initial.draft?.remark||"");
  const [dirty,setDirty]=useState(false);
  const [busy,setBusy]=useState(false);
  const [conflict,setConflict]=useState(false);
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");
  const [view,setView]=useState<View>("main");
  const [selected,setSelected]=useState<PortalBidSubmission|null>(null);
  const [confirmed,setConfirmed]=useState<PortalBidDraft|null>(null);
  const [ack,setAck]=useState(false);
  const [withdrawConfirm,setWithdrawConfirm]=useState(false);
  const running=useRef(false);
  const now=useCurrentTime();
  const items=sortBidHistory(history.items||[]);
  const latest=items[0];
  const sections=history.sections||[];
  const deadline=history.bid_deadline_at||notice?.bid_deadline_at;
  const closed=!!deadline&&now>=new Date(deadline).getTime();
  const price=sections.some(s=>s.bid_type==="PRICE");
  let completionError="";try{completionError=incompleteBid(sections,files,price?buildPurchaseQuote(history.purchase_list,prices,true,responses,terms):undefined);}catch(e){completionError=errorText(e);}
  let previewTotal="—";try{if(price)previewTotal=centToAmount(buildPurchaseQuote(history.purchase_list,prices,false,responses,terms).total_amount_cent);}catch{}
  const canEdit=Boolean(history.can_edit&&!closed&&!conflict&&!busy&&sections.length);
  const canWithdraw=Boolean(history.can_withdraw&&!closed&&!conflict&&!busy&&latest?.status==="SUBMITTED");
  const savedIDs=new Set(history.draft?.files.map(f=>f.file_id)||[]);
  const api=`/api/partner/tender-rounds/${roundID}`;
  const request=async<T,>(url:string,body:unknown):Promise<T>=>readPartnerResponse<T>(await fetch(api+url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}));
  const applyHistory=(data:PortalBidHistory)=>{
    setHistory(data);setFiles(data.draft?.files||[]);setPrices(quotePrices(data.purchase_list,data.draft?.quote));setResponses(quoteResponses(data.purchase_list,data.draft?.quote));setTerms(quoteTerms(data.purchase_list,data.draft?.quote));setResponseID(undefined);setRemark(data.draft?.remark||"");setDirty(false);setConflict(false);
  };
  const loadHistory=async()=>applyHistory(await readPartnerResponse<PortalBidHistory>(await fetch(api+"/bid-submissions",{cache:"no-store"})));
  const handleError=(e:unknown)=>{
    setError(errorText(e));
    if(e instanceof PartnerRequestError&&e.status===409){setConflict(true);setView("main");}
  };
  const refresh=async()=>{
    if(running.current)return;
    if(dirty&&!window.confirm("刷新将放弃尚未保存的修改，是否继续？"))return;
    running.current=true;setBusy(true);setError("");setMessage("");
    try{await loadHistory();setView("main");}catch(e){handleError(e);}finally{running.current=false;setBusy(false);}
  };
  const upload=async(section:PortalBidSection,chosen:File[])=>{
    if(!canEdit||running.current||!chosen.length)return;
    if(files.length+chosen.length>20){setError("最多上传20份投标文件");return;}
    running.current=true;setBusy(true);setError("");setMessage("");
    try{
      for(const f of chosen){
        const id=await uploadFile(f);
        setFiles(old=>[...old,{file_id:id,file_name:f.name,file_size:f.size,document_type:section.bid_type}]);setDirty(true);
      }
    }catch(e){handleError(e);}finally{running.current=false;setBusy(false);}
  };
  const save=async(confirm:boolean)=>{
    if(!canEdit||running.current)return;
    setError("");setMessage("");
    let quote:PortalBidQuote|undefined;
    try{quote=price?buildPurchaseQuote(history.purchase_list,prices,confirm,responses,terms):undefined;if(confirm){const incomplete=incompleteBid(sections,files,quote);if(incomplete)throw new Error(incomplete);}}catch(e){setError(errorText(e));return;}
    running.current=true;setBusy(true);
    try{
      const draft=await request<PortalBidDraft>("/bid-draft",{expected_version:latest?.version_no||0,expected_draft_version:history.draft?.row_version||0,bid_rule_version:history.bid_rule_version,files:files.map(f=>({file_id:f.file_id,document_type:f.document_type})),quote,remark});
      setHistory(h=>({...h,draft}));setFiles(draft.files);setPrices(quotePrices(history.purchase_list,draft.quote));setResponses(quoteResponses(history.purchase_list,draft.quote));setTerms(quoteTerms(history.purchase_list,draft.quote));setResponseID(undefined);setRemark(draft.remark);setDirty(false);
      if(confirm){setConfirmed(draft);setAck(false);setView("confirm");}else{setMessage("投标草稿已保存，刷新页面后可继续编辑。");}
    }catch(e){handleError(e);}finally{running.current=false;setBusy(false);}
  };
  const submit=async()=>{
    if(!confirmed||!ack||!canEdit||running.current)return;
    running.current=true;setBusy(true);setError("");setMessage("");
    try{
      const result=await request<PortalBidSubmission>("/bid-submissions",{expected_version:confirmed.base_version_no,expected_draft_version:confirmed.row_version,bid_rule_version:confirmed.bid_rule_version});
      setHistory(h=>({...h,items:sortBidHistory([result,...h.items.filter(i=>i.submission_id!==result.submission_id)]),draft:null,can_edit:false,can_withdraw:true}));
      setFiles([]);setPrices({});setResponses({});setTerms({});setResponseID(undefined);setRemark("");setConfirmed(null);setDirty(false);setView("main");onUpdated?.();
      setMessage("投标已正式提交，完整版本及报价已保存。");
      try{await loadHistory();}catch{setMessage("投标已提交，历史列表刷新失败，请手动刷新核对。");}
    }catch(e){handleError(e);}finally{running.current=false;setBusy(false);}
  };
  const withdraw=async()=>{
    if(!canWithdraw||running.current||!latest)return;
    running.current=true;setBusy(true);setWithdrawConfirm(false);setError("");setMessage("");
    try{
      const result=await request<PortalBidSubmission>("/bid-submissions/withdraw",{expected_version:latest.version_no});
      setHistory(h=>({...h,items:h.items.map(i=>i.submission_id===result.submission_id?result:i),can_withdraw:false,can_edit:!closed}));
      setFiles([]);setPrices({});setResponses({});setTerms({});setResponseID(undefined);setRemark("");setDirty(false);onUpdated?.();
      setMessage("本轮投标已整体撤回，历史版本保留。截止前可重新上传并提交。");
      try{await loadHistory();}catch{setMessage("投标已撤回，请刷新核对最新状态。");}
    }catch(e){handleError(e);}finally{running.current=false;setBusy(false);}
  };
  const changePrice=(key:number,value:string)=>{setPrices(old=>({...old,[key]:value}));setDirty(true);};
  const head=<div className="workspace-toolbar"><div><Title heading={4}>{notice?.tender_name||"投标文件"}</Title><Text type="secondary">{notice?.tender_code} {notice?.lot_name}</Text><br/><Text type="secondary">投标截止 {formatPortalDate(deadline)}</Text></div><Space wrap><Button disabled={busy} onClick={()=>void refresh()}>刷新</Button>{latest&&<Tag color={latest.status==="SUBMITTED"?"green":"grey"}>V{latest.version_no} · {bidStatusText(latest.status)}</Tag>}</Space></div>;
  const feedback=<>{error&&<Banner type="danger" closeIcon={null} fullMode={false} className="workspace-inline-message" description={error}/>}
    {conflict&&<Banner type="warning" closeIcon={null} fullMode={false} className="workspace-inline-message" description="数据版本或状态已变化，请刷新后再操作。"/>}
    {message&&<Banner type="success" closeIcon={null} fullMode={false} className="workspace-inline-message" description={message}/>}</>;
  if(view==="history")return <div className="workspace-project-panel">{head}{feedback}<div className="workspace-toolbar"><Title heading={5}>历史投标版本</Title><Button onClick={()=>setView("main")}>返回投标详情</Button></div>
    <Table<PortalBidSubmission> rowKey="submission_id" pagination={false} dataSource={items} columns={[
      {title:"版本",render:(_,r)=>"V"+r.version_no},{title:"规则版本",render:(_,r)=>r.bid_rule_version?"V"+r.bid_rule_version:"规则版本缺失"},{title:"状态",render:(_,r)=><Tag>{bidStatusText(r.status)}</Tag>},
      {title:"提交时间",render:(_,r)=>formatPortalDate(r.submitted_at)},{title:"撤回时间",render:(_,r)=>formatPortalDate(r.withdrawn_at)},
      {title:"文件数量",render:(_,r)=>r.files.length},{title:"操作",render:(_,r)=><Button theme="borderless" onClick={()=>{setSelected(r);setView("detail");}}>查看详情</Button>},
    ]}/></div>;
  if(view==="detail"&&selected)return <div className="workspace-project-panel">{head}<div className="workspace-toolbar"><Title heading={5}>投标版本 V{selected.version_no} · {bidStatusText(selected.status)}</Title><Button onClick={()=>setView("history")}>返回历史</Button></div>
    <Paragraph type="secondary">规则版本 {selected.bid_rule_version?"V"+selected.bid_rule_version:"规则版本缺失"} · 提交时间 {formatPortalDate(selected.submitted_at)} {selected.withdrawn_at&&"· 撤回时间 "+formatPortalDate(selected.withdrawn_at)}</Paragraph><FilesTable roundID={roundID} files={selected.files}/><QuoteSummary quote={selected.quote}/>{selected.remark&&<Paragraph>备注：{selected.remark}</Paragraph>}</div>;
  if(view==="confirm"&&confirmed)return <div className="workspace-project-panel">{head}{feedback}<Title heading={5}>正式提交确认 · V{confirmed.base_version_no+1}</Title><Text type="secondary">规则版本 V{confirmed.bid_rule_version} · 当前标段 / 轮次</Text>
    <Banner type="info" fullMode={false} closeIcon={null} className="workspace-inline-message" description="以下为服务器已保存的完整草稿。确认后统一生成不可修改的正式版本。"/>
    <FilesTable roundID={roundID} files={confirmed.files}/><QuoteSummary quote={confirmed.quote}/>{confirmed.remark&&<Paragraph>备注：{confirmed.remark}</Paragraph>}
    <Checkbox checked={ack} disabled={!canEdit} onChange={e=>setAck(!!e.target.checked)}>确认投标文件及报价真实、完整，并同意统一提交</Checkbox>
    <div className="workspace-form-actions"><Space><Button disabled={busy} onClick={()=>{setView("main");setAck(false);}}>返回修改</Button><Button theme="solid" disabled={!canEdit||!ack} loading={busy} onClick={()=>void submit()}>确认提交</Button></Space></div></div>;
  return <div className="workspace-project-panel">{head}{feedback}
    {closed&&<Banner type="info" fullMode={false} closeIcon={null} className="workspace-inline-message" description="投标时间窗已结束，不可编辑、提交或撤回；仅可查看本企业的投标版本及历史记录。"/>}
    {!closed&&!history.can_edit&&latest?.status!=="SUBMITTED"&&<Banner type="warning" fullMode={false} closeIcon={null} description="当前不在可投标时间窗内，或本账号无投标修改权限。"/>}
    {latest?.status==="SUBMITTED"&&<section className="workspace-panel workspace-inline-message"><Title heading={5}>已提交 · V{latest.version_no}</Title><Paragraph type="secondary">提交于 {formatPortalDate(latest.submitted_at)} · 规则版本 V{latest.bid_rule_version||history.bid_rule_version}</Paragraph><FilesTable roundID={roundID} files={latest.files}/><QuoteSummary quote={latest.quote}/></section>}
    {closed&&latest?.status!=="SUBMITTED"&&<div className="workspace-panel"><Title heading={5}>无有效投标版本</Title><Paragraph type="secondary">{latest?.status==="WITHDRAWN"?"最近版本已撤回，未恢复任何旧版本。":"本轮未正式提交投标。"}</Paragraph></div>}
    {(history.can_edit||!latest||latest.status==="WITHDRAWN")&&!closed&&<><div className="workspace-toolbar"><Title heading={5}>投标文件{closed?" · 只读":" · 草稿"}</Title><Text type="secondary">{dirty?"有未保存修改":history.draft?"已保存 "+formatPortalDate(history.draft.updated_at):"尚未保存"} · {completionError?"待完善":"已齐备"}</Text></div>
      {latest?.status==="WITHDRAWN"&&<Banner type="info" fullMode={false} closeIcon={null} description={closed?"已撤回，投标截止后不能重新提交。":"上一版本已整体撤回，未恢复任何旧版本。请重新上传附件并提交新版本。"} />}
      <Banner type="info" fullMode={false} closeIcon={null} className="workspace-inline-message" description="分类上传，统一正式提交。截止前可保存未完整草稿。"/>
      <div className="design-info-grid classified-bid-summary workspace-panel workspace-inline-message"><div><Text type="secondary">已上传文件类型</Text><strong>{sections.filter(s=>files.some(f=>f.document_type===s.bid_type)).length} / {sections.length}</strong></div><div><Text type="secondary">版本 / 规则</Text><strong>草稿 · V{history.bid_rule_version}</strong></div><div><Text type="secondary">投标截止</Text><strong>{formatPortalDate(deadline)}</strong></div></div>
      <div className="design-bid-files">
        {sections.map(s=><section key={s.bid_type} className="workspace-bid-upload">
          <Space><Title heading={5}>{bidTypeName(s.bid_type)}</Title><Tag color={s.required?"blue":"grey"}>{s.required?"必交":"选交"}</Tag></Space>
          {s.file_requirement&&<Paragraph type="secondary">{s.file_requirement}</Paragraph>}
          {files.filter(f=>f.document_type===s.bid_type).map(f=><div className="classified-bid-file" key={f.file_id}>{savedIDs.has(f.file_id)?<WorkbenchAttachment name={f.file_name} size={f.file_size} url={`${api}/bid-files/${f.file_id}/stream`} detail="已保存 · 当前草稿"/>:<div><strong>{f.file_name}</strong><br/><Text type="secondary" size="small">已上传 · 待保存</Text></div>}{!closed&&<Button theme="borderless" disabled={!canEdit} onClick={()=>{setFiles(old=>old.filter(i=>i.file_id!==f.file_id));setDirty(true);}}>移除</Button>}</div>)}
          {!closed&&<Upload action="" uploadTrigger="custom" multiple fileList={[]} accept=".pdf,.doc,.docx,.xls,.xlsx,.zip,.rar,.7z" disabled={!canEdit}
            onChange={({fileList})=>{const chosen=fileList.map(f=>f.fileInstance).filter((f):f is File=>!!f);void upload(s,chosen);}}>
            <Button icon={<IconUpload/>} disabled={!canEdit}>上传{bidTypeName(s.bid_type)}文件</Button>
          </Upload>}
        </section>)}
      </div>
      {price&&<section className="workspace-bid-upload workspace-inline-message"><div className="workspace-toolbar"><Title heading={5}>采购清单逐项报价</Title><Tag color="blue">{history.purchase_list?"正式清单 V"+history.purchase_list.version_no:"清单未取得"}</Tag></div>
      {history.draft?.quote?.lot_item_version_id && history.draft.quote.lot_item_version_id!==history.purchase_list?.version_id ? <Banner type="warning" fullMode={false} closeIcon={null} description="正式清单已更新，旧报价不自动沿用，请按新清单重新逐项填写。"/>:null}
      {history.purchase_list?<Table<PortalPurchaseRow> rowKey="item_id" size="small" pagination={false} dataSource={history.purchase_list.items} columns={[
        {title:"序号",dataIndex:"sort_no"},{title:"物资编码",dataIndex:"material_code"},{title:"物资名称",dataIndex:"material_name"},{title:"规格型号",dataIndex:"specification"},{title:"单位",dataIndex:"unit"},{title:"数量",dataIndex:"quantity"},{title:"含税单价（元） *",width:160,render:(_,r)=><Input aria-label={r.material_name+"含税单价"} value={prices[r.item_id]||""} disabled={!canEdit} onChange={v=>changePrice(r.item_id,v)} placeholder="必填"/>},{title:"合计（元）",render:(_,r)=>{try{return prices[r.item_id]?centToAmount(lineAmountCent(r.quantity,prices[r.item_id])):"—";}catch{return "无效金额";}}}
        ,{title:"税费及报价条件 *",width:200,render:(_,r)=><Space vertical align="start" spacing={4} style={{width:"100%"}}>
          <Input aria-label={r.material_name+"税率"} value={terms[r.item_id]?.tax_rate??""} disabled={!canEdit} onChange={v=>patchTerms(r.item_id,{tax_rate:v})} placeholder="税率（%），如13或0"/>
          <Select aria-label={r.material_name+"运费条件"} style={{width:"100%"}} disabled={!canEdit} placeholder="是否包含运费" value={terms[r.item_id]?.freight_included==null?undefined:terms[r.item_id].freight_included?"YES":"NO"} optionList={[{label:"含运费",value:"YES"},{label:"不含运费",value:"NO"}]} onChange={v=>patchTerms(r.item_id,{freight_included:v==="YES"?true:v==="NO"?false:undefined})}/>
          <Select aria-label={r.material_name+"安装条件"} style={{width:"100%"}} disabled={!canEdit} placeholder="是否包含安装费" value={terms[r.item_id]?.installation_included==null?undefined:terms[r.item_id].installation_included?"YES":"NO"} optionList={[{label:"含安装费",value:"YES"},{label:"不含安装费",value:"NO"}]} onChange={v=>patchTerms(r.item_id,{installation_included:v==="YES"?true:v==="NO"?false:undefined})}/>
        </Space>},{title:"交货地点",dataIndex:"delivery_location"},{title:"技术响应",render:(_,r)=><Button theme="borderless" disabled={!canEdit} onClick={()=>setResponseID(r.item_id)}>{responses[r.item_id]?.technical_deviation?"编辑响应":"填写响应"}</Button>}
      ]}/>:<Banner type="warning" fullMode={false} closeIcon={null} description="当前轮次未取得正式采购清单，请联系发标人。"/>}
      <div className="workspace-toolbar"><Text type="secondary">人民币 · 含税金额按行汇总</Text><Title heading={5}>含税总报价 ¥ {previewTotal}</Title></div><Banner type="info" fullMode={false} closeIcon={null} className="workspace-inline-message" description="清单数量、规格及单位不可修改；逐项填写含税单价、税率和是否包含运费及安装费，按行自动汇总。报价与价格标附件统一提交及封存。"/></section>}
      {completionError&&<Banner type="warning" fullMode={false} closeIcon={null} className="workspace-inline-message" description={completionError}/>}
      <div><Form.Label text="提交备注（选填）" name="classified-bid-remark"/><TextArea id="classified-bid-remark" rows={3} maxLength={2000} value={remark} disabled={!canEdit} onChange={v=>{setRemark(v);setDirty(true);}}/></div>
    </>}
    <div className="workspace-form-actions"><Space wrap><Button disabled={busy} onClick={()=>setView("history")}>查看历史</Button>{latest?.status==="SUBMITTED"&&<Button disabled={!canWithdraw} onClick={()=>setWithdrawConfirm(true)}>撤回投标</Button>}
      {(history.can_edit||!latest||latest.status==="WITHDRAWN")&&!closed&&<><Button disabled={!canEdit} loading={busy} onClick={()=>void save(false)}>保存草稿</Button><Button theme="solid" disabled={!canEdit||!!completionError} loading={busy} onClick={()=>void save(true)}>{latest?"重新提交投标":"正式提交"}</Button></>}</Space></div>
    <Modal visible={!!responseRow} title="逐项技术响应" width={720} okText="完成" onOk={()=>setResponseID(undefined)} onCancel={()=>setResponseID(undefined)}>
      {responseRow&&<Space vertical align="start" style={{width:"100%",maxHeight:"62vh",overflowY:"auto",paddingRight:8}}>
        <Text strong>{responseRow.material_name} · {responseRow.specification}</Text>
        {responseRow.technical_requirements&&<Text>技术要求：{responseRow.technical_requirements}</Text>}
        {responseRow.acceptance_requirements&&<Text>验收要求：{responseRow.acceptance_requirements}</Text>}
        {responseRow.delivery_requirements&&<Text>交付要求：{responseRow.delivery_requirements}</Text>}
        {responseRow.required_delivery_date&&<Text>要求交货日期：{responseRow.required_delivery_date}</Text>}
        {!!responseRow.attachment_snapshot?.length&&<div><Form.Label text="技术附件"/>{responseRow.attachment_snapshot.map(a=>{
          const href=`/api/partner/tender-rounds/${roundID}/purchase-list/${history.purchase_list?.version_id}/items/${responseRow.item_id}/attachments/${a.attachment_id}/stream`;
          return <WorkbenchAttachment key={a.attachment_id} name={a.name} mime={a.mime_type} url={href}/>;
        })}</div>}

        {!!responseRow.material_id&&<div style={{width:"100%"}}><Form.Label text="关联已登记产品"/><SupplyProductSelect materialID={responseRow.material_id} value={response.product_id} disabled={!canEdit} onChange={p=>{
          if(!p){patchResponse({product_id:undefined,product_row_version:undefined});return;}
          const allowed=new Set([...(responseRow.attribute_snapshot||[]).map(f=>f.code),...Object.keys(responseRow.attributes||{})]);
          const attrs=Object.fromEntries(Object.entries(p.attributes||{}).filter(([key])=>allowed.has(key)));
          patchResponse({product_id:p.product_id,product_row_version:p.row_version,brand_name:p.brand_name||"",model:p.model||"",manufacturer:p.manufacturer||"",origin:p.origin||"",response_attributes:{...response.response_attributes,...attrs},warranty_months:p.warranty_months});
        }}/></div>}
        {(["brand_name","model","manufacturer","origin"] as const).map((k,i)=><div key={k} style={{width:"100%"}}><Form.Label text={["品牌","型号","制造商","产地"][i]} required={k==="brand_name"?responseRow.brand_required:k==="model"?responseRow.model_required:false}/><Input value={response[k]||""} disabled={!canEdit||!!response.product_id&&k!=="origin"} onChange={v=>patchResponse({[k]:v})}/></div>)}
        {(responseRow.attribute_snapshot||[]).map(f=><div key={f.code} style={{width:"100%"}}><Form.Label text={f.name+(f.unit?"（"+f.unit+"）":"")} required={!!f.required}/><Text type="secondary">要求：{f.display_value||"—"}</Text>{f.data_type==="ENUM"?<Select style={{width:"100%"}} value={response.response_attributes?.[f.code]} disabled={!canEdit} optionList={(f.options||[]).filter(o=>o.enabled).map(o=>({label:o.label,value:o.value}))} onChange={v=>patchResponse({response_attributes:{...response.response_attributes,[f.code]:String(v)}})}/>:f.data_type==="MULTI_ENUM"?<Select multiple style={{width:"100%"}} value={(()=>{try{return JSON.parse(response.response_attributes?.[f.code]||"[]") as string[];}catch{return []}})()} disabled={!canEdit} optionList={(f.options||[]).filter(o=>o.enabled).map(o=>({label:o.label,value:o.value}))} onChange={v=>patchResponse({response_attributes:{...response.response_attributes,[f.code]:JSON.stringify(v)}})}/>:<Input value={response.response_attributes?.[f.code]||""} disabled={!canEdit} onChange={v=>patchResponse({response_attributes:{...response.response_attributes,[f.code]:v}})}/>}</div>)}
        <Form.Label text="技术偏离" required={responseRow.deviation_required}/><Select style={{width:"100%"}} disabled={!canEdit} value={response.technical_deviation} optionList={[{label:"无偏离",value:"NONE"},{label:"正偏离",value:"POSITIVE"},{label:"负偏离",value:"NEGATIVE"},{label:"混合偏离",value:"MIXED"}]} onChange={v=>patchResponse({technical_deviation:v as PortalTechnicalResponse["technical_deviation"]})}/>
        <Form.Label text="偏离说明" required={response.technical_deviation==="NEGATIVE"||response.technical_deviation==="MIXED"}/><TextArea value={response.deviation_description||""} disabled={!canEdit} onChange={v=>patchResponse({deviation_description:v})}/>
        {(["delivery_days","warranty_months"] as const).map((k,i)=><div key={k}><Form.Label text={["承诺交货天数","质保月数"][i]}/><Input type="number" value={response[k]?.toString()||""} disabled={!canEdit} onChange={v=>{if(v===""||/^\d+$/.test(v)&&Number.isSafeInteger(Number(v)))patchResponse({[k]:v===""?undefined:Number(v)})}}/></div>)}
        <Form.Label text="备注"/><TextArea value={response.remark||""} disabled={!canEdit} onChange={v=>patchResponse({remark:v})}/>
      </Space>}
    </Modal>
    <Modal visible={withdrawConfirm} title="确认撤回投标" okText="确认整体撤回" onCancel={()=>setWithdrawConfirm(false)} onOk={()=>void withdraw()} okButtonProps={{disabled:!canWithdraw}}>
      <Paragraph>撤回 V{latest?.version_no} 后，本轮所有标书及报价同时失效，历史记录保留。仅在截止前可以重新提交。</Paragraph>
    </Modal>
  </div>;
}
