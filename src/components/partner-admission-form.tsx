"use client";

import { WorkbenchDetails } from "@/components/workbench-details";

import { useState, type ReactNode } from "react";
import { IconUpload } from "@douyinfe/semi-icons";
import { Banner, Button, Checkbox, CheckboxGroup, DatePicker, Form, Input, Radio, RadioGroup, Select, Steps, TextArea, Typography, Toast, Tag, Upload } from "@douyinfe/semi-ui";
import type { PortalProfile } from "@/lib/iam-client";
import { admissionDateValue, admissionDraftFromProfile, admissionProgress, cooperationTypes, cooperationTypeLabel, enterpriseNatureOptions, isEnterpriseNature, capitalToCent, validateAdmissionStep, type AdmissionDetails, type AdmissionDraft, type AdmissionMaterial } from "@/lib/partner-admission";
import { readPartnerResponse } from "@/lib/partner-response.mjs";
import { uploadCertificate } from "@/lib/partner-upload";
import { financeDefaults, financeLabels, maskAccount } from "@/lib/partner-finance";
import { PartnerFinanceFields } from "@/components/partner-finance-fields";
import { AdmissionFilePreview } from "@/components/admission-file-preview";


function Field({ label, required, wide, children }: { label: string; required?: boolean; wide?: boolean; children: ReactNode }) {
  return <div role="group" aria-label={label} className={wide ? "admission-field admission-wide" : "admission-field"}><Form.Label text={label} required={required} />{children}</div>;
}

function AdmissionDate({ value, onChange, disabled }: { value: string; onChange: (value: string) => void; disabled?: boolean }) {
  return <DatePicker type="date" format="yyyy-MM-dd" value={value}
    onChangeWithDateFirst={false} onChange={(text, date) => onChange(admissionDateValue(text, date))}
    showClear disabled={disabled} style={{ width: "100%" }} />;
}

function AdmissionUpload({ fileId, localFile, loading, disabled, onSelect, onRemove, imageOnly = false }: {
  fileId: string; localFile?: File; loading: boolean; disabled: boolean; onSelect: (file: File) => void;
  onRemove?: () => void; imageOnly?: boolean;
}) {
  const uploaded = !!fileId;
  return <div className="admission-upload">
    <AdmissionFilePreview fileId={fileId} localFile={localFile} />
    <div className="admission-upload-actions">
    <Upload action="" uploadTrigger="custom" accept={imageOnly ? ".jpg,.jpeg,.png,.webp" : ".pdf,.jpg,.jpeg,.png,.webp"}
      fileList={[]} showUploadList={false} disabled={disabled}
      onChange={({ currentFile }) => { if (currentFile?.fileInstance) onSelect(currentFile.fileInstance); }}>
      <Button htmlType="button" icon={<IconUpload />} loading={loading} disabled={disabled}>
        {uploaded ? "重新上传" : "选择文件"}
      </Button>
    </Upload>
    <Typography.Text type={uploaded ? "success" : "secondary"} size="small">
      {uploaded ? "已上传" : imageOnly ? "支持 JPG、PNG、WEBP" : "支持 PDF、JPG、PNG、WEBP"}
    </Typography.Text>
    {uploaded && onRemove && <Button htmlType="button" theme="borderless" type="tertiary" size="small" disabled={disabled} onClick={onRemove}>移除</Button>}
    </div>
  </div>;
}

export function AdmissionSummary({ draft, email, localFiles = {} }: { draft: AdmissionDraft; email?: string; localFiles?: Record<string, File> }) {
  const d = draft.details;
  const attachment = (id?: string) => id ? <AdmissionFilePreview fileId={id} localFile={localFiles[id]} /> : "未上传";
  return <div className="admission-summary">
    <Typography.Title heading={5}>企业信息</Typography.Title>
    <WorkbenchDetails data={[
      { key: "企业名称", value: draft.enterprise_name },
      { key: "统一社会信用代码", value: draft.credit_code || "未填写" },
      { key: "法定代表人", value: d.legal_representative || "未填写" },
      { key: "企业性质", value: isEnterpriseNature(d.enterprise_nature) ? d.enterprise_nature : d.enterprise_nature ? `原企业类型：${d.enterprise_nature}` : "未填写" },
      { key: "注册资本", value: (d.registered_capital_cent / 100).toLocaleString("zh-CN") + " 元" },
      { key: "成立日期", value: d.established_at || "未填写" },
      { key: "营业期限", value: d.business_term || "未填写" },
      { key: "注册地址", value: d.registered_address || "未填写" },
      { key: "经营范围", value: d.business_scope || "未填写" },
      { key: "营业执照", value: attachment(d.license_file_id) },
      { key: "申请人身份", value: d.is_legal_representative ? "法定代表人" : "企业授权代表" },
      { key: "授权委托书", value: attachment(d.authorization_file_id || d.materials.find(m => m.kind === "AUTHORIZATION" && m.file_id)?.file_id) },
      { key: "本人照片", value: attachment(d.personal_photo_file_id) },
      { key: "身份证扫描件", value: attachment(d.identity_card_file_id) },
    ]} />
    <Typography.Title heading={5}>合作信息</Typography.Title>
    <WorkbenchDetails data={[
      { key: "合作类型", value: d.cooperation_types.map(cooperationTypeLabel).join("、") || "未选择" },
      { key: "产品或服务分类", value: d.product_categories || "未填写" },
      { key: "主要产品或服务", value: d.main_products || "未填写" },
      { key: "联系人", value: draft.contact_name },
      { key: "联系电话", value: draft.contact_phone || "未填写" },
      { key: "联系邮箱", value: email || "注册邮箱" },
      { key: "证明材料", value: d.materials.length ? <div className="admission-summary-files">{d.materials.map((m, i) => <div key={i}><Typography.Text>{m.name}</Typography.Text>{attachment(m.file_id)}</div>)}</div> : "无补充材料" },
    ]} />
    <Typography.Title heading={5}>财务结算信息</Typography.Title>
    {d.finance ? <WorkbenchDetails data={[...financeLabels.map(([key,label])=>({key:label,value:key==="bank_account"?maskAccount(d.finance![key]):d.finance![key]||"未填写"})),{key:"开户证明",value:attachment(d.finance.bank_proof_file_id)}]}/> : <Typography.Text type="secondary">尚未填写财务结算资料</Typography.Text>}
  </div>;
}

export function PartnerAdmissionForm({ profile, onSubmitted }: { profile: PortalProfile; onSubmitted: (enterpriseName: string) => void }) {
  const [draft, setDraft] = useState(() => admissionDraftFromProfile(profile));
  const [capital, setCapital] = useState(() => profile.admission_draft?.details || profile.admission_details ? String((draft.details.registered_capital_cent || 0) / 100) : "");
  const [step, setStep] = useState(() => profile.registration_status === "REJECTED" ? 0 : admissionProgress(profile).nextStep);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [localFiles, setLocalFiles] = useState<Record<string, File>>({});
  const [error, setError] = useState("");
  const d = draft.details;
  const finance=financeDefaults(draft.enterprise_name,draft.credit_code,d.registered_address,draft.contact_phone,d.finance);
  const update = <K extends keyof AdmissionDraft>(key: K, value: AdmissionDraft[K]) => setDraft(current => ({ ...current, [key]: value }));
  const detail = <K extends keyof AdmissionDetails>(key: K, value: AdmissionDetails[K]) => {
    setDraft(current => ({ ...current, details: { ...current.details, [key]: value } }));
    if (key === "established_at" || key === "business_term" || key === "registered_address" || key === "business_scope") {
      setError(current => /^(请选择成立日期|成立日期格式无效|请选择营业期限|营业期限格式无效|请填写注册地址|请填写经营范围)/.test(current) ? "" : current);
    }
  };
  const updateMaterial = (index: number, patch: Partial<AdmissionMaterial>) => setDraft(current => ({ ...current, details: { ...current.details, materials: current.details.materials.map((item, i) => i === index ? { ...item, ...patch } : item) } }));

  async function upload(file: File | undefined, key: string, done: (id: string) => void, imageOnly = false) {
    if (!file || uploading || busy) return;
    setError(""); setUploading(key);
    try {
      if (!/\.(pdf|jpe?g|png|webp)$/i.test(file.name)) throw new Error("请上传 PDF、JPG、PNG 或 WEBP 文件");
      if (imageOnly && !/\.(jpe?g|png|webp)$/i.test(file.name)) throw new Error("本人照片仅支持 JPG、PNG、WEBP 图片");
      const id = await uploadCertificate(file);
      if (!Number.isSafeInteger(id) || id <= 0) throw new Error("上传文件编号无效，请重新上传");
      setLocalFiles(current => ({ ...current, [String(id)]: file }));
      done(String(id));
    } catch (e) { setError(e instanceof Error ? e.message : "文件上传失败"); }
    finally { setUploading(null); }
  }

  async function submit(saveDraft: boolean) {
    if (busy || uploading) return;
    setError("");
    if (!saveDraft) {
      for (let i = 0; i < 3; i++) {
        const message = validateAdmissionStep(draft, i, capital);
        if (message) { setStep(i); setError(message); return; }
      }
    }
    const amount = capitalToCent(capital);
    if (capital && amount === null) { setStep(0); setError("注册资本格式无效"); return; }
    setBusy(true);
    try {
      const payload = { ...draft, credit_code: draft.credit_code.trim().toUpperCase(), details: { ...d, finance, registered_capital_cent: amount ?? 0 }, save_draft: saveDraft };
      const response = await fetch("/api/partner/admission", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      await readPartnerResponse(response);
      if (saveDraft) Toast.success("入驻草稿已保存");
      else onSubmitted(draft.enterprise_name.trim());
    } catch (e) { setError(e instanceof Error ? e.message : "提交失败，请稍后重试"); }
    finally { setBusy(false); }
  }

  function next() {
    const message = validateAdmissionStep(draft, step, capital);
    if (message) { setError(message); return; }
    setError(""); setStep(current => current + 1);
  }
  function addMaterial(kind: AdmissionMaterial["kind"]) {
    if (d.materials.length >= 20) return;
    detail("materials", [...d.materials, { kind, name: kind === "AUTHORIZATION" ? "企业授权委托书" : "", file_id: "" }]);
  }

  return <div id="company-review" className="workspace-admission">
    <div className="workspace-panel admission-steps">
      <Steps current={step} type="basic">
        <Steps.Step title="企业信息" />
        <Steps.Step title="合作及财务信息" />
        <Steps.Step title="确认提交" />
      </Steps>
    </div>
    <section className="workspace-panel admission-panel">
      <Typography.Title heading={4}>{["企业基本信息", "合作、联系人及财务信息", "确认入驻资料"][step]}</Typography.Title>
      <Typography.Paragraph type="secondary">{["请按营业执照如实填写企业资料。","选择合作类型，按实际业务提供相关证明材料。","确认资料无误后提交采购方审核。"][step]}</Typography.Paragraph>
      {step === 0 && <>
      <div className="admission-grid">
        <Field label="企业名称" required><Input value={draft.enterprise_name} onChange={v => update("enterprise_name",v)} maxLength={300} /></Field>
        <Field label="统一社会信用代码" required><Input value={draft.credit_code} onChange={v => update("credit_code",v.toUpperCase())} maxLength={18} /></Field>
        <Field label="法定代表人" required><Input value={d.legal_representative} onChange={v => detail("legal_representative",v)} maxLength={100} /></Field>
        <Field label="企业性质" required><Select aria-label="企业性质" value={isEnterpriseNature(d.enterprise_nature) ? d.enterprise_nature : undefined} onChange={value => detail("enterprise_nature", String(value || ""))} optionList={enterpriseNatureOptions()} placeholder="请选择企业性质" showClear style={{ width: "100%" }} />{d.enterprise_nature && !isEnterpriseNature(d.enterprise_nature) && <Typography.Text type="warning" size="small">原企业类型：{d.enterprise_nature}，请选择企业性质。</Typography.Text>}</Field>
        <Field label="注册资本（元）" required><Input value={capital} onChange={v => {setCapital(v); const cents=capitalToCent(v); if(cents!==null) detail("registered_capital_cent",cents);}} placeholder="请输入注册资本" maxLength={20}/></Field>
        <Field label="成立日期" required><AdmissionDate value={d.established_at} onChange={value => detail("established_at", value)} /></Field>
        <Field label="营业期限" required><div className="admission-inline"><Checkbox checked={d.business_term==="长期"} onChange={e=>detail("business_term",e.target.checked?"长期":"")}>长期</Checkbox>{d.business_term!=="长期" && <div className="admission-term-date"><AdmissionDate value={d.business_term} onChange={value=>detail("business_term",value)} /></div>}</div></Field>
        <Field label="注册地址" required><Input value={d.registered_address} onChange={v=>detail("registered_address",v)} maxLength={500}/></Field>
        <Field label="经营范围" required wide><TextArea value={d.business_scope} onChange={v=>detail("business_scope",v)} autosize={{minRows:3,maxRows:6}} maxCount={500} maxLength={500} showClear/></Field>
        <Field label="企业简介" wide><TextArea value={d.introduction} onChange={v=>detail("introduction",v)} autosize={{minRows:2,maxRows:5}} maxCount={500} maxLength={500} showClear/></Field>
        <Field label="营业执照" required wide><AdmissionUpload fileId={d.license_file_id} localFile={localFiles[d.license_file_id]} loading={uploading==="license"} disabled={busy||!!uploading} onSelect={file=>void upload(file,"license",id=>detail("license_file_id",id))} onRemove={()=>detail("license_file_id","")} /></Field>
      </div>
        <Typography.Title heading={5} className="admission-material-heading">申请人身份及授权资料</Typography.Title>
        <Typography.Paragraph type="secondary">以下材料仅用于入驻身份核验，不公开展示。企业授权代表须提供授权委托书；本人照片及身份证扫描件按需提供，请勿上传无关个人资料。</Typography.Paragraph>
        <div className="admission-grid">
          <Field label="申请人身份" required wide><RadioGroup direction="horizontal" value={d.is_legal_representative?"legal":"authorized"} onChange={e=>detail("is_legal_representative",e.target.value==="legal")}><Radio value="legal">法定代表人</Radio><Radio value="authorized">企业授权代表</Radio></RadioGroup></Field>
          <Field label="授权委托书" required={!d.is_legal_representative} wide>
            <AdmissionUpload fileId={d.authorization_file_id} localFile={localFiles[d.authorization_file_id]} loading={uploading==="authorization"} disabled={busy||!!uploading} onSelect={file=>void upload(file,"authorization",id=>detail("authorization_file_id",id))} onRemove={()=>detail("authorization_file_id","")} />
            {!d.authorization_file_id && d.materials.some(m=>m.kind==="AUTHORIZATION" && m.file_id) && <Typography.Text type="secondary" size="small">已有历史授权资料，可继续使用或上传新的委托书。</Typography.Text>}
          </Field>
          <Field label="本人照片"><AdmissionUpload imageOnly fileId={d.personal_photo_file_id} localFile={localFiles[d.personal_photo_file_id]} loading={uploading==="personal-photo"} disabled={busy||!!uploading} onSelect={file=>void upload(file,"personal-photo",id=>detail("personal_photo_file_id",id),true)} onRemove={()=>detail("personal_photo_file_id","")} /></Field>
          <Field label="身份证扫描件"><AdmissionUpload fileId={d.identity_card_file_id} localFile={localFiles[d.identity_card_file_id]} loading={uploading==="identity-card"} disabled={busy||!!uploading} onSelect={file=>void upload(file,"identity-card",id=>detail("identity_card_file_id",id))} onRemove={()=>detail("identity_card_file_id","")} /><Typography.Text type="secondary" size="small">请将身份证正反面合并为一份 PDF 或图片。</Typography.Text></Field>
        </div>
      </>}
      {step === 1 && <>
        <div className="admission-grid">
          <Field label="合作类型" required wide><CheckboxGroup className="admission-role-grid" direction="horizontal" type="card" value={d.cooperation_types} onChange={values=>detail("cooperation_types",values.map(String))}>{cooperationTypes.map(role=><Checkbox key={role.value} value={role.value} extra={role.description}>{role.label}</Checkbox>)}</CheckboxGroup></Field>
          <Field label="产品或服务分类" required><Input value={d.product_categories} onChange={v=>detail("product_categories",v)} maxLength={1000} placeholder="如：除尘设备、机电安装"/></Field>
          <Field label="经营模式"><Select value={d.business_model||undefined} onChange={v=>detail("business_model",String(v||""))} showClear optionList={["生产厂家","代理商","经销商","施工承包","专业服务","其他"].map(label=>({label,value:label}))}/></Field>
          <Field label="主要产品或服务" required wide><TextArea value={d.main_products} onChange={v=>detail("main_products",v)} maxCount={4000} autosize={{minRows:2,maxRows:5}}/></Field>
          <Field label="联系人姓名" required><Input value={draft.contact_name} onChange={v=>update("contact_name",v)} maxLength={100}/></Field>
          <Field label="联系人职务"><Input value={d.contact_position} onChange={v=>detail("contact_position",v)} maxLength={100}/></Field>
          <Field label="联系电话" required><Input value={draft.contact_phone} onChange={v=>update("contact_phone",v)} maxLength={50}/></Field>
          <Field label="联系邮箱"><Input value={profile.email||"注册时验证的邮箱"} disabled/></Field>
        </div>
        <div className="workspace-toolbar admission-material-heading"><Typography.Title heading={5}>专业资质</Typography.Title><Button disabled={busy||!!uploading||d.materials.length>=20} onClick={()=>addMaterial("QUALIFICATION")}>添加专业资质</Button></div>
        <Typography.Paragraph type="secondary">根据申请业务提供相应资质；专项资质由采购方审核。</Typography.Paragraph>
        {d.materials.map((item,index)=><div className="admission-material" key={index}>
          <div className="workspace-toolbar"><Tag>{item.kind==="AUTHORIZATION"?"授权资料":"专业资质"}</Tag><Button type="danger" theme="borderless" size="small" disabled={busy||!!uploading} onClick={()=>detail("materials",d.materials.filter((_,i)=>i!==index))}>移除</Button></div>
          <div className="admission-grid">
            <Field label="材料名称" required><Input value={item.name} onChange={v=>updateMaterial(index,{name:v})} maxLength={200}/></Field>
            {item.kind==="QUALIFICATION" && <Field label="证书编号"><Input value={item.certificate_no||""} onChange={v=>updateMaterial(index,{certificate_no:v})} maxLength={100}/></Field>}
            <Field label="有效期截止（留空表示未填写）"><AdmissionDate value={item.valid_to||""} onChange={value=>updateMaterial(index,{valid_to:value})} /></Field>
            <Field label="证明附件" required wide><AdmissionUpload fileId={item.file_id} localFile={localFiles[item.file_id]} loading={uploading===String(index)} disabled={busy||!!uploading} onSelect={file=>void upload(file,String(index),id=>updateMaterial(index,{file_id:id}))} /></Field>
          </div>
        </div>)}
      </>}
      {step === 1 && <><div className="workspace-toolbar admission-material-heading"><Typography.Title heading={5}>财务结算信息（必填）</Typography.Title></div><Typography.Paragraph type="secondary">仅支持一个对公账户。入驻后可自行修改，无需单独审核。</Typography.Paragraph><PartnerFinanceFields value={finance} onChange={v=>detail("finance",v)} disabled={busy||!!uploading} attachment={<AdmissionUpload fileId={finance.bank_proof_file_id} localFile={localFiles[finance.bank_proof_file_id]} loading={uploading==="bank-proof"} disabled={busy||!!uploading} onSelect={file=>void upload(file,"bank-proof",id=>detail("finance",{...finance,bank_proof_file_id:id}))} onRemove={()=>detail("finance",{...finance,bank_proof_file_id:""})}/>}/></>}
      {step === 2 && <>
        <AdmissionSummary draft={{...draft,details:{...d,finance}}} email={profile.email} localFiles={localFiles}/>
        <div className="admission-commitment"><Checkbox checked={d.commitment_confirmed} onChange={e=>detail("commitment_confirmed",!!e.target.checked)}>我确认所提交的企业信息及证明材料真实、准确、有效，同意采购方对本次入驻资料进行核验。</Checkbox></div>
      </>}
      {error && <Banner className="admission-error" type="danger" fullMode={false} closeIcon={null} description={error}/>}
      <div className="workspace-form-actions admission-actions">
        <Button disabled={busy||!!uploading} onClick={()=>void submit(true)}>保存草稿</Button>
        {step>0 && <Button disabled={busy||!!uploading} onClick={()=>{setError("");setStep(step-1);}}>上一步</Button>}
        {step<2 ? <Button theme="solid" disabled={busy||!!uploading} onClick={next}>下一步</Button> : <Button theme="solid" loading={busy} disabled={busy||!!uploading} onClick={()=>void submit(false)}>提交审核</Button>}
      </div>
    </section>
  </div>;
}
