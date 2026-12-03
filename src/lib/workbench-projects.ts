"use client";

import { useEffect, useState } from "react";
import type { PartnerAwardNotice, PartnerAwardReceipt, PartnerAwardRevision, PartnerAwardObjection, PartnerAwardFinalAcceptance, PortalBidHistory, PortalBidSubmission, PublicNotice } from "@/lib/iam-client";
import { readPartnerResponse } from "@/lib/partner-response.mjs";
import { sortBidHistory } from "@/lib/partner-display";
import { awardReceiptState, type AwardReceiptState } from "@/lib/workbench-stage";

export type ProjectRegistration = { registration_id: number; round_id: number; status: string; submitted_at?: string; round_status?:string; round_summary?: PublicNotice; retender_round?: PublicNotice; round_closed_at?:string };
export type WorkbenchProject = {
  roundID: number;
  notice?: PublicNotice;
  registration?: ProjectRegistration;
  bid?: PortalBidSubmission;
  bidHistory?: PortalBidHistory;
  award?: PartnerAwardNotice;
  needsReceipt?: boolean;
  awardReceiptState?: AwardReceiptState;
  bidError?: string;
};

async function getJSON<T>(path: string, signal?: AbortSignal): Promise<T> {
  return readPartnerResponse<T>(await fetch(`/api/partner/${path}`, { cache: "no-store", signal }));
}

export async function loadProjectPortfolio(signal?: AbortSignal) {
  const sources = await Promise.allSettled([
    getJSON<{ items: ProjectRegistration[] }>("tender-registrations", signal),
    getJSON<{ items: PartnerAwardNotice[] }>("awards/notices", signal),
    getJSON<{ items: PublicNotice[] }>("notices?page=1&limit=30", signal),
  ]);
  if (signal?.aborted) throw new Error("请求已取消");
  const warnings: string[] = [];
  const [registrations, awards, notices] = sources;
  if (registrations.status === "rejected") warnings.push("报名记录暂未取得，请稍后刷新。");
  if (awards.status === "rejected") warnings.push("中标通知暂未取得，请稍后刷新。");
  const records = registrations.status === "fulfilled" ? registrations.value.items ?? [] : [];
  const awardRecords = awards.status === "fulfilled" ? awards.value.items ?? [] : [];
  const publicNotices = notices.status === "fulfilled" ? notices.value.items ?? [] : [];
  const roundIDs = [...new Set([...records.map(item => item.round_id), ...awardRecords.map(item => item.round_id)])];
  const projects = await Promise.all(roundIDs.map(async roundID => {
    const project: WorkbenchProject = {
      roundID,
      registration: records.find(item => item.round_id === roundID),
      award: awardRecords.filter(item => item.round_id === roundID).sort((a, b) => b.notice_id - a.notice_id)[0],
      notice: publicNotices.find(item => item.round_id === roundID),
    };
    await Promise.all([
      (async () => {
        if (project.notice) return;
        try { project.notice = await getJSON<PublicNotice>(`notices/${roundID}`, signal); }
        catch {
          if(project.registration?.round_summary?.round_id===roundID) project.notice=project.registration.round_summary;
          else warnings.push("部分历史项目的公开公告及轮次摘要暂未取得。");
        }
      })(),
      (async () => {
        if (project.registration?.status !== "APPROVED") return;
        try {
          const result = await getJSON<PortalBidHistory>(`tender-rounds/${roundID}/bid-submissions`, signal);
          project.bidHistory=result;
          project.bid = sortBidHistory(result.items ?? [])[0];
        } catch { project.bidError = "投标进度暂未取得"; }
      })(),
      (async () => {
        if (!project.award) return;
        try {
          const id = project.award.notice_id;
          const revisions = await getJSON<{ items: PartnerAwardRevision[] }>(`awards/notices/${id}/revisions`, signal);
          if(!Array.isArray(revisions.items))throw new Error("通知书版本数据无效");
          if(revisions.items.length)project.awardReceiptState=awardReceiptState(revisions.items);
          else {
            const response = await fetch(`/api/partner/awards/notices/${id}/receipt`, { cache: "no-store", signal });
            if (response.status === 404) project.awardReceiptState="WAIT";
            else {
              const receipt = await readPartnerResponse<PartnerAwardReceipt>(response);
              if(!receipt?.result)throw new Error("通知书回执数据无效");
              let objection:PartnerAwardObjection|undefined;
              let acceptance:PartnerAwardFinalAcceptance|undefined;
              if(receipt.result==="DISPUTED"){
                objection=await getJSON<PartnerAwardObjection>(`awards/notices/${id}/objection`,signal);
                if(objection.status==="RESOLVED"&&objection.resolution==="REJECTED"&&objection.supplier_acknowledged){
                  const final=await fetch(`/api/partner/awards/notices/${id}/final-acceptance`,{cache:"no-store",signal});
                  if(final.status!==404)acceptance=await readPartnerResponse<PartnerAwardFinalAcceptance>(final);
                }
              }
              project.awardReceiptState=awardReceiptState([],receipt,objection,acceptance);
            }
          }
          project.needsReceipt=project.awardReceiptState==="WAIT";
        } catch { warnings.push("部分通知书签收状态暂未取得。"); }
      })(),
    ]);
    return project;
  }));
  if (signal?.aborted) throw new Error("请求已取消");
  return { projects, warnings: [...new Set(warnings)] };
}

export function useProjectPortfolio(enabled = true) {
  const [data, setData] = useState<{ projects: WorkbenchProject[]; warnings: string[] }>({ projects: [], warnings: [] });
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void (async () => {
      setLoading(true);
      try {
        const result = await loadProjectPortfolio(controller.signal);
        if (!controller.signal.aborted) setData(result);
      } catch (error) {
        if (!controller.signal.aborted) setData({ projects: [], warnings: [error instanceof Error ? error.message : "项目加载失败"] });
      } finally { if (!controller.signal.aborted) setLoading(false); }
    })();
    return () => controller.abort();
  }, [enabled, revision]);
  return { ...data, loading: enabled && loading, refresh: () => setRevision(value => value + 1) };
}

export { projectProgress, projectAction, workbenchRegistrationState, workbenchBidState, projectCanEditBid } from "@/lib/workbench-stage";
