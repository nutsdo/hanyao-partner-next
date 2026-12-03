"use client";

import { LinkButton } from "@/components/link-button";

import { Banner, Input, Select, Space, Tabs, TabPane } from "@douyinfe/semi-ui";
import { useState } from "react";
import { WorkspaceLayout, useWorkbenchProfile } from "@/components/workspace-layout";
import { ProjectTable } from "@/components/project-table";
import { projectProgress, useProjectPortfolio } from "@/lib/workbench-projects";
import { useCurrentTime } from "@/lib/use-current-time";

export default function ProjectsPage() {
  const { approved, loading: profileLoading } = useWorkbenchProfile();
  const { projects, loading, warnings } = useProjectPortfolio(approved);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("all");
  const [status, setStatus] = useState("");
  const now = useCurrentTime();
  const labels = [...new Set(projects.map(project => projectProgress(project, now).label))];
  const filtered = projects.filter(project => {
    const progress = projectProgress(project, now);
    const name = [project.notice?.tender_name, project.notice?.lot_name, project.award?.title].join(" ");
    return name.toLowerCase().includes(query.trim().toLowerCase()) && (!status || progress.label === status) &&
      (tab === "all" || (tab === "ended" ? progress.ended : !progress.ended));
  });
  return <WorkspaceLayout title="我的项目" subtitle="查看报名、投标与中标进度。"
    actions={<LinkButton href="/workbench/notices">浏览招标公告</LinkButton>}>
    {!profileLoading && !approved ? <Banner type="info" fullMode={false} description={<Space>企业资料审核通过后，可在此查看项目。<LinkButton href="/workbench" theme="borderless">完善企业资料</LinkButton></Space>} /> : <>
      {warnings.map(message => <Banner key={message} className="workspace-inline-message" type="warning" fullMode={false} description={message} closeIcon={null} />)}
      <div className="workspace-panel">
        <Tabs activeKey={tab} onChange={setTab}>
          <TabPane tab="全部" itemKey="all" />
          <TabPane tab="进行中" itemKey="active" />
          <TabPane tab="已结束" itemKey="ended" />
        </Tabs>
        <div className="workspace-filters">
          <Input aria-label="搜索项目名称" placeholder="搜索项目名称或标段" value={query} onChange={setQuery} showClear style={{ width: 300, maxWidth: "100%" }} />
          <Select aria-label="当前进度" placeholder="当前进度" value={status || undefined} showClear onChange={value => setStatus(typeof value === "string" ? value : "")}
            optionList={labels.map(label => ({ label, value: label }))} style={{ width: 180 }} />
        </div>
        <ProjectTable projects={filtered} loading={loading || profileLoading} now={now} />
      </div>
    </>}
  </WorkspaceLayout>;
}
