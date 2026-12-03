"use client";

import { publicBidRequirement, bidTypeName } from "@/lib/classified-bid";
import NoticeBody from "@/components/notice-body";
import { LoadingState } from "@/components/loading-state";

import { PortalFooter } from "@/components/portal-footer";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import type { PublicNotice, PublicNoticeChange } from "@/lib/iam-client";
import { readPartnerResponse } from "@/lib/partner-response.mjs";
import { formatPortalDate, noticeTypeText, procurementCategoryText } from "@/lib/partner-display";

function NoticeDetails({ id }: { id: string }) {
  const [data, setData] = useState<PublicNotice | null>(null);
  const [changes, setChanges] = useState<PublicNoticeChange[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [changesError, setChangesError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(`/api/partner/notices/${encodeURIComponent(id)}`, { signal: controller.signal, cache: "no-store" });
        const notice = await readPartnerResponse<PublicNotice>(response);
        if (!controller.signal.aborted) setData(notice);
        // A temporary failure to fetch amendments should not hide a valid
        // published notice or prevent users from finding its registration ID.
        try {
          const changesResponse = await fetch(`/api/partner/notices/${encodeURIComponent(id)}/changes`, { signal: controller.signal, cache: "no-store" });
          const result = await readPartnerResponse<{ items: PublicNoticeChange[] }>(changesResponse);
          if (!controller.signal.aborted) setChanges(result.items || []);
        } catch (error) {
          if (!controller.signal.aborted) setChangesError(error instanceof Error ? error.message : "公告变更记录暂不可用");
        }
      } catch (error) {
        if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : "加载失败");
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load();
    return () => controller.abort();
  }, [id]);

  return <div className="site-shell public-portal">
    <main className="public-wrap public-detail">
      <div className="public-crumb"><Link href="/">首页</Link><span>/</span><Link href="/notices">招标公告</Link><span>/</span><span>详情</span></div>
      {loading ? <LoadingState message="正在加载公告…" variant="page" /> : data ? <article>
        <div className="public-detail-head"><span className="public-award-type">招标公告</span><h1>{data.notice_title || data.tender_name}</h1><p>项目编号：{data.tender_code} · {data.lot_name} · {procurementCategoryText(data.procurement_category)}</p></div>
        <div className="public-detail-grid">
          <div className="public-detail-article">
            <section className="notice-note"><h2>公告正文</h2><NoticeBody value={data.notice_content || "当前公告暂无正文，请联系采购方核实具体要求。"} /></section>
            {!!data.bid_rule_version && <section className="notice-note"><h2>投标文件组成</h2><p>{publicBidRequirement(data)} · 规则 V{data.bid_rule_version}</p>
              {data.bid_sections?.map(s=><p key={s.bid_type}><strong>{bidTypeName(s.bid_type)} · {s.required?"必交":"选交"}</strong> {s.file_requirement||""}</p>)}
              <p>开标方式：{({UNIFIED:"统一开标",TWO_STAGE:"两阶段开标",THREE_STAGE:"三阶段开标"} as Record<string,string>)[data.opening_mode||""]||"以公告为准"}</p>
            </section>}
            {changes.length > 0 && <section className="notice-note"><h2>公告澄清、补遗、更正及延期</h2>{changes.map(change => <details className="public-change" key={change.notice_id}><summary>{noticeTypeText(change.notice_type)}（第 {change.version_no} 版） · {change.title}</summary><p>发布时间：{formatPortalDate(change.published_at)}</p><NoticeBody value={change.content}/></details>)}</section>}
            {changesError && <p className="partner-muted" role="status">公告已加载，但变更记录暂未取得：{changesError}</p>}
          </div>
          <aside className="public-detail-side"><h3>关键时间</h3><div><small>报名截止</small><strong>{formatPortalDate(data.registration_deadline_at)}</strong></div><div><small>投标截止</small><strong>{formatPortalDate(data.bid_deadline_at)}</strong></div><div><small>公告发布时间</small><strong>{formatPortalDate(data.published_at)}</strong></div>
            <Link className="public-button primary" href={`/workbench/registrations?round_id=${data.round_id}`}>办理招标报名</Link><p>报名申请须经采购方审核，是否具备投标资格以审核结果为准。</p></aside>
        </div>
      </article> : <div role="status" className="empty-panel"><strong>公告暂不可查看</strong><p>{message}</p></div>}
    </main><PortalFooter />
  </div>;
}

function NoticeDetailContent() {
  const params = useParams<{ id: string }>();
  // Keyed content naturally resets request state when navigating between notices.
  return <NoticeDetails id={params.id} key={params.id} />;
}

export default function NoticeDetailPage() {
  return <Suspense fallback={<div className="container content-page"><LoadingState message="正在加载公告…" variant="page" /></div>}><NoticeDetailContent /></Suspense>;
}
