"use client";

import { useEffect, useState } from "react";
import { IconArrowRight } from "@douyinfe/semi-icons";
import { Banner, Button, Progress, Steps, Table, Tag, Typography } from "@douyinfe/semi-ui";
import { LinkButton } from "@/components/link-button";
import { LoadingState } from "@/components/loading-state";
import { admissionProgress } from "@/lib/partner-admission";
import type { PortalProfile, PublicNotice } from "@/lib/iam-client";
import { readPartnerResponse } from "@/lib/partner-response.mjs";

const tasks = ["企业信息", "合作及财务信息", "确认提交"];

function LatestNotices() {
  const [notices, setNotices] = useState<PublicNotice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError("");
      try {
        const result = await readPartnerResponse<{ items: PublicNotice[] }>(await fetch("/api/partner/notices?page=1&limit=3", { cache: "no-store", signal: controller.signal }));
        if (!Array.isArray(result.items)) throw new Error("公告数据暂不可用");
        if (!controller.signal.aborted) setNotices(result.items.slice(0, 3));
      } catch (e) {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "公告加载失败");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [retry]);

  return <section className="workspace-panel admission-home-card" aria-label="最新招标公告">
    <Typography.Title heading={4}>最新招标公告</Typography.Title>
    {loading ? <LoadingState message="正在加载招标公告…" /> : error ?
      <Banner type="warning" fullMode={false} description={<div className="admission-notice-error">{error}<Button size="small" theme="borderless" onClick={() => setRetry(n => n + 1)}>重新加载</Button></div>} /> :
      <Table<PublicNotice> rowKey="round_id" size="small" pagination={false} dataSource={notices}
        empty={<div className="admission-home-empty">暂无公开招标公告</div>}
        columns={[
          { title: "项目名称", dataIndex: "tender_name", render: (name: string) => <span className="admission-notice-name" title={name}>{name}</span> },
          { title: "操作", width: 120, render: (_, item) => <LinkButton href={`/notices/${item.round_id}`} theme="borderless" size="small">查看详情</LinkButton> },
        ]} />}
  </section>;
}

export function AdmissionHome({ profile, canApply }: { profile: PortalProfile; canApply: boolean }) {
  const { completed, percent, submitted } = admissionProgress(profile);
  const rejected = profile.registration_status === "REJECTED";
  const title = rejected ? "入驻资料需要补正" : canApply ? "完成企业入驻，开启合作" : "企业入驻审核中";
  const description = rejected ? profile.review_remark || "请根据审核意见补充资料后重新提交。" : canApply
    ? "填写企业信息、合作及财务结算资料后确认提交。财务资料入驻必填，入驻后可自行修改，无需单独审核。"
    : "入驻资料已提交，请关注审核结果。审核期间可以浏览公开招标公告。";
  const rows = tasks.map((name, index) => ({ name, index }));
  return <div id="audit-progress" className="admission-home">
    <section className="workspace-panel admission-home-hero">
      <div className="admission-hero-top">
        <div className="admission-hero-copy">
          <Typography.Title heading={2}>{title}</Typography.Title>
          <Typography.Paragraph type="secondary">{description}</Typography.Paragraph>
        </div>
        <LinkButton href="/workbench/admission" theme="solid" size="large">{rejected ? "补正资料" : canApply ? "继续完善资料" : "查看审核进度"} <IconArrowRight /></LinkButton>
      </div>
      <div className="admission-home-progress">
        <Typography.Text strong>已完成 {completed} / 3 步</Typography.Text>
        <Progress percent={percent} strokeWidth={8} showInfo={false} aria-label="入驻资料完成进度" className="admission-progress-bar" />
        <span className="admission-progress-percent">{percent}%</span>
      </div>
    </section>

    <section className="workspace-panel admission-home-flow" aria-label="入驻流程">
      <Typography.Title heading={4}>入驻流程</Typography.Title>
      <Steps current={submitted || !canApply ? 2 : 1} type="basic" status="process">
        <Steps.Step title="账号注册" />
        <Steps.Step title="完善资料" />
        <Steps.Step title="入驻审核" />
        <Steps.Step title="正式合作" />
      </Steps>
    </section>

    <div className="admission-home-grid">
      <section className="workspace-panel admission-home-card" aria-label="待办理事项">
        <Typography.Title heading={4}>待办理事项</Typography.Title>
        <Table rowKey="index" size="small" pagination={false} dataSource={rows}
          columns={[
            { title: "事项", dataIndex: "name" },
            { title: "状态", width: "25%", render: (_, row) => row.index < completed ? <Tag color="green">已完成</Tag> :
                rejected ? <Tag color="amber">待补正</Tag> : <Tag color={row.index === completed ? "amber" : "grey"}>{row.index === completed ? "待完善" : "待完成"}</Tag> },
            { title: "操作", width: "45%", render: (_, row) => submitted ? (row.index === 2 ? <LinkButton theme="borderless" size="small" href="/workbench/admission">查看审核进度</LinkButton> : "—") :
                rejected ? (row.index === 0 ? <LinkButton theme="borderless" size="small" href="/workbench/admission">补正资料</LinkButton> : "—") :
                row.index < completed ? "—" : row.index === completed ? <LinkButton theme="borderless" size="small" href="/workbench/admission">{row.index === 2 ? "确认提交" : "继续填写"}</LinkButton> :
                <Typography.Text type="tertiary" size="small">{row.index === 2 ? "完成合作及财务信息后提交" : "完成企业信息后填写"}</Typography.Text> },
          ]} />
      </section>
      <LatestNotices />
    </div>
  </div>;
}
