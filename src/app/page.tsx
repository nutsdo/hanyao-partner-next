import { PortalFooter } from "@/components/portal-footer";
import Link from "next/link";
import { NoticeFeed } from "@/components/notice-feed";
import { IconArrowRight, IconUserStroked, IconGridView, IconLock } from "@douyinfe/semi-icons";

export default function Home() {
  return <div className="site-shell public-portal">
    <main>
      <section className="public-home-hero">
        <div className="public-wrap public-home-inner">
          <div className="public-home-copy">
            <div className="public-kicker">汉尧碳科 · 招标采购</div>
            <h1>阳光采购<br/><em>携手共赢</em></h1>
            <p>集中发布招标公告，为合作商提供规范、便捷的采购业务服务。</p>
            <div className="public-actions"><Link className="public-button primary" href="/notices">查看招标公告 <IconArrowRight size="small" /></Link><Link className="public-button" href="/workbench">进入合作商工作台 ↗</Link></div>
          </div>
        </div>
        <div className="public-home-art" aria-hidden="true"><span>HANYAO CARBON TECHNOLOGY</span></div>
      </section>
      <section className="public-wrap public-home-section">
        <div className="public-section-head"><div><h2>招标公告</h2><p>最新采购招标信息</p></div><Link href="/notices">查看全部 <IconArrowRight size="small" /></Link></div>
        <NoticeFeed compact limit={3} />
      </section>
      <section className="public-service-band"><div className="public-wrap public-service-grid">
        <div><h2>合作商服务</h2><p>快速办理合作商相关业务</p></div>
        <Link href="/register"><IconUserStroked size="extra-large"/><div><b>账号注册</b><small>首次合作，请先注册</small></div><span>›</span></Link>
        <Link href="/workbench"><IconGridView size="extra-large"/><div><b>合作商工作台</b><small>入驻、报名与投标</small></div><span>›</span></Link>
        <Link href="/forgot-password"><IconLock size="extra-large"/><div><b>账号找回</b><small>通过邮箱重置密码</small></div><span>›</span></Link>
      </div></section>
    </main>
    <PortalFooter />
  </div>;
}
