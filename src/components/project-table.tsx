"use client";

import { LoadingState } from "@/components/loading-state";
import { LinkButton } from "@/components/link-button";

import { Space, Table, Tag, Typography } from "@douyinfe/semi-ui";
import Link from "next/link";
import { formatPortalDate, procurementCategoryText } from "@/lib/partner-display";
import { projectAction, projectProgress, type WorkbenchProject } from "@/lib/workbench-projects";

export function ProjectTable({ projects, loading, now, pagination = true }: {
  projects: WorkbenchProject[]; loading: boolean; now: number; pagination?: boolean;
}) {
  if (loading && projects.length === 0) return <LoadingState message="正在加载项目…" variant="page" />;
  return <Table<WorkbenchProject>
    className="workspace-project-table"
    rowKey="roundID"
    loading={loading}
    dataSource={projects}
    empty="暂无项目，可前往招标公告选择项目报名。"
    pagination={pagination ? { pageSize: 10, hideOnSinglePage: true } : false}
    columns={[
      { title: "项目名称", dataIndex: "roundID", width: "36%", render: (_, project) => <div className="workspace-project-name">
        <Link href={`/workbench/projects/${project.roundID}`}>{project.notice?.tender_name || project.award?.title || "项目公告暂不可用"}</Link>
        <Typography.Text type="secondary" size="small">{[project.notice?.lot_name, project.notice && procurementCategoryText(project.notice.procurement_category)].filter(Boolean).join(" · ")}</Typography.Text>
      </div> },
      { title: "当前进度", render: (_, project) => { const progress = projectProgress(project, now); return <Tag color={progress.color}>{progress.label}</Tag>; } },
      { title: "关键时间", render: (_, project) => <Typography.Text size="small" type="secondary">
        {project.award ? `签发 ${formatPortalDate(project.award.issued_at)}` : `投标截止 ${formatPortalDate(project.bidHistory?.bid_deadline_at || project.bid?.bid_deadline_at || project.notice?.bid_deadline_at)}`}
      </Typography.Text> },
      { title: "下一步", width: 210, render: (_, project) => { const action = projectAction(project, now); return <Space wrap spacing={4}>
        <LinkButton href={action.href} theme="light" size="small">{action.label}</LinkButton>
        {project.registration?.retender_round&&<LinkButton href={`/workbench/projects/${project.registration.retender_round.round_id}`} theme="borderless" size="small">查看重招</LinkButton>}
        {project.registration?.status === "APPROVED" && !project.award && <LinkButton href={`/workbench/projects/${project.roundID}?tab=documents`} theme="borderless" type="tertiary" size="small">招标文件</LinkButton>}
      </Space>; } },
    ]}
  />;
}
