import Link from "next/link";

export function PortalListBanner({ kind }: { kind: "notices" | "awards" }) {
  const award = kind === "awards";
  const title = award ? "中标公示" : "招标公告";
  return <section className="public-list-banner">
    <div className="public-wrap public-banner-inner">
      <div className="public-banner-copy">
        <div className="public-crumb"><Link href="/">首页</Link><span>/</span><span>{title}</span></div>
        <div className="public-kicker">{award ? "AWARD ANNOUNCEMENTS" : "TENDER NOTICES"}</div>
        <h1>{title}</h1>
        <p>{award ? "查询已发布的中标候选人公示与中标结果公告。" : "查询采购招标信息，具体报名及投标要求以公告正文为准。"}</p>
      </div>
      <div className="public-banner-art" aria-hidden="true" />
    </div>
  </section>;
}
