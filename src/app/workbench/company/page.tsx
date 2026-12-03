"use client";

import { WorkbenchDetails } from "@/components/workbench-details";

import { AdmissionFilePreview } from "@/components/admission-file-preview";
import { PartnerCompanyContacts } from "@/components/partner-company-contacts";

import { PartnerFinancePanel } from "@/components/partner-finance-panel";
import { LoadingState } from "@/components/loading-state";

import { useEffect, useState } from "react";
import { Banner, Button, Card, Form, Space, Tag, Typography, Tabs, Table, Modal } from "@douyinfe/semi-ui";
import { cooperationTypeLabel } from "@/lib/partner-admission";
import { WorkspaceLayout, readPartnerResponse, useWorkbenchProfile } from "@/components/workspace-layout";
import { companyStatusText, formatPortalDateOnly, formatPortalDate, registrationStatusText } from "@/lib/partner-display";

type Company = {
  partner_id: number;
  partner_name: string;
  credit_code?: string | null;
  profile_status: string;
  legal_representative: string;
  registered_address: string;
  business_address: string;
  business_scope: string;
  row_version: number;
};
type RevisionBefore=Pick<Company,"legal_representative"|"registered_address"|"business_address"|"business_scope">;
type CompanyRevision = { before?:RevisionBefore;change_reason?:string; revision_id:number; revision_no:number; status:string; submitted_at?:string; reviewed_at?:string; review_remark?:string; legal_representative:string; registered_address:string; business_address:string; business_scope:string };
type CompanyFields = RevisionBefore & {change_reason:string};
const revisionFields = [["legal_representative","法定代表人"],["registered_address","注册地址"],["business_address","经营地址"],["business_scope","经营范围"]] as const;

export default function CompanyPage() {
  const {profile}=useWorkbenchProfile();
  const [tab,setTab]=useState("basic");
  const details=profile?.admission_details;
  const [company, setCompany] = useState<Company | null>(null);
  const [history,setHistory]=useState<CompanyRevision[]>([]);
  const [historyLoading,setHistoryLoading]=useState(false);
  const [historyError,setHistoryError]=useState("");
  const [selectedRevision,setSelectedRevision]=useState<CompanyRevision>();
  const [historyRefresh,setHistoryRefresh]=useState(0);
  const [pendingRevision,setPendingRevision]=useState<CompanyFields>();
  const [editorOpen, setEditorOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch("/api/partner/company", { signal: controller.signal, cache: "no-store" });
        const data = await readPartnerResponse<Company>(response);
        if (controller.signal.aborted) return;
        setCompany(data);
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "加载失败");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, []);

  useEffect(()=>{
    if(tab!=="history")return;
    const controller=new AbortController();
    setHistoryLoading(true);setHistoryError("");
    void fetch("/api/partner/company/revisions",{cache:"no-store",signal:controller.signal})
      .then(r=>readPartnerResponse<{items:CompanyRevision[]}>(r))
      .then(r=>{if(!controller.signal.aborted)setHistory(r.items||[]);})
      .catch(e=>{if(!controller.signal.aborted)setHistoryError(e instanceof Error?e.message:"读取变更记录失败");})
      .finally(()=>{if(!controller.signal.aborted)setHistoryLoading(false);});
    return ()=>controller.abort();
  },[tab,historyRefresh]);

  async function submit(fields: CompanyFields) {
    if (!company || saving || !["ADMIN","BID_MANAGER"].includes(profile?.role||"")) return;
    setNotice(""); setError(""); setSaving(true);
    try {
      const response = await fetch("/api/partner/company/revisions", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expected_version: company.row_version, ...fields }),
      });
      const result = await readPartnerResponse<{ revision_id: number; status: string }>(response);
      setNotice(result.status === "PENDING_REVIEW"
        ? "企业资料变更申请已提交，审核通过后更新企业资料。"
        : "企业资料变更申请已提交，请关注审核结果。");
      setPendingRevision(undefined);setEditorOpen(false);setTab("history");setHistoryRefresh(n=>n+1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "提交失败");
    } finally { setSaving(false); }
  }

  const tabs=[{itemKey:"basic",tab:"基本信息"},{itemKey:"contacts",tab:"联系人"},{itemKey:"authorization",tab:"企业授权"},{itemKey:"business",tab:"经营能力"},...(["ADMIN","BID_MANAGER"].includes(profile?.role||"")?[{itemKey:"finance",tab:"财务结算"}]:[]),{itemKey:"compliance",tab:"合规资料"},{itemKey:"history",tab:"变更记录"}];
  const grid=(items:[string,unknown][]) => <dl className="design-info-grid">{items.map(([label,value])=><div key={label} className={["经营范围","企业简介","主要产品或服务"].includes(label)?"design-wide":undefined}><dt>{label}</dt><dd>{String(value === null || value === undefined || value === "" ? "—" : value)}</dd></div>)}</dl>;
  const fileRows=(items:[string,string|undefined][]) => <div className="workbench-attachment-grid">{items.map(([label,id],index)=><div className="workbench-attachment-field" key={label+index}><Typography.Text type="secondary" size="small">{label}</Typography.Text>{id?<AdmissionFilePreview fileId={id} row download/>:<Typography.Text type="secondary">未上传</Typography.Text>}</div>)}</div>;
  if(editorOpen) return <WorkspaceLayout title="企业档案 · 资料变更申请" subtitle="正式资料变更须经审核，审核通过后生效。">
    <Banner className="workspace-inline-message" type="info" fullMode={false} description="本次变更不会直接覆盖正式企业档案。"/>
    <section className="workspace-panel"><Typography.Title heading={5}>变更信息</Typography.Title>
      <WorkbenchDetails data={[{key:"变更事项",value:"企业基本信息"},{key:"当前正式资料版本",value:company?.row_version??"—"}]}/>
      {company&&<Table rowKey="name" size="small" pagination={false} dataSource={revisionFields.map(([key,name])=>({name,current:company[key]||"—"}))} columns={[{title:"字段",dataIndex:"name"},{title:"变更前内容",dataIndex:"current"}]}/>}
      {company && <Form<CompanyFields>
        id="company-editor-form"
        initValues={{
          legal_representative: company.legal_representative || "",
          registered_address: company.registered_address || "",
          business_address: company.business_address || "",
          business_scope: company.business_scope || "",
          change_reason:"",
        }}
        onSubmit={fields=>{
          const normalized={...fields,change_reason:fields.change_reason.trim()};
          if(!normalized.change_reason){setError("请填写变更原因");return;}
          if(!revisionFields.some(([key])=>String(fields[key]||"").trim()!==company[key])){setError("未修改企业资料，无需提交申请");return;}
          setError("");setPendingRevision(normalized);
        }}
        disabled={saving}
      >
        <Typography.Paragraph type="secondary">资料变更须经采购方审核，审核通过后生效。</Typography.Paragraph>
        <div className="workspace-form-grid"><Form.Input field="legal_representative" label="法定代表人" maxLength={100} />
        <Form.Input field="registered_address" label="注册地址" maxLength={500} />
        <Form.Input field="business_address" label="经营地址" maxLength={500} />
        <Form.TextArea field="business_scope" label="经营范围" rows={5} maxLength={500} />
        <Form.TextArea field="change_reason" label="变更原因" rows={4} maxLength={500} maxCount={500} rules={[{required:true,whitespace:true,message:"请填写变更原因"}]}/>
        </div>
        {error && <Banner type="danger" fullMode={false} closeIcon={null} description={error} />}
        <div className="workspace-form-actions"><Button type="tertiary" theme="outline" disabled={saving} onClick={()=>{setPendingRevision(undefined);setEditorOpen(false);}}>取消</Button><Button theme="solid" htmlType="submit" loading={saving}>核对并提交</Button></div>
      </Form>}

      <Modal title="确认企业资料变更" visible={!!pendingRevision} onCancel={()=>{if(!saving)setPendingRevision(undefined);}} footer={<Space><Button disabled={saving} onClick={()=>setPendingRevision(undefined)}>返回修改</Button><Button theme="solid" loading={saving} disabled={saving} onClick={()=>{if(pendingRevision)void submit(pendingRevision);}}>确认提交</Button></Space>} width={760}>
        {company&&pendingRevision&&<><Table rowKey="name" pagination={false} dataSource={revisionFields.map(([key,name])=>({name,before:company[key]||"—",after:String(pendingRevision[key]||"").trim()||"—"}))} columns={[{title:"字段",dataIndex:"name"},{title:"变更前",dataIndex:"before"},{title:"变更后",dataIndex:"after"}]}/><WorkbenchDetails data={[{key:"变更原因",value:pendingRevision.change_reason}]}/>{error&&<Banner type="danger" description={error}/>}</>}
      </Modal>
    </section></WorkspaceLayout>;
  return <WorkspaceLayout title={`企业档案 · ${tabs.find(t=>t.itemKey===tab)?.tab||"基本信息"}`} subtitle="维护企业正式档案及入驻资料。" actions={company&&["ADMIN","BID_MANAGER"].includes(profile?.role||"")&&["basic","history"].includes(tab)?<Button theme="solid" onClick={()=>{setError("");setEditorOpen(true);}}>申请资料变更</Button>:undefined}>
    {notice&&<Banner className="workspace-inline-message" type="success" description={notice}/>}
    {error&&<Banner className="workspace-inline-message" type="danger" description={error}/>}
    {loading?<Card className="workspace-card workspace-loading"><LoadingState message="正在读取企业资料…" variant="page"/></Card>:company&&<>
      <section className="workspace-panel design-company-header"><Space wrap><Typography.Title heading={4}>{company.partner_name}</Typography.Title><Tag color={["VERIFIED","APPROVED"].includes(company.profile_status)?"green":"grey"}>{companyStatusText(company.profile_status)}</Tag></Space><div><Typography.Text type="secondary">{company.credit_code||"—"} · {(profile?.admitted_cooperation_types||[]).map(cooperationTypeLabel).join("、")}</Typography.Text></div></section>
      <section className="workspace-panel"><Tabs activeKey={tab} onChange={setTab} tabList={tabs}/>
      {tab==="basic"&&<>{grid([["企业全称",company.partner_name],["统一社会信用代码",company.credit_code],["企业性质",details?.enterprise_nature],["法定代表人",company.legal_representative],["注册资本（元）",details && Number.isSafeInteger(details.registered_capital_cent) ? new Intl.NumberFormat("zh-CN",{minimumFractionDigits:2,maximumFractionDigits:2}).format(details.registered_capital_cent/100) : undefined],["成立日期",formatPortalDateOnly(details?.established_at,"—")],["营业期限",details?.business_term],["注册地址",company.registered_address],["经营地址",company.business_address],["经营范围",company.business_scope],["企业简介",details?.introduction]])}{fileRows([["营业执照",details?.license_file_id]])}</>}
      {tab==="contacts"&&<PartnerCompanyContacts/>}
      {tab==="authorization"&&<><Banner type="info" closeIcon={null} description="身份及授权资料仅用于核验，不公开展示；以下为原入驻申请资料。"/>{grid([["入驻申请人",profile?.contact_name],["申请人身份",details?details.is_legal_representative?"法定代表人":"企业授权代表":undefined],["授权期限","未单独记录"]])}{fileRows([["授权委托书",details?.authorization_file_id],["本人照片",details?.personal_photo_file_id],["身份证扫描件",details?.identity_card_file_id],...(details?.materials||[]).filter(m=>m.kind==="AUTHORIZATION").map(m=>[m.name,m.file_id] as [string,string])])}</>}
      {tab==="business"&&grid([["产品或服务分类",details?.product_categories],["主要产品或服务",details?.main_products],["经营模式",details?.business_model]])}
      {tab==="finance"&&<PartnerFinancePanel name={company.partner_name} credit={company.credit_code||""} address={company.registered_address} phone={profile?.contact_phone||""}/>}
      {tab==="history"&&<><div className="workspace-toolbar"><Typography.Title heading={5}>企业资料变更记录</Typography.Title><Button onClick={()=>setHistoryRefresh(n=>n+1)} loading={historyLoading}>刷新</Button></div>
        {historyError&&<Banner type="danger" description={historyError}/>}
        <Table rowKey="revision_id" loading={historyLoading} dataSource={history} pagination={{pageSize:10}} empty="暂无变更记录" columns={[
          {title:"申请编号",dataIndex:"revision_id"},
          {title:"版本",render:(_,r)=><Tag>V{r.revision_no}</Tag>},
          {title:"变更事项",render:()=>"企业基本信息"},
          {title:"申请时间",render:(_,r)=>formatPortalDate(r.submitted_at)},
          {title:"审核状态",render:(_,r)=><Tag color={r.status==="APPROVED"?"green":r.status==="REJECTED"?"red":"amber"}>{registrationStatusText(r.status)}</Tag>},
          {title:"变更原因",render:(_,r)=>r.change_reason||"—"},
          {title:"审核意见",render:(_,r)=>r.review_remark||"—"},
          {title:"操作",render:(_,r)=><Button theme="borderless" onClick={()=>setSelectedRevision(r)}>查看详情</Button>},
        ]}/>
        <Modal title="企业资料变更详情" visible={!!selectedRevision} onCancel={()=>setSelectedRevision(undefined)} footer={<Button onClick={()=>setSelectedRevision(undefined)}>关闭</Button>}>
          {selectedRevision&&<><WorkbenchDetails data={[
            {key:"申请编号",value:String(selectedRevision.revision_id)},
            {key:"审核状态",value:registrationStatusText(selectedRevision.status)},
            {key:"申请时间",value:formatPortalDate(selectedRevision.submitted_at)},
            {key:"审核时间",value:formatPortalDate(selectedRevision.reviewed_at)},
            {key:"审核意见",value:selectedRevision.review_remark||"—"},
            {key:"变更原因",value:selectedRevision.change_reason||"历史记录未保存原因"},
          ]}/>
          {!selectedRevision.before&&<Banner type="info" description="该历史申请未保存变更前快照，不使用当前资料替代。"/>}
          <Table rowKey="name" pagination={false} dataSource={revisionFields.map(([key,name])=>({name,before:selectedRevision.before?(selectedRevision.before[key]||"—"):"未记录",after:selectedRevision[key]||"—"}))} columns={[{title:"字段",dataIndex:"name"},{title:"变更前",dataIndex:"before"},{title:"变更后",dataIndex:"after"}]}/></>}
        </Modal></>}
      {tab==="compliance"&&<><Typography.Title heading={5}>入驻承诺</Typography.Title>{grid([["入驻承诺",details?.commitment_confirmed?"已确认":"未取得"]])}<Typography.Title heading={5}>入驻提交的证明材料</Typography.Title><Typography.Paragraph type="secondary">以下为原入驻申请中的证明材料，不代表独立合规资料的生效版本。</Typography.Paragraph>{(details?.materials||[]).filter(m=>m.kind!=="AUTHORIZATION").length?fileRows((details?.materials||[]).filter(m=>m.kind!=="AUTHORIZATION").map(m=>[m.name,m.file_id])):<Typography.Text type="secondary">暂无其他证明材料</Typography.Text>}</>}
      </section>
    </>}
  </WorkspaceLayout>;
}
