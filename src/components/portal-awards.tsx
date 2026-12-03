"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button, Input, Pagination } from "@douyinfe/semi-ui";
import { IconSearch } from "@douyinfe/semi-icons";
import type { PublicAwardAnnouncement } from "@/lib/iam-client";
import { readPartnerResponse } from "@/lib/partner-response.mjs";
import { formatPortalDate, formatPortalDateOnly } from "@/lib/partner-display";
import { LoadingState } from "@/components/loading-state";

const typeText = (item: PublicAwardAnnouncement) => item.publicity_type === "CANDIDATE" ? "中标候选人公示" : "中标结果公告";

export function PortalAwards({ id }: { id?: string }) {
  const [items, setItems] = useState<PublicAwardAnnouncement[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const [draft, setDraft] = useState("");
  const [keyword, setKeyword] = useState("");
  const [tab, setTab] = useState("all");
  const [page, setPage] = useState(1);
  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      setLoading(true); setError("");
      try {
        const response = await fetch("/api/partner/awards/publicities", { cache: "no-store", signal: controller.signal });
        const data = await readPartnerResponse<{ items: PublicAwardAnnouncement[] }>(response);
        if (!controller.signal.aborted) setItems(data.items || []);
      } catch (e) {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "公告暂不可用");
      } finally { if (!controller.signal.aborted) setLoading(false); }
    })();
    return () => controller.abort();
  }, [retry]);

  const search = () => { setPage(1); setKeyword(draft.trim()); };
  const filtered = items.filter(item => (tab === "all" || item.publicity_type === tab) && (!keyword || item.title.toLowerCase().includes(keyword.toLowerCase())));
  const detail = items.find(item => String(item.publicity_id) === id);
  return <>
    {id ? <div className="public-crumb"><Link href="/">首页</Link><span>/</span><Link href="/awards">中标公示</Link><span>/</span><span>详情</span></div> : <>
      <div className="public-filterbar"><Input className="public-search" prefix={<IconSearch/>} size="large" placeholder="请输入项目名称" aria-label="搜索关键词" value={draft} onChange={setDraft} onEnterPress={search}/><Button theme="solid" size="large" onClick={search}>查询</Button><Button type="tertiary" theme="borderless" size="large" onClick={() => { setDraft(""); setKeyword(""); setTab("all"); setPage(1); }}>重置</Button></div>
      <div className="public-tabs" aria-label="公告类别">{[["all","全部公告"],["CANDIDATE","候选人公示"],["RESULT","中标结果"]].map(([value,label]) => <Button theme="borderless" key={value} aria-pressed={tab===value} onClick={() => { setTab(value); setPage(1); }}>{label}</Button>)}</div>
    </>}
    {loading ? <LoadingState message="正在加载中标公示…" variant="page" /> : error ? <div className="empty-panel" role="alert"><strong>公告暂时不可用</strong><p>{error}</p><Button onClick={() => setRetry(n => n+1)}>重新加载</Button></div> :
      id ? detail ? <article>
        <div className="public-detail-head"><span className={`public-award-type ${detail.publicity_type === "RESULT" ? "result" : ""}`}>{typeText(detail)}</span><h1>{detail.title}</h1><p>发布时间：{formatPortalDate(detail.published_at)}</p></div>
        <div className="public-detail-grid"><div className="public-detail-article"><h2>公告正文</h2><p className="public-award-content">{detail.content || "当前公告暂无正文。"}</p></div><aside className="public-detail-side"><h3>公告信息</h3><div><small>公告类型</small><strong>{typeText(detail)}</strong></div><div><small>发布时间</small><strong>{formatPortalDate(detail.published_at)}</strong></div>{detail.publicity_type === "CANDIDATE" && <div><small>公示截止</small><strong>{formatPortalDate(detail.end_at)}</strong></div>}{detail.publicity_type === "CANDIDATE" && <p>如有异议，请在公示期内按公告要求办理。</p>}<Link className="public-button" href="/awards">返回中标公示</Link></aside></div>
      </article> : <div className="empty-panel"><strong>公告暂不可查看</strong><p>公告不存在或尚未公开发布。</p><Link href="/awards">返回中标公示</Link></div> :
      !filtered.length ? <div className="empty-panel"><strong>{keyword || tab !== "all" ? "没有符合条件的公告" : "暂无中标公示或结果公告"}</strong><p>{keyword || tab !== "all" ? "请调整查询条件后重试。" : "目前没有可供查询的已发布信息。"}</p></div> :
      <div className="public-news-list">{filtered.slice((page-1)*10,page*10).map(item => <Link href={`/awards/${item.publicity_id}`} className="public-news-row" key={item.publicity_id}><div className="public-news-body"><span className="public-news-title">{item.title}</span><span className="public-news-meta"><span className={`public-award-type ${item.publicity_type === "RESULT" ? "result" : ""}`}>{typeText(item)}</span></span></div><span className="public-news-date"><small>公示截止</small>{item.publicity_type === "CANDIDATE" ? formatPortalDate(item.end_at) : "—"}</span><span className="public-news-date"><small>发布时间</small>{formatPortalDateOnly(item.published_at, "未公布")}</span><span className="public-row-arrow" aria-hidden="true">›</span></Link>)}{filtered.length>10 && <div className="public-pagination"><Pagination total={filtered.length} pageSize={10} currentPage={page} onPageChange={setPage} showTotal/></div>}</div>}
  </>;
}
