"use client";

import { LoadingState } from "@/components/loading-state";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button, Form, TextArea } from "@douyinfe/semi-ui";
import { confirmAction } from "@/lib/confirm-action";
import type { PartnerAwardNotice, PartnerAwardPDF, PartnerAwardReceipt, PartnerAwardDelivery, PartnerAwardObjection, PartnerAwardFinalAcceptance, PartnerAwardRevision } from "@/lib/iam-client";
import { readPartnerResponse, useWorkbenchProfile } from "@/components/workspace-layout";
import { formatPortalAmount, formatPortalDate } from "@/lib/partner-display";

export function AwardNoticeContent({ id, embedded = false }: { id: string; embedded?: boolean }) {
  const validID = /^[1-9][0-9]*$/.test(id);
  const {profile,approved,loading:profileLoading}=useWorkbenchProfile();
  const canWrite=approved&&!profileLoading&&["ADMIN","BID_MANAGER"].includes(profile?.role||"");
  const [notice, setNotice] = useState<PartnerAwardNotice>();
  const [error, setError] = useState("");
  const [pdf, setPdf] = useState<PartnerAwardPDF>();
  const [receipt, setReceipt] = useState<PartnerAwardReceipt>();
  const [delivery, setDelivery] = useState<PartnerAwardDelivery>();
  const [objection, setObjection] = useState<PartnerAwardObjection>();
  const [finalAcceptance, setFinalAcceptance] = useState<PartnerAwardFinalAcceptance>();
  const [revisions, setRevisions] = useState<PartnerAwardRevision[]>([]);
  const [remark, setRemark] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [loading, setLoading] = useState(true);
  const [actionStateReady, setActionStateReady] = useState(false);
  useEffect(() => {
    if (!validID) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch("/api/partner/awards/notices", { signal: controller.signal, cache: "no-store" });
        const result = await readPartnerResponse<{ items: PartnerAwardNotice[] }>(response);
        const found = result.items?.find(v => String(v.notice_id) === id);
        if (!found) throw new Error("通知书不存在或不属于当前企业");
        if (!controller.signal.aborted) setNotice(found);
        async function readState<T>(path: string, optional = false): Promise<T | undefined> {
          const response = await fetch(`/api/partner/awards/notices/${id}/${path}`, { signal: controller.signal, cache: "no-store" });
          if (optional && response.status === 404) return undefined;
          return readPartnerResponse<T>(response);
        }
        const [deliveryState, documentState, receiptState, revisionState] = await Promise.all([
          readState<PartnerAwardDelivery>("delivery", true),
          readState<PartnerAwardPDF>("document", true),
          readState<PartnerAwardReceipt>("receipt", true),
          readState<{ items: PartnerAwardRevision[] }>("revisions"),
        ]);
        const objectionState = receiptState?.result === "DISPUTED"
          ? await readState<PartnerAwardObjection>("objection") : undefined;
        const acceptanceState = objectionState?.status === "RESOLVED" && objectionState.resolution === "REJECTED" && objectionState.supplier_acknowledged
          ? await readState<PartnerAwardFinalAcceptance>("final-acceptance", true) : undefined;
        if (controller.signal.aborted) return;
        if (!revisionState || !Array.isArray(revisionState.items)) throw new Error("通知书版本信息不完整，请刷新后重试");
        setDelivery(deliveryState);
        setPdf(documentState);
        setReceipt(receiptState);
        setObjection(objectionState);
        setRevisions(revisionState.items);
        setFinalAcceptance(acceptanceState);
        setActionStateReady(true);
      } catch (e) { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "通知书读取失败"); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    })();
    return () => controller.abort();
  }, [id, validID]);
  function downloadPDFData(content: string, fileName: string) {
    const binary = atob(content);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    const link = document.createElement("a");
    link.href = url; link.download = fileName;
    document.body.appendChild(link); link.click(); link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function downloadSignedPDF() {
    if (!pdf || !notice) return;
    downloadPDFData(pdf.pdf_base64, `${notice.notice_no}.pdf`);
  }
  async function sendRevisionReceipt(revision: PartnerAwardRevision, result: "RECEIVED" | "DISPUTED") {
    if (!canWrite || !actionStateReady || loading || busy || revision.receipt_result || !revision.active_for_receipt) return;
    if (result === "DISPUTED" && !remark.trim()) { setActionError("请填写异议原因"); return; }
    setBusy(true);
    if (!await confirmAction(result === "RECEIVED" ? `确认签收第 ${revision.version_no} 版中标通知书？签收后不可撤销。` : `确认对第 ${revision.version_no} 版提出异议？`)) { setBusy(false); return; }
    setActionError("");
    try {
      const response = await fetch(`/api/partner/awards/notices/${id}/revisions/${revision.revision_id}/receipt`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ result, remark }),
      });
      const item = await readPartnerResponse<PartnerAwardRevision>(response);
      setRevisions(current => current.map(v => v.revision_id === item.revision_id ? item : v));
    } catch (e) { setActionError(e instanceof Error ? e.message : "修订版回执提交失败"); }
    finally { setBusy(false); }
  }
  async function revisionDecisionAction(revision: PartnerAwardRevision, action: 'acknowledge' | 'final-accept') {
    if (!canWrite || !actionStateReady || loading || busy || !revision.active_for_receipt || !revision.resolution || (action === 'acknowledge' ? revision.supplier_acknowledged : revision.resolution !== 'REJECTED' || !revision.supplier_acknowledged || revision.final_accepted)) return;
    const question = action === 'acknowledge'
      ? '确认已经知悉本次修订版的异议处理决定？这不表示接受通知书。'
      : '确认自愿接受本次修订版原文件？提交后不可撤销，并可能允许签订合同。';
    setBusy(true);
    if (!await confirmAction(question)) { setBusy(false); return; }
    setActionError('');
    try {
      const response = await fetch(`/api/partner/awards/notices/${id}/revisions/${revision.revision_id}/${action}`, {method:'POST'});
      const value = await readPartnerResponse<PartnerAwardRevision>(response);
      setRevisions(current => current.map(v=>v.revision_id===value.revision_id?value:v));
    } catch (e) {setActionError(e instanceof Error?e.message:'操作失败');}
    finally {setBusy(false);}
  }
  async function sendReceipt(result: "RECEIVED" | "DISPUTED") {
    if (!canWrite || !actionStateReady || loading || !pdf || receipt || busy || revisions.length) return;
    if (result === "DISPUTED" && !remark.trim()) { setActionError("请填写异议原因"); return; }
    setBusy(true);
    if (!await confirmAction(result === "RECEIVED" ? "确认已收到本企业的中标通知书 PDF？提交后不可更改。" : "确认提出异议？回执将保留且不可覆盖。")) { setBusy(false); return; }
    setActionError("");
    try {
      const response = await fetch(`/api/partner/awards/notices/${id}/receipt`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ result, remark }),
      });
      const value = await readPartnerResponse<PartnerAwardReceipt>(response);
      setReceipt(value);
      if (result === "DISPUTED") {
        const response = await fetch(`/api/partner/awards/notices/${id}/objection`, { cache: "no-store" });
        if (response.ok) setObjection(await readPartnerResponse<PartnerAwardObjection>(response));
      }
    } catch (e) { setActionError(e instanceof Error ? e.message : "回执提交失败"); }
    finally { setBusy(false); }
  }
  async function acknowledgeObjection() {
    if (!canWrite || !actionStateReady || loading || !objection || objection.status !== "RESOLVED" || objection.supplier_acknowledged || busy) return;
    setBusy(true);
    if (!await confirmAction("确认已经知悉异议处理决定？这不表示同意结果，也不替代中标通知书签收。")) { setBusy(false); return; }
    setActionError("");
    try {
      const response = await fetch(`/api/partner/awards/notices/${id}/objection/acknowledge`, { method: "POST" });
      setObjection(await readPartnerResponse<PartnerAwardObjection>(response));
    } catch (e) { setActionError(e instanceof Error ? e.message : "结果确认失败"); }
    finally { setBusy(false); }
  }
  async function acceptOriginalAfterRejection() {
    if (!canWrite || !actionStateReady || loading || revisions.length || !objection || objection.status !== "RESOLVED" || objection.resolution !== "REJECTED" || !objection.supplier_acknowledged || finalAcceptance || busy) return;
    setBusy(true);
    if (!await confirmAction("确认自愿接受原中标通知书 PDF？此操作与知悉异议处理结果不同，提交后不可撤销，并可能允许进入合同关联。")) { setBusy(false); return; }
    setActionError("");
    try {
      const response = await fetch(`/api/partner/awards/notices/${id}/final-acceptance`, { method: "POST" });
      setFinalAcceptance(await readPartnerResponse<PartnerAwardFinalAcceptance>(response));
    } catch (e) {setActionError(e instanceof Error ? e.message : "最终接受失败");}
    finally {setBusy(false);}
  }
  const Container = embedded ? "section" : "main";
  return <Container className="workspace-award-document" style={{ maxWidth: embedded ? undefined : 900, margin: embedded ? 0 : "24px auto", padding: embedded ? 0 : "0 24px", color: "#1c2431" }}>
    <nav className="print-actions" style={{ display: "flex", justifyContent: "space-between", marginBottom: 40 }}>
      {!embedded && <Link href="/workbench/awards">返回中标通知书</Link>}
      {pdf && <Button htmlType="button" onClick={downloadSignedPDF}>下载通知书 PDF</Button>}
      {notice && <Button htmlType="button" onClick={() => window.print()}>打印当前页面</Button>}
    </nav>
    {!validID && <p role="alert">通知书编号无效，请返回通知书列表重新选择。</p>}
    {validID && loading && <LoadingState message="正在加载中标通知书…" />}
    {validID && error && <p role="alert">{error}</p>}
    {validID && notice && <article>
      {!profileLoading&&!canWrite&&<p className="print-actions" role="status">当前成员仅可查阅通知书及历史回执，无权办理签收或异议确认。</p>}
      <h1 style={{ textAlign: "center", fontSize: 28, marginBottom: 48 }}>{notice.title}</h1>
      <p>通知书编号：{notice.notice_no}</p>
      <p>中标金额：{formatPortalAmount(notice.award_amount_cent)}</p>
      <div style={{ whiteSpace: "pre-wrap", margin: "38px 0", lineHeight: 2 }}>{notice.content}</div>
      <p style={{ textAlign: "right", marginTop: 60 }}>签发时间：{formatPortalDate(notice.issued_at)}</p>
      <p style={{ color: "#777", fontSize: 13 }}>此页面仅用于查阅通知书及办理业务；正式文件请以采购方签发的 PDF 原件为准。</p>
      {delivery && <p className="print-actions" style={{ marginTop: 18 }}>发送时间：{formatPortalDate(delivery.sent_at)} · 阅读状态：{delivery.status === "VIEWED" ? "已查看" : "待查看"}</p>}
      {objection && <section className="print-actions" style={{ marginTop: 26, borderTop: "1px solid #ddd", paddingTop: 16 }}>
        <h2>异议处理进度</h2>
        <p>合作商异议：{objection.supplier_reason}</p>
        <p>处理状态：{objection.status === "PENDING" ? "待采购方处理" : "已处理"}</p>
        {objection.status === "RESOLVED" && <>
          <p>处理结论：{objection.resolution === "ACCEPTED" ? "接受异议" : "驳回异议"}</p>
          <p>处理说明：{objection.resolution_reason}</p>
          {objection.supplier_acknowledged ? <p>已确认知悉处理决定</p> : <Button htmlType="button" disabled={busy||!canWrite} onClick={() => void acknowledgeObjection()}>确认知悉处理决定</Button>}
          {objection.resolution === "REJECTED" && objection.supplier_acknowledged && (finalAcceptance
            ? <p>已确认接受原通知书：{formatPortalDate(finalAcceptance.accepted_at)}</p>
            : revisions.length === 0 && <Button htmlType="button" disabled={busy||!canWrite} onClick={() => void acceptOriginalAfterRejection()}>单独确认接受原通知书</Button>)}
          {objection.resolution === "ACCEPTED" && <p>采购方接受异议；如需更正通知书，须重新生成、发布并签收新通知书，不能直接按原通知书进入合同流程。</p>}
        </>}
      </section>}
      {revisions.length > 0 && <section className="print-actions" style={{ marginTop: 30, borderTop: "1px solid #ddd", paddingTop: 20 }}>
        <h2>修订与补发通知书</h2>
        <p>请以最新已发布修订版为准；原始通知书及其回执只作为历史凭证保留。</p>
        {revisions.map((revision) => <article key={revision.revision_id} style={{ marginTop: 16, padding: 18, border: "1px solid #ddd" }}>
          <strong>第 {revision.version_no} 版 · {revision.title}</strong>
          <p>修订通知书编号：{revision.notice_no} · 中标金额：{formatPortalAmount(revision.amount_cent)}</p>
          <p>补发时间：{formatPortalDate(revision.sent_at)}</p>
          <p style={{ whiteSpace: "pre-wrap" }}>{revision.content}</p>
          <Button htmlType="button" onClick={() => downloadPDFData(revision.pdf_base64, `${revision.notice_no}.pdf`)}>下载该版 PDF</Button>
          {revision.receipt_result && <p>本版本回执：{revision.receipt_result === 'RECEIVED' ? '已签收' : '已提出异议'} · {revision.receipt_remark || '无备注'}</p>}
          {revision.receipt_result === 'DISPUTED' && <div>
            <p>异议处理：{revision.resolution === 'ACCEPTED' ? '采购方接受异议，需补发新版本' : revision.resolution === 'REJECTED' ? '采购方驳回异议' : '等待采购方处理'}</p>
            {revision.resolution_reason && <p>处理理由：{revision.resolution_reason}</p>}
            {revision.active_for_receipt && revision.resolution && !revision.supplier_acknowledged &&
              <Button disabled={busy||!canWrite} onClick={()=>void revisionDecisionAction(revision,'acknowledge')}>确认知悉处理结果</Button>}
            {revision.active_for_receipt && revision.resolution === 'REJECTED' && revision.supplier_acknowledged &&
              (revision.final_accepted ? <p>已另行确认接受此修订版本</p> : <Button disabled={busy||!canWrite} onClick={()=>void revisionDecisionAction(revision,'final-accept')}>自愿接受原修订版</Button>)}
          </div>}
          {!revision.receipt_result &&
            revision.active_for_receipt && <div>
              <TextArea aria-label="修订版签收备注或异议原因" placeholder="签收备注 / 异议原因" value={remark} maxLength={2000} rows={3} onChange={setRemark} style={{display:'block',width:'100%',marginTop:8}}/>
              <Button disabled={busy||!canWrite} htmlType="button" onClick={() => void sendRevisionReceipt(revision,'RECEIVED')}>签收最新修订版</Button>
              <Button disabled={busy||!canWrite} htmlType="button" style={{marginLeft:12}} onClick={() => void sendRevisionReceipt(revision,'DISPUTED')}>对最新修订版提出异议</Button>
            </div>}
        </article>)}
        {actionError && <p role="alert" style={{color:'#b42318'}}>{actionError}</p>}
      </section>}
      {pdf && actionStateReady && !loading && revisions.length === 0 ? <section className="print-actions" style={{ marginTop: 36, borderTop: "1px solid #ddd", paddingTop: 20 }}>
        <h2>中标通知书签收回执</h2>
        {receipt ? <p>企业回执：{receipt.result === "RECEIVED" ? "已签收" : "已提出异议"} · {formatPortalDate(receipt.received_at)} · {receipt.remark || "无备注"}</p> : <>
          <div style={{ marginBottom: 14 }}><Form.Label text="签收备注 / 异议原因" name="award-receipt-remark" />
            <TextArea id="award-receipt-remark" value={remark} maxLength={2000} rows={3} onChange={setRemark} style={{ display: "block", width: "100%", marginTop: 6 }} />
          </div>
          <Button htmlType="button" disabled={busy||!canWrite} onClick={() => void sendReceipt("RECEIVED")}>确认收到中标通知书</Button>
          <Button htmlType="button" disabled={busy||!canWrite} onClick={() => void sendReceipt("DISPUTED")} style={{ marginLeft: 12 }}>提出异议</Button>
          {actionError && <p role="alert" style={{ color: "#b42318" }}>{actionError}</p>}
        </>}
      </section> : (!loading && actionStateReady && !pdf && revisions.length===0 && <p className="print-actions" role="status">当前暂无可下载的通知书 PDF 文件，暂不能办理文件签收。</p>)}
    </article>}
    <style jsx>{`@media print { .print-actions { display: none !important; } main { margin: 0 auto !important; padding: 0 !important; } }`}</style>
  </Container>;
}
