import type { ReactNode } from "react";

export function WorkbenchDetails({ data }: { data: { key: string; value: ReactNode }[] }) {
  return <dl className="design-info-grid workbench-details">{data.map(({key,value},i)=>
    <div key={key+i} className={/说明|原因|意见|备注|简介|经营范围|业务范围|履约内容|附件|证明/.test(key) || (typeof value==="string" && value.length>100) ? "design-wide" : undefined}>
      <dt>{key}</dt><dd>{value===null||value===undefined||value===""?"—":value}</dd>
    </div>)}</dl>;
}
