import { Banner, Space, Tag, Typography } from "@douyinfe/semi-ui";
import { LinkButton } from "@/components/link-button";
import type { PublicNotice } from "@/lib/iam-client";
import { formatPortalDate } from "@/lib/partner-display";

type HistoricalRegistration={round_status?:string;round_closed_at?:string;round_summary?:PublicNotice;retender_round?:PublicNotice};

export function RetenderNotice({registration}:{registration:HistoricalRegistration}){
 const states:Record<string,string>={FAILED:"已流标",VOIDED:"已废标",TERMINATED:"已终止"};
 const label=states[registration.round_status||""];
 if(!label)return null;
 const next=registration.retender_round;
 return <Banner type="warning" fullMode={false} closeIcon={null} className="workspace-inline-message" description={<Space vertical align="start">
  <Space wrap><Tag color="grey">{label}</Tag><Typography.Text>{registration.round_summary?.round_no?`第 ${registration.round_summary.round_no} 轮`:"本轮招标"}已结束</Typography.Text>{registration.round_closed_at&&<Typography.Text type="secondary">关闭时间：{formatPortalDate(registration.round_closed_at)}</Typography.Text>}</Space>
  <Typography.Text>本轮报名、投标及报价记录保留为历史记录，不自动沿用到新轮次。</Typography.Text>
  {next?<Space wrap><Typography.Text>后续公开轮次：第 {next.round_no} 轮 · 报名截止 {formatPortalDate(next.registration_deadline_at)}</Typography.Text><LinkButton href={`/workbench/projects/${next.round_id}`} theme="solid">查看重招公告</LinkButton></Space>:<Typography.Text type="secondary">目前未取得同标段后续公开招标轮次。</Typography.Text>}
 </Space>}/>;
}
