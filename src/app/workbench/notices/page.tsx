"use client";

import { LoadingState } from "@/components/loading-state";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { IconSearch } from "@douyinfe/semi-icons";
import { Banner, Button, Empty, Input, Pagination, Select, Space, Tag, Table, Tabs } from "@douyinfe/semi-ui";
import { WorkspaceLayout, readPartnerResponse, useWorkbenchProfile } from "@/components/workspace-layout";
import { LinkButton } from "@/components/link-button";
import type { PublicNotice } from "@/lib/iam-client";
import { publicBidRequirement } from "@/lib/classified-bid";
import { formatPortalDate, procurementCategoryText } from "@/lib/partner-display";
import { useCurrentTime } from "@/lib/use-current-time";

type NoticePage = { total: number; items: PublicNotice[] };
const pageSize = 10;

function NoticesContent({ requestedRoundID }: { requestedRoundID: string }) {
  const { approved } = useWorkbenchProfile();
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [data, setData] = useState<NoticePage>({ total: 0, items: [] });
  const [allNotices, setAllNotices] = useState<PublicNotice[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  useEffect(()=>{ if (/^[1-9][0-9]*$/.test(requestedRoundID) && approved) router.replace(`/workbench/registrations?round_id=${requestedRoundID}`); },[requestedRoundID,approved,router]);
  const [retry, setRetry] = useState(0);

  const filtering = !!query.trim() || category !== "ALL" || status !== "ALL";
  const now = useCurrentTime();

  useEffect(() => {
    const controller = new AbortController();
    async function readPage(number: number, limit: number) {
      const response = await fetch(`/api/partner/notices?page=${number}&limit=${limit}`, { cache: "no-store", signal: controller.signal });
      const result = await readPartnerResponse<NoticePage>(response);
      if (!Array.isArray(result.items) || !Number.isSafeInteger(result.total) || result.total < 0) throw new Error("公告数据格式不正确，请稍后重试。");
      return result;
    }
    async function load() {
      setLoading(true);
      setError("");
      try {
        if (filtering) {
          if (allNotices === null) {
            const first = await readPage(1, 30);
            const collected = new Map(first.items.map(item => [item.round_id, item]));
            let total = first.total;
            // Collect every public page before presenting search results.
            for (let next = 2; next <= Math.ceil(total / 30); next += 4) {
              const pages = await Promise.all(Array.from({ length: Math.min(4, Math.ceil(total / 30) - next + 1) }, (_, index) => readPage(next + index, 30)));
              for (const result of pages) {
                total = Math.max(total, result.total);
                result.items.forEach(item => collected.set(item.round_id, item));
              }
            }
            if (collected.size < total) throw new Error("公告列表正在更新，未能获取完整检索数据，请重试。");
            if (!controller.signal.aborted) setAllNotices([...collected.values()]);
          }
        } else {
          const result = await readPage(page, pageSize);
          if (!controller.signal.aborted) setData(result);
        }
      } catch (err) {
        if (!controller.signal.aborted) setError(filtering ? `完整公告检索加载失败：${err instanceof Error ? err.message : "请稍后重试"}` : err instanceof Error ? err.message : "公告加载失败");
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load();
    return () => controller.abort();
  }, [page, filtering, retry, allNotices]);

  function deadlineStatus(item: PublicNotice) {
    if (!item.registration_deadline_at || !Number.isFinite(Date.parse(item.registration_deadline_at))) return "UNKNOWN";
    return now >= Date.parse(item.registration_deadline_at) ? "CLOSED" : "OPEN";
  }
  const filteredItems = (allNotices ?? []).filter(item => {
    const matchesQuery = `${item.tender_name} ${item.tender_code} ${item.lot_name} ${item.notice_title ?? ""}`.toLowerCase().includes(query.trim().toLowerCase());
    return matchesQuery && (category === "ALL" || category === procurementCategoryText(item.procurement_category)) && (status === "ALL" || status === deadlineStatus(item));
  });
  const items = filtering ? filteredItems.slice((page - 1) * pageSize, page * pageSize) : data.items;
  const resultTotal = filtering ? filteredItems.length : data.total;
  const categories = [...new Set(["GOODS", "SERVICE", "WORKS", "OTHER", ...(allNotices ?? data.items).map(item => item.procurement_category)].filter(Boolean).map(procurementCategoryText))];
  const busy = loading || (filtering && allNotices === null && !error);

  return <WorkspaceLayout title="招标公告" subtitle="查看最新招标信息，选择项目并提交报名资料。">
    {!approved && <Banner className="workspace-inline-message" type="info" description={<Space wrap><span>您可以浏览全部公开公告，企业审核通过后即可报名。</span><Link href="/workbench/admission">完善企业资料</Link></Space>} />}
    <section className="workspace-panel">
      <Tabs activeKey={status} onChange={v=>{setStatus(v);setPage(1);}} tabList={[{itemKey:"ALL",tab:"全部公告"},{itemKey:"OPEN",tab:"报名中"},{itemKey:"CLOSED",tab:"报名已截止"},{itemKey:"UNKNOWN",tab:"截止时间未公布"}]}/>
      <div className="workspace-filters">
        <Input aria-label="搜索公告" prefix={<IconSearch />} placeholder="搜索项目名称、编号或标段" value={query} onChange={value => { setQuery(value); setPage(1); }} showClear style={{ width: 320, maxWidth: "100%" }} />
        <Select aria-label="采购类别" value={category} onChange={value => { setCategory(String(value)); setPage(1); }} optionList={[{ value: "ALL", label: "全部采购类别" }, ...categories.map(value => ({ value, label: value }))]} style={{ width: 180 }} />
        <Select aria-label="报名状态" value={status} onChange={value => { setStatus(String(value)); setPage(1); }} optionList={[{ value: "ALL", label: "全部报名状态" }, { value: "OPEN", label: "报名中" }, { value: "CLOSED", label: "报名已截止" }, { value: "UNKNOWN", label: "截止时间未公布" }]} style={{ width: 180 }} />
        <Button theme="solid" onClick={()=>{setPage(1);setRetry(v=>v+1);}}>查询</Button><Button type="tertiary" theme="outline" onClick={()=>{setQuery("");setCategory("ALL");setStatus("ALL");setPage(1);}}>重置</Button>
      </div>
      {busy ? <LoadingState message={filtering ? "正在检索全部招标公告…" : "正在加载招标公告…"} variant="page" /> : error ? <Banner type="danger" description={<Space wrap><span>{error}</span><Button onClick={() => setRetry(value => value + 1)}>重新加载</Button></Space>} /> : items.length === 0 ? <Empty title={filtering ? "暂无符合条件的公告" : "暂无招标公告"} description={filtering ? "请调整搜索或筛选条件。" : "最新招标信息发布后将在此展示。"} /> : <Table<PublicNotice> rowKey="round_id" dataSource={items} pagination={false} columns={[
 {title:"项目编号",dataIndex:"tender_code"},
 {title:"项目名称",dataIndex:"tender_name"},
 {title:"采购类别",render:(_,item)=>procurementCategoryText(item.procurement_category)},
 {title:"投标要求",render:(_,item)=>publicBidRequirement(item)},
 {title:"报名截止",render:(_,item)=>formatPortalDate(item.registration_deadline_at)},
 {title:"项目状态",render:(_,item)=>{const stage=deadlineStatus(item);return <Tag color={stage==="OPEN"?"green":"grey"}>{stage==="OPEN"?"报名中":stage==="CLOSED"?"报名已截止":"截止时间未公布"}</Tag>}},
 {title:"操作",render:(_,item)=><Space wrap><LinkButton href={approved?`/workbench/projects/${item.round_id}`:`/notices/${item.round_id}`} theme="borderless">查看详情</LinkButton>{deadlineStatus(item)==="OPEN"&&<LinkButton href={approved?`/workbench/registrations?round_id=${item.round_id}`:"/workbench/admission"} theme="borderless">{approved?"立即报名":"完善入驻"}</LinkButton>}</Space>},
 ]}/>}
      {!busy && !error && resultTotal > pageSize && <div className="workspace-form-actions"><Pagination currentPage={page} pageSize={pageSize} total={resultTotal} showSizeChanger={false} onPageChange={setPage} /></div>}
    </section>
  </WorkspaceLayout>;
}

function NoticesRoute() {
  const params = useSearchParams();
  const roundID = params.get("round_id") ?? "";
  return <NoticesContent key={roundID} requestedRoundID={roundID} />;
}

export default function WorkbenchNoticesPage() {
  return <Suspense fallback={<div className="workspace-content"><LoadingState message="正在加载招标公告…" variant="page" /></div>}><NoticesRoute /></Suspense>;
}
