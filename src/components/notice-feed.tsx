"use client";

import { LoadingState } from "@/components/loading-state";
import Link from "next/link";
import { useEffect, useState } from "react";
import { IconArrowRight, IconFile, IconSearch } from "@douyinfe/semi-icons";
import { Button, Input, Select, Pagination } from "@douyinfe/semi-ui";
import type { PublicNotice } from "@/lib/iam-client";
import { publicBidRequirement } from "@/lib/classified-bid";
import { formatPortalDate, formatPortalDateOnly, procurementCategoryText } from "@/lib/partner-display";

type NoticePage = { total: number; items: PublicNotice[] };
type Filters = { keyword: string; category: string; status: string };
const blank: Filters = { keyword: "", category: "", status: "all" };
const categories = ["货物采购", "服务采购", "工程采购", "其他", "其他采购类别", "未注明"];

function registrationStatus(item: PublicNotice) {
  const end = item.registration_deadline_at ? Date.parse(item.registration_deadline_at) : NaN;
  return !Number.isFinite(end) ? "unknown" : end > Date.now() ? "open" : "closed";
}

async function getPage(page: number, limit: number, signal: AbortSignal): Promise<NoticePage> {
  const response = await fetch(`/api/partner/notices?page=${page}&limit=${limit}`, { signal, cache: "no-store" });
  if (!response.ok) throw new Error("公告服务暂不可用，请稍后再试");
  const body = await response.json() as NoticePage;
  if (!body || !Array.isArray(body.items) || typeof body.total !== "number") throw new Error("公告信息暂时无法显示，请稍后重试");
  return body;
}

export function NoticeFeed({ limit = 10, compact = false }: { limit?: number; compact?: boolean }) {
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState(blank);
  const [filters, setFilters] = useState(blank);
  const [data, setData] = useState<NoticePage | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const filtered = !compact && Boolean(filters.keyword || filters.category || filters.status !== "all");
  const requestPage = filtered ? 1 : page;

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setMessage("");
      try {
        if (!filtered) {
          const result = await getPage(requestPage, limit, controller.signal);
          if (!controller.signal.aborted) setData(result);
        } else {
          // The public API supports pagination only. Search the complete public
          // result set instead of incorrectly filtering just the visible page.
          const first = await getPage(1, 30, controller.signal);
          const items = [...first.items];
          const pages = Math.ceil(first.total / 30);
          for (let n = 2; n <= pages; n++) {
            const next = await getPage(n, 30, controller.signal);
            items.push(...next.items);
          }
          const keyword = filters.keyword.trim().toLowerCase();
          const matches = [...new Map(items.map(item => [item.round_id, item])).values()].filter(item =>
            (!keyword || [item.notice_title, item.tender_name, item.tender_code, item.lot_name].some(v => v?.toLowerCase().includes(keyword))) &&
            (!filters.category || procurementCategoryText(item.procurement_category) === filters.category) &&
            (filters.status === "all" || registrationStatus(item) === filters.status));
          if (!controller.signal.aborted) setData({ total: matches.length, items: matches });
        }
      } catch (error) {
        if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : "公告加载失败");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [requestPage, limit, filtered, filters]);

  function search() { setPage(1); setFilters({ ...draft, keyword: draft.keyword.trim() }); }
  function reset() { setPage(1); setDraft(blank); setFilters(blank); }

  return <>
    {!compact && <>
      <div className="public-filterbar">
        <Input className="public-search" size="large" prefix={<IconSearch />} value={draft.keyword} placeholder="请输入招标名称或项目编号" aria-label="搜索关键词" onChange={keyword => setDraft(d => ({ ...d, keyword }))} onEnterPress={search}/>
        <Select className="public-category" size="large" value={draft.category} aria-label="采购类别" onChange={v => setDraft(d => ({ ...d, category: String(v ?? "") }))} optionList={[{ label: "全部采购类别", value: "" }, ...categories.map(v => ({ label: v, value: v }))]} />
        <Button theme="solid" size="large" onClick={search}>查询</Button><Button theme="borderless" type="tertiary" size="large" onClick={reset}>重置</Button>
      </div>
      <div className="public-tabs" aria-label="报名截止状态">{[["all", "全部公告"], ["open", "报名未截止"], ["closed", "报名已截止"]].map(([value, label]) =>
        <Button key={value} theme="borderless" aria-pressed={filters.status === value} onClick={() => { setPage(1); setFilters(f => ({ ...f, status: value })); setDraft(d => ({ ...d, status: value })); }}>{label}</Button>)}</div>
    </>}
    {loading ? <LoadingState message="正在加载招标公告…" variant={compact ? "section" : "page"} /> : message ?
      <div className="empty-panel"><strong>公告暂时不可用</strong><p>{message}</p><Button onClick={() => setFilters(f => ({ ...f }))}>重新加载</Button></div> :
      !data?.items.length ? <div className="empty-panel"><div className="empty-emblem"><IconFile size="extra-large" /></div><strong>{filtered ? "没有符合条件的公告" : "暂无招标公告"}</strong><p>{filtered ? "请调整查询条件后重试。" : "目前没有可供查询的公开招标公告。"}</p>{compact && <Link href="/notices">查看公告中心 <IconArrowRight size="small" /></Link>}</div> :
      <div className={`public-news-list${compact ? " compact" : ""}`}>
        {(filtered ? data.items.slice((page - 1) * limit, page * limit) : data.items).map(item => {
          const published = formatPortalDateOnly(item.published_at, "");
          const state = registrationStatus(item);
          const status = <span className={`public-status ${state}`}>{state === "open" ? "报名未截止" : state === "closed" ? "报名已截止" : "截止时间待公布"}</span>;
          return <Link href={`/notices/${item.round_id}`} className="public-news-row" key={item.round_id}>
            {compact && <span className="public-date-chip"><b>{published ? published.slice(-2) : "—"}</b>{published ? published.slice(0, 7).replace("-", ".") : "未公布"}</span>}
            <div className="public-news-body"><span className="public-news-title">{item.notice_title || item.tender_name}</span><span className="public-news-meta">
              {!compact && <span>{item.tender_code}</span>}<span>{procurementCategoryText(item.procurement_category)}</span>{!compact && <span>标段：{item.lot_name}</span>}{!compact && <span>{publicBidRequirement(item)}</span>}
              {compact ? <span>报名截止 {formatPortalDate(item.registration_deadline_at)}</span> : status}
            </span></div>
            {compact ? status : <><span className="public-news-date"><small>报名截止</small>{formatPortalDate(item.registration_deadline_at)}</span><span className="public-news-date"><small>发布时间</small>{published || "未公布"}</span></>}
            <span className="public-row-arrow" aria-hidden="true">›</span>
          </Link>;
        })}
        {!compact && data.total > limit && <div className="public-pagination"><Pagination total={data.total} pageSize={limit} currentPage={page} onPageChange={setPage} showTotal /></div>}
      </div>}
  </>;
}
