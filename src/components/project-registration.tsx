"use client";

import { AdmissionFilePreview } from "@/components/admission-file-preview";

import { WorkbenchDetails } from "@/components/workbench-details";

import { LoadingState } from "@/components/loading-state";

import Link from "next/link";
import { LinkButton } from "@/components/link-button";
import { RetenderNotice } from "@/components/retender-notice";
import { Banner, Button, Checkbox, Form, Space, Table, Tag, Typography } from "@douyinfe/semi-ui";
import { useEffect, useState } from "react";
import { readPartnerResponse, useWorkbenchProfile } from "@/components/workspace-layout";
import type { PublicNotice } from "@/lib/iam-client";
import { formatPortalDate, formatPortalDateOnly, registrationStatusText } from "@/lib/partner-display";
import { publicBidRequirement } from "@/lib/classified-bid";
import { useCurrentTime } from "@/lib/use-current-time";

type RegistrationQualification={qualification_id:number;qualification_name:string;certificate_no:string;review_status:string;valid_to?:string;document_id?:number};
type Registration = { round_status?:string;round_summary?:PublicNotice;retender_round?:PublicNotice;round_closed_at?:string; registration_id: number; round_id: number; status: string; contact_name?:string;contact_phone?:string;contact_email?:string;eligibility_result?:string;submitted_at?:string;reviewed_at?:string;review_remark?:string;qualifications?:RegistrationQualification[] };
type Qualification = { qualification_id: number; qualification_name: string; certificate_no: string; status: string; valid_to?: string | null };
type Fields = { contact_name: string; contact_phone?: string; contact_email: string };

function validCertificate(item: Qualification, now: number) {
  if (item.status !== "APPROVED") return false;
  if (!item.valid_to) return true;
  const expiry = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(item.valid_to) ? `${item.valid_to}T23:59:59.999+08:00` : item.valid_to);
  return Number.isFinite(expiry) && expiry >= now;
}

export function ProjectRegistration({ roundID, onSubmitted, onSubmittingChange }: { roundID: string; onSubmitted?: () => void; onSubmittingChange?: (submitting: boolean) => void }) {
  const { profile, approved, loading: profileLoading, error: profileError } = useWorkbenchProfile();
  const [notice, setNotice] = useState<PublicNotice | null>(null);
  const [items, setItems] = useState<Registration[]>([]);
  const [qualifications, setQualifications] = useState<Qualification[]>([]);
  const [qualificationIDs, setQualificationIDs] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const now = useCurrentTime();
  const validID = /^[1-9][0-9]*$/.test(roundID) && Number.isSafeInteger(Number(roundID));
  const existing = items.find(item => String(item.round_id) === roundID);
  const deadlinePassed = !!notice?.registration_deadline_at && now >= Date.parse(notice.registration_deadline_at);
  const validQualifications = qualifications.filter(item => validCertificate(item, now));
  const tenderDenial = !approved ? "" : profile?.tender_enabled === false
    ? "当前企业已通过入驻审核，但尚未开通投标准入，请联系采购方管理员开通后再报名。"
    : profile?.tender_enabled !== true
      ? "暂无法确认企业投标准入状态，请刷新页面后重试。"
      : !["ADMIN", "BID_MANAGER"].includes(profile.role)
        ? "当前成员无权提交报名申请，请联系企业管理员。"
        : "";


  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      if (profileLoading) return;
      setLoading(true);
      setReady(false);
      setError("");
      setSuccess("");
      setNotice(null);
      setItems([]);
      setQualificationIDs([]);
      try {
        if (!validID) throw new Error("报名项目参数无效，请从招标公告重新选择项目。");
        if (approved) {
          const registrations = await fetch("/api/partner/tender-registrations", {cache:"no-store",signal:controller.signal}).then(r=>readPartnerResponse<{items:Registration[]}>(r));
          if(!Array.isArray(registrations.items))throw new Error("报名资料格式不正确，请稍后重试。");
          if(controller.signal.aborted)return;
          setItems(registrations.items);
          const alreadyRegistered=registrations.items.some(item=>String(item.round_id)===roundID);
          if(alreadyRegistered) {
            // Historical registration details remain available even when the public notice is closed.
            try {
              const detail=await fetch(`/api/partner/notices/${roundID}`,{cache:"no-store",signal:controller.signal}).then(r=>readPartnerResponse<PublicNotice>(r));
              if(!controller.signal.aborted && String(detail.round_id)===roundID)setNotice(detail);
            } catch { if(!controller.signal.aborted){
              const summary=registrations.items.find(item=>String(item.round_id)===roundID)?.round_summary;
              if(summary&&String(summary.round_id)===roundID)setNotice(summary);
              setError("当前公开公告不可用，仍可查看本企业报名记录及已取得的轮次摘要。");
            } }
            return;
          }
        }
        const response = await fetch(`/api/partner/notices/${roundID}`, { cache: "no-store", signal: controller.signal });
        const detail = await readPartnerResponse<PublicNotice>(response);
        if (String(detail.round_id) !== roundID) throw new Error("公告信息与报名项目不一致，请重新选择。");
        if (!controller.signal.aborted) setNotice(detail);
        if (approved) {
          const certificates=await fetch("/api/partner/qualifications",{cache:"no-store",signal:controller.signal}).then(r=>readPartnerResponse<{items:Qualification[]}>(r));
          if(!Array.isArray(certificates.items))throw new Error("资质资料格式不正确，请稍后重试。");
          if(!controller.signal.aborted){setQualifications(certificates.items);setReady(true);}
        }
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "加载报名资料失败");
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load();
    return () => controller.abort();
  }, [roundID, validID, approved, profileLoading]);

  async function submit(values: Fields) {
    if (saving || loading || !ready || !approved || !notice || !validID) return;
    if (tenderDenial) { setError(tenderDenial); return; }
    if (existing) { setError("本企业已提交该项目报名，请查看项目进度。"); return; }
    if (deadlinePassed) { setError("该项目报名已截止，无法继续提交。"); return; }
    if (qualificationIDs.some(id => !validQualifications.some(item => item.qualification_id === id))) {
      setError("所选资质已失效，请重新选择有效资质后提交。");
      return;
    }
    setSaving(true);
    onSubmittingChange?.(true);
    setError("");
    try {
      const response = await fetch("/api/partner/tender-registrations", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ round_id: Number(roundID), contact_name: values.contact_name.trim(), contact_phone: values.contact_phone?.trim() ?? "", contact_email: values.contact_email.trim(), qualification_ids: qualificationIDs.filter(id => validQualifications.some(item => item.qualification_id === id)) }),
      });
      const result = await readPartnerResponse<Registration>(response);
      setItems(current => [result, ...current]);
      setSuccess("报名申请提交成功，等待采购方审核。可在“我的项目”中查看审核进度。");
      onSubmitted?.();
    } catch (err) { setError(err instanceof Error ? err.message : "报名提交失败，请稍后重试"); }
    finally { setSaving(false); onSubmittingChange?.(false); }
  }

  if (loading || profileLoading) return <LoadingState message="正在加载报名资料…" variant="section" />;
  if (profileError) return <Banner type="danger" description={profileError} />;

  return <div>
    {notice && <WorkbenchDetails data={[
      { key: "报名项目", value: notice.tender_name },
      { key: "项目编号", value: notice.tender_code },
      { key: "标段", value: notice.lot_name },
      {key:"投标要求",value:publicBidRequirement(notice)},
      {key:"投标截止",value:formatPortalDate(notice.bid_deadline_at)},
      { key: "报名截止", value: formatPortalDate(notice.registration_deadline_at) },
    ]} />}
    {existing&&<RetenderNotice registration={existing}/>}
    {error && <Banner className="workspace-inline-message" type="danger" description={error} />}
    {success && <Banner className="workspace-inline-message" type="success" description={success} />}
    {!approved ? <Banner className="workspace-inline-message" type="warning" description={<Space wrap><span>企业审核通过后即可提交项目报名。</span><Link href="/workbench/admission">完善企业资料</Link></Space>} />
      : existing ? <section className="workspace-panel"><Typography.Title heading={5}>报名信息</Typography.Title><WorkbenchDetails data={[{key:"报名编号",value:String(existing.registration_id)},{key:"审核状态",value:<Tag color={existing.status==="APPROVED"?"green":existing.status==="REJECTED"?"red":"grey"}>{registrationStatusText(existing.status)}</Tag>},
          {key:"报名联系人",value:existing.contact_name||"—"},
          {key:"联系电话",value:existing.contact_phone||"—"},
          {key:"联系邮箱",value:existing.contact_email||"—"},
          {key:"资格核验",value:({NOT_CHECKED:"未核验",PASS:"通过",FAIL:"不通过",MANUAL_REVIEW:"需人工核验"} as Record<string,string>)[existing.eligibility_result||""]||"待确认"},
          {key:"提交时间",value:formatPortalDate(existing.submitted_at)},
          {key:"审核时间",value:formatPortalDate(existing.reviewed_at)},
          {key:"审核意见",value:existing.review_remark||"—"}
        ]}/>
        <Typography.Title heading={5}>提交时资质材料快照</Typography.Title>
        {existing.qualifications===undefined?<Typography.Text type="secondary">资质快照暂未取得</Typography.Text>:<Table rowKey="qualification_id" dataSource={existing.qualifications} pagination={false} empty="本次报名未提交资质" columns={[
          {title:"资质名称",dataIndex:"qualification_name"},
          {title:"证书编号",dataIndex:"certificate_no"},
          {title:"有效期截止",render:(_,r)=>formatPortalDateOnly(r.valid_to,"—")},
          {title:"提交时审核状态",render:(_,r)=>registrationStatusText(r.review_status)},
          {title:"证明附件",render:(_,r)=>r.document_id?<AdmissionFilePreview fileId={String(r.document_id)} streamUrl={`/api/partner/qualifications/${r.qualification_id}/documents/${r.document_id}/stream`+"?preview=1"} row download/>:"—"}
        ]}/>}
        <div className="workspace-form-actions"><Link href={`/workbench/projects/${roundID}`}>查看项目进度</Link>{existing.status==="APPROVED"&&<Link href={`/workbench/bids?round_id=${roundID}`}>{["FAILED","VOIDED","TERMINATED","CLOSED","COMPLETED"].includes(existing.round_status||"")?"查看历史投标":"查看投标"}</Link>}</div></section>
          : deadlinePassed ? <Banner className="workspace-inline-message" type="warning" description="该项目报名已截止，无法继续提交。" />
            : tenderDenial ? <Banner className="workspace-inline-message" type="warning" description={<Space wrap><span>{tenderDenial}</span><Link href="/workbench/business">查看合作业务</Link></Space>} />
            : notice && <Form<Fields> initValues={{ contact_name: profile?.contact_name || profile?.real_name || "", contact_phone: profile?.contact_phone || "", contact_email: profile?.email || "" }} onSubmit={submit} disabled={saving}>
              <div className="workspace-form-grid">
                <Form.Input field="contact_name" label="本次报名联系人" maxLength={100} rules={[{ required: true, whitespace: true, message: "请输入联系人姓名" }]} />
                <Form.Input field="contact_phone" label="联系电话（选填）" maxLength={50} />
                <Form.Input field="contact_email" label="联系邮箱" maxLength={150} rules={[{ required: true, message: "请输入联系邮箱" }, { type: "email", message: "请输入有效邮箱地址" }]} />
              </div>
              <Typography.Title heading={6}>企业资质（选填）</Typography.Title>
              <Typography.Paragraph type="secondary">从本企业已审核通过且未过期的资质中选择，具体材料要求以本项目公告为准。</Typography.Paragraph>
              {validQualifications.length ? <Table<Qualification> rowKey="qualification_id" dataSource={validQualifications} pagination={false} columns={[{title:"选择",width:64,render:(_value,item)=><Checkbox checked={qualificationIDs.includes(item.qualification_id)} disabled={saving} onChange={event=>setQualificationIDs(ids=>event.target.checked?[...ids,item.qualification_id]:ids.filter(id=>id!==item.qualification_id))}/>},{title:"资质名称",dataIndex:"qualification_name"},{title:"证书编号",dataIndex:"certificate_no"},{title:"有效期",render:(_value,item)=>formatPortalDateOnly(item.valid_to, "未设置到期日")},{title:"状态",render:()=> <Tag color="green">已通过</Tag>}]} /> : <Typography.Paragraph type="secondary">暂无已审核通过且在有效期内的资质。请核实项目要求后提交。</Typography.Paragraph>}
              <div className="workspace-form-actions"><LinkButton href="/workbench/qualifications" type="tertiary" theme="outline">管理企业资质</LinkButton><Button htmlType="submit" theme="solid" loading={saving} disabled={!ready || !!tenderDenial}>提交报名申请</Button></div>
            </Form>}
  </div>;
}
