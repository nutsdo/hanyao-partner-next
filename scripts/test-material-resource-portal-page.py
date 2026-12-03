"""Phase 4 actual portal components with isolated fixture API."""
import base64
import os
import functools
import http.server
import json
import subprocess
import tempfile
import threading
import time
import urllib.request
from pathlib import Path
from websockets.sync.client import connect

ROOT = Path(__file__).resolve().parent.parent
BUILD = r"""
const {createRequire}=require('node:module');
const path=require('node:path'),fs=require('node:fs');
const dir=process.argv[2],root=process.cwd();
const testTools=process.env.PURCHASE_BROWSER_TOOLS||path.resolve(root,'../hanyao-admin-react-bidding');
const toolsRequire=createRequire(path.join(testTools,'package.json'));
const esbuild=createRequire(toolsRequire.resolve('vite'))('esbuild');
const entry=`
import React from 'react';
import {createRoot} from 'react-dom/client';
import {ClassifiedBidPanel} from '@/components/classified-bid-panel';
import SupplyMaterialsPage from '@/app/workbench/supply-materials/page';
const row={material_id:9,material_code:'MAT00000009',material_name:'离心泵',specification:'50kW',unit:'台',quantity:'2',technical_requirements:'实际功率需满足招标要求',brand_required:true,model_required:true,deviation_required:true,attribute_snapshot:[{code:'power',name:'功率',data_type:'DECIMAL',value:'50',display_value:'50',unit:'kW',required:true}],attachment_snapshot:[{attachment_id:21,file_id:45,name:'规格书.pdf',attachment_type:'SPECIFICATION',version:'V1',file_size:10,mime_type:'application/pdf'}]};
const initial={items:[],bid_rule_version:1,can_edit:true,bid_deadline_at:'2099-01-01T00:00:00Z',sections:[{bid_type:'PRICE',required:true}],purchase_list:{version_id:8,version_no:2,items:[{...row,item_id:81,sort_no:1,delivery_location:'仓库A'},{...row,item_id:82,sort_no:2,quantity:'3',delivery_location:'仓库B'}]},draft:{row_version:1,bid_rule_version:1,base_version_no:0,files:[{file_id:1,file_name:'价格标.pdf',file_size:100,document_type:'PRICE'}],remark:'',quote:{currency:'CNY',lot_item_version_id:8,total_amount_cent:80000,items:[{item_id:81,unit_price:'100'},{item_id:82,unit_price:'200'}]}}};
window.__requests=[];
window.__supplyWrites=[];
let entries=[{partner_material_id:3,material_id:9,material_code:"MAT00000009",material_name:"离心泵",unit:"台",product_id:5,product_name:"登记产品",product_model:"P-50",partner_material_name:"企业供货泵",supply_type:"DISTRIBUTOR",status:"ACTIVE",qualification_status:"UNVERIFIED",effective:false,row_version:1,reference_price:"12.50",reference_price_date:"2026-12-01"}];
const products=[{product_id:5,material_id:9,code:"PRD00000001",name:"登记产品",brand_name:"登记品牌",model:"P-50",manufacturer:"登记制造商",attributes:{power:"50"},row_version:4}];

window.fetch=async(url,opts)=>{
 const path=String(url);
 const json=(data)=>new Response(JSON.stringify(data),{status:200,headers:{"Content-Type":"application/json"}});
 if(path.startsWith("/api/partner/material-products/options"))return json({items:products,total:1});
 if(path.startsWith("/api/partner/materials/options"))return json({items:[{material_id:9,code:"MAT00000009",name:"离心泵",specification:"50kW",unit:"台",precision:0}],total:1});
 if(path==="/api/partner/supply-materials"&&opts?.method==="POST"){const body=JSON.parse(opts.body);window.__supplyWrites.push(body);const record={...entries[0],...body,row_version:2};entries=[record];return json(record);}
 if(path.startsWith("/api/partner/supply-materials?"))return json({items:entries,total:1});
 if(String(url).endsWith('/bid-draft')&&opts?.method==='POST'){
  const body=JSON.parse(opts.body);window.__requests.push(body);
  return new Response(JSON.stringify({...initial.draft,row_version:2,quote:body.quote,remark:body.remark}),{status:200,headers:{'Content-Type':'application/json'}});
 }
 throw Error('unexpected fixture request');
};
createRoot(document.getElementById('root')).render(location.search.includes("directory")?<SupplyMaterialsPage/>:<ClassifiedBidPanel roundID="12" initial={initial} notice={null} uploadFile={async()=>{throw Error('no write')}}/>);
`;
esbuild.build({stdin:{contents:entry,resolveDir:root,loader:'tsx'},bundle:true,outdir:dir,entryNames:'app',platform:'browser',format:'iife',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},loader:{'.svg':'dataurl','.woff':'dataurl','.woff2':'dataurl','.ttf':'dataurl'},plugins:[{name:'fixture',setup(b){
 b.onResolve({filter:/^@\/components\/(link-button|workspace-layout)$/},a=>({path:a.path,namespace:'mock'}));
 b.onLoad({filter:/.*/,namespace:'mock'},a=>({resolveDir:root,loader:'tsx',contents:a.path.endsWith('link-button')?'export function LinkButton({children,href,download}){return <a href={href} download={download}>{children}</a>}':'export async function readPartnerResponse(r){if(!r.ok)throw Error("fixture error");return r.json()} export function WorkspaceLayout({title,subtitle,children}){return <main><h2>{title}</h2><p>{subtitle}</p>{children}</main>} export const useWorkbenchProfile=()=>({approved:true,profile:{role:location.search.includes("readonly")?"VIEWER":"ADMIN"}});'}));
 b.onResolve({filter:/^@\//},a=>b.resolve(path.join(root,'src',a.path.slice(2)),{resolveDir:root,kind:a.kind}));
 }}]}).then(()=>fs.writeFileSync(path.join(dir,'index.html'),'<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="app.css"><div id="root" style="padding:24px"></div><script src="app.js"></script>')).catch(e=>{console.error(e);process.exit(1)});
"""

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

with tempfile.TemporaryDirectory(prefix='portal-purchase-') as tmp:
    subprocess.run(['node', '-', tmp], input=BUILD, text=True, cwd=ROOT, check=True)
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=tmp))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    profile = Path(tmp) / 'profile'
    chrome = next(iter(sorted(Path.home().glob('Library/Caches/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-mac-*/chrome-headless-shell'), reverse=True)), Path('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'))
    proc = subprocess.Popen([str(chrome), '--headless', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', '--user-data-dir='+str(profile), 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        portfile = profile / 'DevToolsActivePort'
        for _ in range(150):
            if portfile.exists():
                break
            time.sleep(.1)
        port = portfile.read_text().splitlines()[0]
        pages = json.load(urllib.request.urlopen('http://127.0.0.1:'+port+'/json/list'))
        with connect(next(p['webSocketDebuggerUrl'] for p in pages if p['type']=='page'), max_size=5000000) as ws:
            seq = 0
            def call(method, params=None):
                global seq
                seq += 1
                ws.send(json.dumps({'id':seq, 'method':method, 'params':params or {}}))
                while True:
                    result = json.loads(ws.recv(timeout=45))
                    if result.get('id') == seq:
                        if 'error' in result:
                            raise RuntimeError(result['error'])
                        return result.get('result',{})
            def js(expr):
                result = call('Runtime.evaluate', {'expression':expr,'returnByValue':True})
                if 'exceptionDetails' in result:
                    raise RuntimeError(result['exceptionDetails'])
                return result['result'].get('value')
            def until(expr):
                for _ in range(400):
                    try:
                        if js(expr): return
                    except RuntimeError: pass
                    time.sleep(.05)
                raise AssertionError((expr,js("Array.from(document.querySelectorAll('.semi-modal a')).map(a=>a.getAttribute('href'))"),js("document.body?.innerText?.slice(0,1000)")))
            call('Emulation.setDeviceMetricsOverride',{'width':1440,'height':1000,'deviceScaleFactor':1,'mobile':False})
            call('Page.navigate', {'url':'http://127.0.0.1:'+str(server.server_address[1])+'/index.html'})

            def click(label, index=0, root='document'):
                js(f"Array.from({root}.querySelectorAll('button')).filter(b=>b.textContent.trim()==={json.dumps(label,ensure_ascii=False)})[{index}].click()")
            def fill(idx,value):
                js(f"document.querySelectorAll('.semi-modal input:not([type=checkbox])')[{idx}].focus()")
                call('Input.insertText',{'text':value})
            def shot(name):
                out=Path(os.environ.get('MATERIAL_RESOURCE_PORTAL_VISUAL_DIR','/tmp/material-resource-phase4-portal-visual'));out.mkdir(parents=True,exist_ok=True)
                out.joinpath(name+'.png').write_bytes(base64.b64decode(call('Page.captureScreenshot',{'format':'png'})['data']))
            url='http://127.0.0.1:'+str(server.server_address[1])+'/index.html'
            until("!!document.body&&document.body.innerText.includes('采购清单逐项报价')")
            click('填写响应',0)
            until("!!document.querySelector('.semi-modal')&&document.querySelector('.semi-modal').innerText.includes('关联已登记产品')")
            until("!!document.querySelector('.semi-modal .semi-select')")
            js("document.querySelector('.semi-modal .semi-select').click()")
            until("Array.from(document.querySelectorAll('.semi-select-option')).some(e=>e.innerText.includes('登记产品'))")
            js("Array.from(document.querySelectorAll('.semi-select-option')).find(e=>e.innerText.includes('登记产品')).click()")
            until("Array.from(document.querySelectorAll('.semi-modal input')).some(e=>e.value==='登记品牌'&&e.disabled)")
            shot('01-linked-product')
            js("Array.from(document.querySelectorAll('.semi-modal .semi-select')).at(-1).click()")
            until("Array.from(document.querySelectorAll('.semi-select-option')).some(e=>e.textContent.trim()==='无偏离')")
            js("Array.from(document.querySelectorAll('.semi-select-option')).find(e=>e.textContent.trim()==='无偏离').click()")
            click('完成',root="document.querySelector('.semi-modal')")
            until("!document.querySelector('.semi-modal')")
            click('保存草稿')
            until("window.__requests.length===1")
            assert js("window.__requests[0].quote.items[0].response.product_id===5&&window.__requests[0].quote.items[0].response.product_row_version===4")
            call('Page.navigate',{'url':url+'?directory'})
            until("!!document.body&&document.body.innerText.includes('MAT00000009')&&document.body.innerText.includes('登记产品')")
            shot('02-directory')
            click('编辑')
            until("document.querySelector('.semi-modal')?.innerText.includes('参考不含税单价')&&Array.from(document.querySelectorAll('.semi-modal input')).some(e=>e.value==='企业供货泵')")
            shot('03-directory-edit')
            click('保存',root="document.querySelector('.semi-modal')")
            until("window.__supplyWrites.length===1")
            assert js("!('qualification_status' in window.__supplyWrites[0])&&!('partner_id' in window.__supplyWrites[0])&&window.__supplyWrites[0].reference_price==='12.50'")
            call('Page.navigate',{'url':url+'?directory&readonly'})
            until("!!document.body&&document.body.innerText.includes('MAT00000009')&&document.body.innerText.includes('登记产品')")
            assert js("!Array.from(document.querySelectorAll('button')).some(b=>['编辑','新增供货目录'].includes(b.textContent.trim()))")
            shot('04-directory-readonly')
            print('PASS actual portal components: linked-product selection and draft payload, supply directory save/private-price projection and readonly action isolation; fixture API only')
    finally:
        proc.terminate()
        proc.wait(timeout=10)
        server.shutdown()
