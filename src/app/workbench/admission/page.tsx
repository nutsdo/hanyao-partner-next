"use client";

import { LoadingState } from "@/components/loading-state";

import { LinkButton } from "@/components/link-button";

import { Banner, Tag, Typography, Steps, Table } from "@douyinfe/semi-ui";
import { WorkspaceLayout, useWorkbenchProfile } from "@/components/workspace-layout";
import { AdmissionSummary, PartnerAdmissionForm } from "@/components/partner-admission-form";
import { admissionDraftFromProfile } from "@/lib/partner-admission";
import { formatPortalDate, registrationStatusText } from "@/lib/partner-display";

export default function AdmissionPage() {
  const { profile, loading, error, approved, canApply, markSubmitted } = useWorkbenchProfile();
  return <WorkspaceLayout title="企业入驻" subtitle="完善企业及合作信息，提交审核后进入正式合作。">
    {loading ? <div className="workspace-panel workspace-loading"><LoadingState message="正在读取企业资料…" variant="page" /></div> : error || !profile ? <Banner type="danger" fullMode={false} description={error || "暂未取得账号信息"}/> : approved ? <Banner type="success" fullMode={false} description={<span>企业入驻已通过。 <LinkButton href="/workbench/company" theme="borderless">查看企业档案</LinkButton></span>}/> : <>
      {profile.registration_status==="REJECTED" && <Banner className="workspace-inline-message" type="danger" fullMode={false} closeIcon={null} title="审核未通过，请补正后重新提交" description={profile.review_remark || "请联系采购方确认审核原因。"}/>}
      {canApply ? <PartnerAdmissionForm key={profile.account_id} profile={profile} onSubmitted={markSubmitted}/> : <>
        <div className="workspace-panel workspace-inline-message admission-status">
          <Typography.Title heading={4}>入驻审核中</Typography.Title>
          <Tag color="amber">{registrationStatusText(profile.registration_status)}</Tag>
          <Typography.Text>企业名称：{profile.enterprise_name}</Typography.Text>
          <Typography.Text type="secondary">{profile.submitted_at ? "提交时间："+formatPortalDate(profile.submitted_at) : "企业资料已提交，请关注审核结果。"}</Typography.Text>
          {profile.review_remark && <Typography.Paragraph>审核意见：{profile.review_remark}</Typography.Paragraph>}
        </div>
        <div className="workspace-panel workspace-inline-message"><Steps current={1} type="basic"><Steps.Step title="已提交"/><Steps.Step title="审核中"/><Steps.Step title="审核结果"/></Steps></div>
        <div className="workspace-panel workspace-inline-message"><Typography.Title heading={5}>审核资料</Typography.Title><Table pagination={false} rowKey="name" dataSource={[{name:"企业信息",content:"企业基本信息、营业执照",status:"待审核"},{name:"合作信息",content:"合作业务、主要联系人、证明资料",status:"待审核"},{name:"财务结算",content:"开票信息及对公账户",status:profile.admission_details?.finance?"已提交（无需单独审核）":"未完善"},{name:"入驻承诺",content:"资料真实性及入驻承诺",status:profile.admission_details?.commitment_confirmed?"已确认":"未取得"}]} columns={[{title:"审核内容",dataIndex:"name"},{title:"资料概况",dataIndex:"content"},{title:"状态",dataIndex:"status"}]}/></div>
        <div className="workspace-panel"><AdmissionSummary draft={admissionDraftFromProfile(profile)} email={profile.email}/></div>
      </>}
      {!!profile.review_history?.length && <div className="workspace-panel admission-history"><Typography.Title heading={5}>历史审核记录</Typography.Title>{profile.review_history.map((item,i)=><div key={i}><Tag color="red">{registrationStatusText(item.status)}</Tag> <Typography.Text type="secondary">{formatPortalDate(item.reviewed_at)}</Typography.Text><Typography.Paragraph>{item.remark}</Typography.Paragraph></div>)}</div>}
    </>}
  </WorkspaceLayout>;
}
