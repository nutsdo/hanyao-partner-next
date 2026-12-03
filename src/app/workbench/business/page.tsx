"use client";

import { AdmissionFilePreview } from "@/components/admission-file-preview";

import { WorkbenchDetails } from "@/components/workbench-details";

import { useEffect,useState } from "react";
import { Banner,Button,Empty,Space,Table,Tag,Typography } from "@douyinfe/semi-ui";
import { LoadingState } from "@/components/loading-state";
import { WorkspaceLayout,useWorkbenchProfile,readPartnerResponse } from "@/components/workspace-layout";
import { cooperationTypeLabel } from "@/lib/partner-admission";
import { formatPortalDate } from "@/lib/partner-display";
import { PartnerCooperationApplications,type CooperationApplicationView } from "@/components/partner-cooperation-applications";
import { PartnerBusinessProofs } from "@/components/partner-business-proofs";
import type { CooperationApplication } from "@/lib/partner-business-records";
import { LinkButton } from "@/components/link-button";

type AdmissionRow={cooperation_type_code:string;enabled:boolean;created_at:string;updated_at:string};
type AdmissionResponse={portal_enabled:boolean;tender_enabled:boolean;items:AdmissionRow[]};

export default function BusinessPage() {
  const {profile,loading:profileLoading,error:profileError}=useWorkbenchProfile();
  const [data,setData]=useState<AdmissionResponse>();
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [refresh,setRefresh]=useState(0);
  const [selected,setSelected]=useState<string>();
  const [applicationView,setApplicationView]=useState<CooperationApplicationView>("list");
  const [approvedApplication,setApprovedApplication]=useState<CooperationApplication>();
  const [detailLoading,setDetailLoading]=useState(false);
  const [detailError,setDetailError]=useState("");
  useEffect(()=>{
    setApprovedApplication(undefined);setDetailError("");
    if(!selected){setDetailLoading(false);return;}
    const c=new AbortController();
    setDetailLoading(true);
    void fetch("/api/partner/company/cooperation-applications",{cache:"no-store",signal:c.signal})
      .then(r=>readPartnerResponse<{items:CooperationApplication[]}>(r))
      .then(r=>{if(!Array.isArray(r.items))throw new Error("申请记录格式无效");if(!c.signal.aborted)setApprovedApplication(r.items.find(x=>x.cooperation_type_code===selected&&x.status==="APPROVED"));})
      .catch(e=>{if(!c.signal.aborted)setDetailError(e instanceof Error?e.message:"获取独立审核记录失败");})
      .finally(()=>{if(!c.signal.aborted)setDetailLoading(false);});
    return()=>c.abort();
  },[selected,refresh]);
  const details=profile?.admission_details;
  const row=data?.items.find(x=>x.cooperation_type_code===selected);
  useEffect(()=>{
    const c=new AbortController();
    setLoading(true);setError("");
    void fetch("/api/partner/company/cooperation-types",{cache:"no-store",signal:c.signal})
      .then(r=>readPartnerResponse<AdmissionResponse>(r))
      .then(r=>{if(!Array.isArray(r.items))throw new Error("合作业务数据格式无效");if(!c.signal.aborted)setData(r);})
      .catch(e=>{if(!c.signal.aborted)setError(e instanceof Error?e.message:"读取合作业务失败");})
      .finally(()=>{if(!c.signal.aborted)setLoading(false);});
    return()=>c.abort();
  },[refresh]);
  const requested=(details?.cooperation_types||[]).filter(code=>!data?.items.some(x=>x.cooperation_type_code===code));
  return <WorkspaceLayout title={row?"合作业务 · 准入详情":applicationView==="apply"?"合作业务 · 新业务申请":applicationView==="detail"?"合作业务 · 申请详情":"合作业务"} subtitle={row?"查看合作类型的真实准入记录及企业入驻资料。":applicationView==="apply"?"选择一个可申请的合作类型并提交审核。":applicationView==="detail"?"查看申请内容、证明材料及审核记录。":"查看企业当前合作类型及准入状态。"} actions={row||applicationView==="list"?<Space>{row&&<Button onClick={()=>setSelected(undefined)}>返回列表</Button>}<Button loading={loading} onClick={()=>setRefresh(n=>n+1)}>刷新</Button></Space>:undefined}>
    {profileLoading||loading?<LoadingState message="读取合作业务…" variant="page"/>:profileError||error?<Banner type="danger" description={profileError||error}/>:data&&<>
      {row?<><section className="workspace-panel">
        <Typography.Title heading={5}>业务准入信息</Typography.Title>
        <WorkbenchDetails data={[
          {key:"合作类型",value:cooperationTypeLabel(row.cooperation_type_code)},
          {key:"准入状态",value:<Tag color={row.enabled?"green":"grey"}>{row.enabled?"已准入":"已停用"}</Tag>},
          {key:"关系建立时间",value:formatPortalDate(row.created_at)},
          {key:"最近更新时间",value:formatPortalDate(row.updated_at)},
          {key:"门户准入",value:data.portal_enabled?"已启用":"未启用"},
          {key:"投标准入",value:data.tender_enabled?"已启用":"未启用"},
        ]}/>
        <Typography.Paragraph type="secondary">关系建立时间和更新时间来自正式合作类型记录，不等同于独立业务申请的审核通过日期。</Typography.Paragraph>
      </section>
      <section className="workspace-panel">
        <Typography.Title heading={5}>最近一次独立业务准入审核记录</Typography.Title>
        {detailLoading?<LoadingState message="读取业务审核记录…"/>:detailError?<Banner type="warning" description={detailError}/>:approvedApplication?<><WorkbenchDetails data={[
          {key:"申请业务范围",value:approvedApplication.business_scope},
          {key:"业务说明",value:approvedApplication.description||"—"},
          {key:"审核通过时间",value:formatPortalDate(approvedApplication.reviewed_at)},
          {key:"审核意见",value:approvedApplication.review_remark||"—"},
        ]}/><Table rowKey="qualification_id" pagination={false} dataSource={approvedApplication.qualifications||[]} empty="未关联资质" columns={[
          {title:"资质名称",dataIndex:"qualification_name"},{title:"证书编号",dataIndex:"certificate_no"},{title:"申请时有效期截止",dataIndex:"valid_to"},
          {title:"附件",render:(_,q)=>q.document_id?<AdmissionFilePreview fileId={String(q.document_id)} streamUrl={`/api/partner/qualifications/${q.qualification_id}/documents/${q.document_id}/stream`+"?preview=1"} row download/>:"—"},
        ]}/><PartnerBusinessProofs documents={approvedApplication.documents||[]} base={"/api/partner/company/cooperation-applications/"+approvedApplication.application_id}/></>:<Typography.Paragraph type="secondary">未取得该类型的独立审核通过记录，正式关系可能由入驻审核或管理端维护建立。</Typography.Paragraph>}
      </section>
      <section className="workspace-panel">
        <Typography.Title heading={5}>企业入驻时申报的资料</Typography.Title>
        <Typography.Paragraph type="secondary">以下是企业级入驻资料，不代表本合作类型的独立核验结果。</Typography.Paragraph>
        <WorkbenchDetails data={[
          {key:"产品或服务分类",value:details?.product_categories||"—"},
          {key:"主要产品或服务",value:details?.main_products||"—"},
          {key:"经营模式",value:details?.business_model||"—"},
          {key:"企业入驻审核时间",value:formatPortalDate(profile?.reviewed_at)},
          {key:"企业入驻审核意见",value:profile?.review_remark||"—"},
        ]}/>
        <Space><LinkButton href="/workbench/company" theme="outline">查看企业档案</LinkButton><LinkButton href="/workbench/qualifications" theme="outline">查看证书资质</LinkButton></Space>
      </section></>:<>
      {applicationView==="list"&&<section className="workspace-panel workspace-inline-message">
        <Typography.Title heading={5}>正式准入状态</Typography.Title>
        <WorkbenchDetails data={[{key:"门户准入",value:<Tag color={data.portal_enabled?"green":"grey"}>{data.portal_enabled?"已启用":"未启用"}</Tag>},{key:"投标准入",value:<Tag color={data.tender_enabled?"green":"grey"}>{data.tender_enabled?"已启用":"未启用"}</Tag>}]}/>
        <Table rowKey="cooperation_type_code" dataSource={data.items} pagination={false} empty={<Empty title="暂无正式合作类型记录"/>} columns={[
          {title:"合作类型",render:(_,r)=>cooperationTypeLabel(r.cooperation_type_code)},
          {title:"准入状态",render:(_,r)=><Tag color={r.enabled?"green":"grey"}>{r.enabled?"已准入":"已停用"}</Tag>},
          {title:"关系建立时间",render:(_,r)=>formatPortalDate(r.created_at)},
          {title:"最近更新时间",render:(_,r)=>formatPortalDate(r.updated_at)},
          {title:"操作",render:(_,r)=><Button theme="borderless" onClick={()=>setSelected(r.cooperation_type_code)}>查看详情</Button>},
        ]}/>
      </section>}
      <PartnerCooperationApplications enabled={data.items.filter(x=>x.enabled).map(x=>x.cooperation_type_code)} onViewChange={setApplicationView}/>
      {applicationView==="list"&&requested.length>0&&<section className="workspace-panel"><Typography.Title heading={5}>入驻时申报但尚无正式准入记录的合作类型</Typography.Title><Space wrap>{requested.map(code=><Tag key={code}>{cooperationTypeLabel(code)}</Tag>)}</Space></section>}
      </>}
    </>}
  </WorkspaceLayout>;
}
