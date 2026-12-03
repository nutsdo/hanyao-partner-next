"use client";

import { WorkbenchDetails } from "@/components/workbench-details";

import { publicBidRequirement } from "@/lib/classified-bid";
import NoticeBody from "@/components/notice-body";
import { LoadingState } from "@/components/loading-state";

import { LinkButton } from "@/components/link-button";
import { RetenderNotice } from "@/components/retender-notice";

import { Banner, Breadcrumb, Collapse, Empty, Space, Steps, Tabs, TabPane, Tag, Typography } from "@douyinfe/semi-ui";
import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { WorkspaceLayout, readPartnerResponse, useWorkbenchProfile } from "@/components/workspace-layout";
import PublicityObjections from "@/components/publicity-objections";
import { BidPanel } from "@/components/project-bids";
import { ProjectDocuments } from "@/components/project-documents";
import ProjectCommunication, { ProjectPurchaseList } from "@/components/project-communication";
import { AwardNoticeContent } from "@/components/project-award-notice";

import { projectProgress, useProjectPortfolio } from "@/lib/workbench-projects";
import type { PublicNotice, PublicNoticeChange } from "@/lib/iam-client";
import { formatPortalDate, noticeTypeText, procurementCategoryText, registrationStatusText } from "@/lib/partner-display";
import { useCurrentTime } from "@/lib/use-current-time";

function ProjectContent({ id }: { id: string }) {
  const { approved, loading: profileLoading } = useWorkbenchProfile();
  const portfolio = useProjectPortfolio(approved);
  const project = portfolio.projects.find(item => String(item.roundID) === id);
  const [notice, setNotice] = useState<PublicNotice>();
  const [changes, setChanges] = useState<PublicNoticeChange[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [changesError, setChangesError] = useState("");
  const search = useSearchParams();
  const router = useRouter();
  const requestedTab = search.get("tab") || "overview";
  const now = useCurrentTime();
  const validID = /^[1-9][0-9]*$/.test(id);
  const canBid = project?.registration?.status === "APPROVED";
  const tab = ["overview", "documents", "purchase", "communication", "bids", "award"].includes(requestedTab) ? requestedTab : "overview";

  useEffect(() => {
    if (!validID) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(`/api/partner/notices/${id}`, { cache: "no-store", signal: controller.signal });
        const result = await readPartnerResponse<PublicNotice>(response);
        if (!controller.signal.aborted) setNotice(result);
        try {
          const changesResponse = await fetch(`/api/partner/notices/${id}/changes`, { cache: "no-store", signal: controller.signal });
          const amendments = await readPartnerResponse<{ items: PublicNoticeChange[] }>(changesResponse);
          if (!controller.signal.aborted) setChanges(amendments.items ?? []);
        } catch {
          if (!controller.signal.aborted) setChangesError("公告变更暂未取得，请稍后刷新核实最新要求。");
        }
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "项目公告暂不可用");
      } finally { if (!controller.signal.aborted) setLoading(false); }
    })();
    return () => controller.abort();
  }, [id, validID]);

  const progress = project && projectProgress(project, now);
  const busy = loading || profileLoading || (approved && portfolio.loading);
  const summary=notice||project?.notice;
  const heading = summary?.tender_name || project?.award?.title || "项目详情";
  const blocked = <Banner type="info" fullMode={false} closeIcon={null} description="报名审核通过后开放招标文件与投标操作。可在项目概况中查看报名状态。" />;
  return <WorkspaceLayout title={heading} subtitle={summary ? [summary.lot_name, summary.round_no?`第 ${summary.round_no} 轮`:"", procurementCategoryText(summary.procurement_category)].filter(Boolean).join(" · ") : undefined}
    actions={<Space wrap>{progress && <Tag color={progress.color}>{progress.label}</Tag>}{summary && <Typography.Text type="secondary">投标截止 {formatPortalDate(project?.bidHistory?.bid_deadline_at||summary.bid_deadline_at)}</Typography.Text>}</Space>}>
    <Breadcrumb className="workspace-breadcrumb"><Breadcrumb.Item href="/workbench/projects">我的项目</Breadcrumb.Item><Breadcrumb.Item>项目详情</Breadcrumb.Item></Breadcrumb>
    {!validID ? <Banner type="danger" fullMode={false} description="项目编号无效，请返回我的项目重新选择。" /> : busy ? <LoadingState message="正在读取项目…" variant="page" /> : <>
      {[error, changesError, ...portfolio.warnings].filter(Boolean).map(message => <Banner key={message} type="warning" fullMode={false} closeIcon={null} className="workspace-inline-message" description={message} />)}
      {project?.registration && <Steps className="workspace-project-steps" size="small" type="basic"
        current={project.award || project.bidHistory?.award_result ? 3 : project.bid?.status === "SUBMITTED" ? 2 : canBid ? 1 : 0}
        status={project.registration.status === "REJECTED" ? "error" : "process"}>
        <Steps.Step title="报名审核" /><Steps.Step title="提交投标" /><Steps.Step title="等待结果" /><Steps.Step title="中标结果" />
      </Steps>}
      <Tabs className="workspace-project-tabs" lazyRender activeKey={tab} onChange={value => router.replace(`/workbench/projects/${id}?tab=${value}`, { scroll: false })}>
        <TabPane tab="项目概况" itemKey="overview">
          {project?.registration&&<RetenderNotice registration={project.registration}/>}
          <div className="workspace-panel workspace-project-panel">
            {summary ? <>
              <WorkbenchDetails data={[
                { key: "项目编号", value: summary.tender_code },
                { key: "标段名称", value: summary.lot_name },
                { key: "采购类别", value: procurementCategoryText(summary.procurement_category) },
                { key: "投标要求", value: publicBidRequirement(summary) },
                { key: "报名截止", value: formatPortalDate(summary.registration_deadline_at) },
                { key: "投标截止", value: formatPortalDate(summary.bid_deadline_at) },
                ...(project?.registration ? [{ key: "报名状态", value: registrationStatusText(project.registration.status) }] : []),
              ]} />
              {notice?<div className="workspace-notice-body"><Typography.Title heading={3}>{notice.notice_title || "项目要求"}</Typography.Title><NoticeBody value={notice.notice_content || "项目要求暂未公布，请联系采购方核实。"} /></div>:<Banner type="info" description="仅展示本企业报名所关联的历史轮次摘要，原公开公告正文当前不可用。"/>}
            </> : <Empty title="项目公告暂不可用" />}
            {changes.length > 0 && <Collapse>{changes.map(change => <Collapse.Panel itemKey={String(change.notice_id)} key={change.notice_id} header={`${noticeTypeText(change.notice_type)} · ${change.title}`}>
              <Typography.Text type="secondary">{formatPortalDate(change.published_at)}</Typography.Text><NoticeBody value={change.content} />
            </Collapse.Panel>)}</Collapse>}
          </div>
          {notice && !project?.registration && !project?.award && (approved ? <div className="workspace-panel workspace-project-panel workspace-registration-panel"><div className="workspace-form-actions"><LinkButton href="/workbench/notices" theme="outline">返回公告列表</LinkButton><LinkButton href={`/workbench/registrations?round_id=${id}`} theme="solid">立即报名</LinkButton></div></div> : <Banner type="info" fullMode={false} description={<Space>企业资料审核通过后即可报名。<LinkButton href="/workbench" theme="borderless">完善企业资料</LinkButton></Space>} />)}
        </TabPane>
        <TabPane tab="招标文件" itemKey="documents"><div className="workspace-panel workspace-project-panel">{canBid ? <ProjectDocuments roundID={id} /> : blocked}</div></TabPane>
        <TabPane tab="采购清单" itemKey="purchase"><div className="workspace-panel workspace-project-panel">{canBid ? <ProjectPurchaseList roundID={id}/> : blocked}</div></TabPane>
        <TabPane tab="答疑澄清与补遗" itemKey="communication"><div className="workspace-panel workspace-project-panel">{canBid ? <ProjectCommunication roundID={id} requestedNoticeID={tab==="communication"?search.get("notice_id")||"":""}/> : blocked}</div></TabPane>
        <TabPane tab="投标文件" itemKey="bids"><div className="workspace-panel workspace-project-panel">{canBid ? <BidPanel roundID={id} onUpdated={portfolio.refresh} /> : blocked}</div></TabPane>
        <TabPane tab="中标结果与通知" itemKey="award"><div className="workspace-panel workspace-project-panel">
          {canBid && project?.bidHistory?.bid_rule_version ? <PublicityObjections key={id} roundID={id}/> : null}
          {project?.bidHistory?.award_result && <Banner type={project.bidHistory.award_result.status==="WON"?"success":"info"} fullMode={false} closeIcon={null} description={<Space vertical align="start"><Typography.Text strong>{project.bidHistory.award_result.status==="WON"?"本企业已中标":"本企业未中标"}</Typography.Text><Typography.Text type="secondary">结果发布时间：{formatPortalDate(project.bidHistory.award_result.published_at)}</Typography.Text><LinkButton href="/awards" theme="borderless">查看正式中标结果公告</LinkButton></Space>} />}
          {approved&&(project?.award||project?.bidHistory?.award_result?.status==="WON")&&<Space><LinkButton href={`/workbench/contracts?round_id=${id}`} theme="borderless">查看本轮关联合同</LinkButton></Space>}
          {project?.award ? <AwardNoticeContent id={String(project.award.notice_id)} embedded /> : <Empty title={project?.bidHistory?.award_result?.status==="NOT_WON"?"本轮已结束":project?.bidHistory?.award_result?.status==="WON"?"等待中标通知书":"暂无中标通知书"} description={project?.bidHistory?.award_result?.status==="NOT_WON"?"可查看公开发布的中标结果公告。":"正式通知书发送至本企业后，可在此查看和签收。"} />}
        </div></TabPane>
      </Tabs>
    </>}
  </WorkspaceLayout>;
}

function ProjectRoute() {
  const params = useParams<{ id: string }>();
  return <ProjectContent key={params.id} id={params.id} />;
}
export default function ProjectDetailPage() {
  return <Suspense fallback={<div className="workspace-content"><LoadingState message="正在加载项目…" variant="page" /></div>}><ProjectRoute /></Suspense>;
}
