"use client";

import { LoadingState } from "@/components/loading-state";

import { AdmissionHome } from "@/components/admission-home";
import { LinkButton } from "@/components/link-button";

import { IconFile, IconMailStroked, IconShield } from "@douyinfe/semi-icons";
import { Banner, Empty, Space, Table, Tag, Typography } from "@douyinfe/semi-ui";
import { useEffect, useState } from "react";
import type { PublicNotice } from "@/lib/iam-client";
import { WorkspaceLayout, readPartnerResponse, useWorkbenchProfile } from "@/components/workspace-layout";
import { formatPortalDate, formatPortalDateOnly } from "@/lib/partner-display";
import { cooperationTypeLabel } from "@/lib/partner-admission";
import { bidCompleteness } from "@/lib/classified-bid";
import { projectCanEditBid, projectAction, projectProgress, useProjectPortfolio } from "@/lib/workbench-projects";
import { useCurrentTime } from "@/lib/use-current-time";

type Qualification = { qualification_id: number; qualification_name: string; status: string; valid_to?: string | null };

export default function WorkbenchPage() {
  const { profile, loading, error, approved, canApply } = useWorkbenchProfile();
  const portfolio = useProjectPortfolio(approved);
  const [qualifications, setQualifications] = useState<Qualification[]>([]);
  const [qualificationError, setQualificationError] = useState("");
  const [qualificationLoading, setQualificationLoading] = useState(true);
  const now = useCurrentTime();
  const [latest, setLatest] = useState<PublicNotice[]>([]);
  const [noticeError,setNoticeError]=useState("");
  const [noticeLoading,setNoticeLoading]=useState(true);
  useEffect(()=>{
    if (!approved) return;
    const controller=new AbortController();
    fetch("/api/partner/notices?page=1&limit=5",{cache:"no-store",signal:controller.signal})
      .then(r=>readPartnerResponse<{items:PublicNotice[]}>(r)).then(r=>{if(!controller.signal.aborted)setLatest(r.items||[]);})
      .catch(()=>{if(!controller.signal.aborted)setNoticeError("最新公告暂未取得");})
      .finally(()=>{if(!controller.signal.aborted)setNoticeLoading(false);});
    return ()=>controller.abort();
  },[approved]);
  useEffect(() => {
    if (!approved) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch("/api/partner/qualifications", { cache: "no-store", signal: controller.signal });
        const result = await readPartnerResponse<{ items: Qualification[] }>(response);
        if (!controller.signal.aborted) setQualifications(result.items ?? []);
      } catch (err) {
        if (!controller.signal.aborted) setQualificationError(err instanceof Error ? err.message : "资质信息暂未取得");
      } finally { if (!controller.signal.aborted) setQualificationLoading(false); }
    })();
    return () => controller.abort();
  }, [approved]);

  const expiring = qualifications.filter(item => item.status === "APPROVED" && item.valid_to &&
    new Date(`${item.valid_to.slice(0, 10)}T23:59:59+08:00`).getTime() <= now + 30 * 86400000);
  const validCount = qualifications.filter(item => item.status === "APPROVED" && (!item.valid_to ||
    new Date(`${item.valid_to.slice(0, 10)}T23:59:59+08:00`).getTime() >= now)).length;
  const tasks = portfolio.projects.flatMap(project => {
    const progress = projectProgress(project, now);
    const action = projectAction(project, now);
    const name = project.notice?.tender_name || project.award?.title || "项目公告暂不可用";
    const rows:{key:string;title:string;description:string;time:string;href:string;action:string;icon:typeof IconFile}[]=[];
    if(project.registration?.status==="APPROVED"&&!project.bidError){
      const history=project.bidHistory, href=`/workbench/projects/${project.roundID}?tab=communication`;
      if(history?.unacknowledged_changes)rows.push({key:`ack-${project.roundID}`,title:"确认知悉正式澄清 / 补遗",description:name+" · "+history.unacknowledged_changes+" 份公告待知悉",time:"待知悉",href,action:"查看公告",icon:IconMailStroked});
      if(!progress.ended&&history?.addendum_decision_pending)rows.push({key:`decision-${project.roundID}`,title:"补遗原投标处理待确认",description:name,time:"等待发标人决定",href,action:"查看补遗",icon:IconFile});
      if(!progress.ended&&history?.addendum_resubmit_required)rows.push({key:`resubmit-${project.roundID}`,title:"补遗要求重新提交投标",description:name,time:`投标截止 ${formatPortalDate(history.bid_deadline_at)}`,href:history.can_edit?`/workbench/projects/${project.roundID}?tab=bids`:href,action:"查看处理要求",icon:IconFile});
      else if(!progress.ended&&history?.addendum_original_invalid)rows.push({key:`invalid-${project.roundID}`,title:"原投标已被判定无效",description:name,time:"查看处理决定",href,action:"查看补遗",icon:IconFile});
    }
    if (project.award && project.needsReceipt) rows.push({ key: `award-${project.roundID}`, title: "签收中标通知书", description: name, time: "待签收", href: action.href, action: action.label, icon: IconMailStroked });
    if (projectCanEditBid(project,now) && project.bid?.status !== "SUBMITTED") {
      rows.push({ key: `bid-${project.roundID}`, title: "提交投标文件", description: name+" · 文件完整度 "+bidCompleteness(project.bidHistory), time: `投标截止 ${formatPortalDate(project.bid?.bid_deadline_at || project.notice?.bid_deadline_at)}`, href: action.href, action: "继续投标", icon: IconFile });
    }
    return rows;
  });
  expiring.forEach(item => tasks.push({ key: `qualification-${item.qualification_id}`, title: "更新资质证书", description: item.qualification_name, time: `到期日 ${item.valid_to?.slice(0, 10)}`, href: "/workbench/qualifications", action: "更新证书", icon: IconShield }));

  return <WorkspaceLayout title="工作台首页" subtitle="欢迎使用合作商工作台"
    breadcrumb="工作台首页">
    {loading ? <div className="workspace-panel workspace-loading"><LoadingState message="正在加载工作台…" variant="page" /></div> : error || !profile ?
      <Banner type="danger" fullMode={false} closeIcon={null} description={error || "账号信息暂未取得，请刷新。"} /> : !approved ? <AdmissionHome profile={profile} canApply={canApply} /> : <>
        {[...portfolio.warnings, qualificationError].filter(Boolean).map(message => <Banner key={message} type="warning" fullMode={false} closeIcon={null} className="workspace-inline-message" description={message} />)}
        <div className="design-dashboard">
          <div className="workspace-company-strip"><Space wrap><span className="workspace-task-icon"><IconFile/></span><div><Space wrap><Typography.Title heading={4}>{profile.enterprise_name}</Typography.Title><Tag color="green">企业认证已通过</Tag></Space><Space wrap><Tag color="green">门户准入：已启用</Tag><Tag color={profile.tender_enabled === true ? "green" : "grey"}>投标准入：{profile.tender_enabled === true ? "已启用" : profile.tender_enabled === false ? "未启用" : "待确认"}</Tag><Typography.Text type="secondary">有效资质 {qualificationLoading || qualificationError ? "—" : validCount} 项</Typography.Text><Typography.Text type="secondary">合作类型：{(profile.admitted_cooperation_types || []).map(cooperationTypeLabel).join("、") || "—"}</Typography.Text></Space></div></Space><LinkButton href="/workbench/company" theme="outline">企业档案 →</LinkButton></div>
          <div className="design-metrics">{[
            ["报名中",portfolio.projects.filter(p=>p.registration&&!["APPROVED","REJECTED","CANCELLED","WITHDRAWN"].includes(p.registration.status)).length],
            ["投标中",portfolio.projects.filter(p=>p.registration?.status==="APPROVED"&&!p.award&&!projectProgress(p,now).ended).length],
            ["已中标",portfolio.projects.filter(p=>p.award).length],
            ["待签收",portfolio.projects.filter(p=>p.needsReceipt).length],
          ].map(([label,count])=><div className="workspace-panel" key={label}><Typography.Text type="secondary">{label}</Typography.Text><strong>{portfolio.loading||portfolio.warnings.length?"—":count}</strong></div>)}</div>
          <section className="workspace-panel">
            <Typography.Title heading={5}>我的业务待办</Typography.Title>
            <Table rowKey="key" size="small" loading={portfolio.loading || qualificationLoading} dataSource={tasks} pagination={{pageSize: 8}} empty={<Empty title="暂无待办事项"/>}
              columns={[
                {title:"项目 / 资质",dataIndex:"description"},
                {title:"事项",dataIndex:"title"},
                {title:"状态 / 办理时间",dataIndex:"time"},
                {title:"操作",render:(_,task)=><LinkButton href={task.href} theme="borderless" size="small">{task.action}</LinkButton>},
              ]}/>
          </section>
          <section className="workspace-panel">
            <Typography.Title heading={5}>我的投标进度</Typography.Title>
            <Table rowKey="roundID" size="small" loading={portfolio.loading} dataSource={portfolio.projects.filter(p=>p.registration?.status==="APPROVED" || !!p.bid)} pagination={{pageSize:8}} empty={<Empty title="暂无投标记录"/>}
              columns={[
                {title:"项目",render:(_,p)=>p.notice?.tender_name || p.award?.title || "项目公告暂不可用"},
                {title:"标段 / 轮次",render:(_,p)=><>{p.notice?.lot_name || "—"}{p.notice?.round_no ? " / 第"+p.notice.round_no+"轮" : ""}</>},
                {title:"提交版本",render:(_,p)=>p.bid ? "V"+p.bid.version_no : "—"},
                {title:"状态",render:(_,p)=>{const state=projectProgress(p,now);return <Tag color={state.color}>{state.label}</Tag>}},
                {title:"投标截止",render:(_,p)=>formatPortalDate(p.bidHistory?.bid_deadline_at || p.bid?.bid_deadline_at || p.notice?.bid_deadline_at)},
                {title:"操作",render:(_,p)=>{const action=projectAction(p,now);return <LinkButton href={action.href} theme="borderless" size="small">{action.label}</LinkButton>}},
              ]}/>
          </section>
          <section className="workspace-panel">
            <Typography.Title heading={5}>资质及审核提醒</Typography.Title>
            {qualificationLoading?<LoadingState message="正在读取资质…"/>:qualificationError?<Typography.Text type="secondary">{qualificationError}</Typography.Text>:expiring.length===0?<Empty title="暂无资质到期提醒"/>:expiring.map(item=><div className="design-simple-row" key={item.qualification_id}><Typography.Text>{item.qualification_name}</Typography.Text><Tag color="amber">到期日 {formatPortalDateOnly(item.valid_to)}</Tag></div>)}
            <LinkButton href="/workbench/qualifications" theme="borderless">查看资质</LinkButton>
          </section>
          <section className="workspace-panel">
            <Typography.Title heading={5}>最新招标公告</Typography.Title>
            {noticeError?<Typography.Text type="secondary">{noticeError}</Typography.Text>:<Table rowKey="round_id" size="small" loading={noticeLoading} dataSource={latest} pagination={false} empty={<Empty title="暂无招标公告"/>}
              columns={[
                {title:"公告",render:(_,item)=>item.notice_title || item.tender_name},
                {title:"报名截止",render:(_,item)=>formatPortalDate(item.registration_deadline_at)},
                {title:"操作",render:(_,item)=><LinkButton href={`/workbench/projects/${item.round_id}`} theme="borderless" size="small">查看详情</LinkButton>},
              ]}/>}
            <LinkButton href="/workbench/notices" theme="borderless">查看全部公告</LinkButton>
          </section>
        </div>
      </>}
  </WorkspaceLayout>;
}
