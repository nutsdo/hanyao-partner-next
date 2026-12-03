"use client";
import {Suspense,useEffect,useState} from "react";
import {useSearchParams} from "next/navigation";
import {Banner,Button,Empty,Input,Select,Space,Table,Tag,Typography} from "@douyinfe/semi-ui";
import {WorkspaceLayout,readPartnerResponse,useWorkbenchProfile} from "@/components/workspace-layout";
import {LinkButton} from "@/components/link-button";
import {contractStatuses,contractStatusText,contractAmountText,filterContracts,type PartnerContract} from "@/lib/partner-contracts";
import {formatPortalDateOnly} from "@/lib/partner-display";
const options=[{label:"全部合同状态",value:""},...Object.entries(contractStatuses).map(([value,label])=>({value,label}))];
function ContractsContent(){
 const {approved,loading:profileLoading}=useWorkbenchProfile();
 const params=useSearchParams();
 const roundID=params.get("round_id")||"";
 const validRound=!roundID||/^[1-9][0-9]*$/.test(roundID);
 const [items,setItems]=useState<PartnerContract[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [refresh,setRefresh]=useState(0);
 const [word,setWord]=useState("");
 const [status,setStatus]=useState("");
 const [filters,setFilters]=useState({keyword:"",status:""});
 useEffect(()=>{
  if(profileLoading||!approved||!validRound){setItems([]);setLoading(false);return;}
  const c=new AbortController();setItems([]);setLoading(true);setError("");
  fetch("/api/partner/company/contracts",{cache:"no-store",signal:c.signal}).then(r=>readPartnerResponse<{items:PartnerContract[]}>(r)).then(r=>{if(!Array.isArray(r.items))throw new Error("合同数据格式无效");if(!c.signal.aborted)setItems(r.items);}).catch(e=>{if(!c.signal.aborted)setError(e instanceof Error?e.message:"合同列表读取失败");}).finally(()=>{if(!c.signal.aborted)setLoading(false);});
  return()=>c.abort();
 },[approved,profileLoading,validRound,refresh]);
 const visible=filterContracts(items,{...filters,roundID});
 return <WorkspaceLayout title="合同管理" subtitle="查看本企业已关联中标合同的当前生效版本与实际合同状态。" actions={<Button loading={loading} onClick={()=>setRefresh(n=>n+1)}>刷新</Button>}>
  {profileLoading?<section className="workspace-panel">正在读取账号权限…</section>:!approved?<Banner type="warning" description="企业入驻通过后方可查看本企业合同。"/>:!validRound?<Banner type="danger" description="招标轮次编号无效。"/>:<>
   {error&&<Banner type="danger" description={error}/>}
   <Banner type="info" description="合同由内部合同管理办理。本工作台仅展示已关联且存在当前生效版本的合同摘要，不提供签署、审批或履约填报操作。"/>
   {roundID&&<Space><Typography.Text>当前筛选：指定招标轮次</Typography.Text><LinkButton href="/workbench/contracts" theme="borderless">查看全部合同</LinkButton><LinkButton href={`/workbench/projects/${roundID}?tab=award`} theme="borderless">返回关联项目</LinkButton></Space>}
   <section className="workspace-panel">
    <div className="workspace-toolbar"><Space wrap><Input value={word} onChange={setWord} onEnterPress={()=>setFilters({keyword:word,status})} showClear placeholder="合同编号、名称、招标项目或标段" style={{width:280}}/><Select value={status} optionList={options} onChange={v=>setStatus(String(v))}/><Button theme="solid" onClick={()=>setFilters({keyword:word,status})}>查询</Button><Button onClick={()=>{setWord("");setStatus("");setFilters({keyword:"",status:""});}}>重置</Button></Space></div>
    <Table<PartnerContract> rowKey="link_id" loading={loading} dataSource={visible} pagination={{pageSize:15}} scroll={{x:1080}} empty={<Empty title={error?"合同暂不可用":items.length?"暂无符合条件的合同":"暂无已关联的生效合同"}/>} columns={[
     {title:"合同编号",dataIndex:"contract_no"},{title:"合同名称",dataIndex:"contract_name"},
     {title:"关联招标",render:(_,r)=><Space vertical align="start"><Typography.Text>{r.tender_name}</Typography.Text><Typography.Text type="secondary">{r.lot_name} · 第 {r.round_no} 轮</Typography.Text></Space>},
     {title:"合同金额",render:(_,r)=>contractAmountText(r)},{title:"版本",render:(_,r)=>`V${r.version_no}`},
     {title:"合同状态",render:(_,r)=><Tag color={r.contract_status==="EFFECTIVE"||r.contract_status==="COMPLETED"?"green":r.contract_status==="CHANGING"?"amber":"grey"}>{contractStatusText(r.contract_status)}</Tag>},
     {title:"履约结束日期",render:(_,r)=>formatPortalDateOnly(r.end_date)},
     {title:"操作",render:(_,r)=><LinkButton href={`/workbench/contracts/${r.link_id}`} theme="borderless">查看详情</LinkButton>}
    ]}/>
   </section>
  </>}
 </WorkspaceLayout>;
}
export default function ContractsPage(){return <Suspense fallback={<WorkspaceLayout title="合同管理">加载中…</WorkspaceLayout>}><ContractsContent/></Suspense>}
