"""Isolated browser test for actual portal quote components. No real business writes."""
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
const row={material_code:'MAT00000009',material_name:'离心泵',specification:'50kW',unit:'台',quantity:'2',technical_requirements:'实际功率需满足招标要求',brand_required:true,model_required:true,deviation_required:true,attribute_snapshot:[{code:'power',name:'功率',data_type:'DECIMAL',value:'50',display_value:'50',unit:'kW',required:true}],attachment_snapshot:[{attachment_id:21,file_id:45,name:'规格书.pdf',attachment_type:'SPECIFICATION',version:'V1',file_size:10,mime_type:'application/pdf'}]};
const initial={items:[],bid_rule_version:1,can_edit:true,bid_deadline_at:'2099-01-01T00:00:00Z',sections:[{bid_type:'PRICE',required:true}],purchase_list:{version_id:8,version_no:2,items:[{...row,item_id:81,sort_no:1,delivery_location:'仓库A'},{...row,item_id:82,sort_no:2,quantity:'3',delivery_location:'仓库B'}]},draft:{row_version:1,bid_rule_version:1,base_version_no:0,files:[{file_id:1,file_name:'价格标.pdf',file_size:100,document_type:'PRICE'}],remark:'',quote:{currency:'CNY',lot_item_version_id:8,total_amount_cent:80000,items:[{item_id:81,unit_price:'100'},{item_id:82,unit_price:'200'}]}}};
window.__requests=[];
window.fetch=async(url,opts)=>{
 if(String(url).endsWith('/bid-draft')&&opts?.method==='POST'){
  const body=JSON.parse(opts.body);window.__requests.push(body);
  return new Response(JSON.stringify({...initial.draft,row_version:2,quote:body.quote,remark:body.remark}),{status:200,headers:{'Content-Type':'application/json'}});
 }
 throw Error('unexpected fixture request');
};
createRoot(document.getElementById('root')).render(<ClassifiedBidPanel roundID="12" initial={initial} notice={null} uploadFile={async()=>{throw Error('no write')}}/>);
`;
esbuild.build({stdin:{contents:entry,resolveDir:root,loader:'tsx'},bundle:true,outdir:dir,entryNames:'app',platform:'browser',format:'iife',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},loader:{'.svg':'dataurl','.woff':'dataurl','.woff2':'dataurl','.ttf':'dataurl'},plugins:[{name:'fixture',setup(b){
 b.onResolve({filter:/^@\/components\/(link-button|workspace-layout)$/},a=>({path:a.path,namespace:'mock'}));
 b.onLoad({filter:/.*/,namespace:'mock'},a=>({resolveDir:root,loader:'tsx',contents:a.path.endsWith('link-button')?'export function LinkButton({children,href,download}){return <a href={href} download={download}>{children}</a>}':'export async function readPartnerResponse(r){if(!r.ok)throw Error("fixture error");return r.json()}'}));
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
                    result = json.loads(ws.recv(timeout=15))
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
                    if js(expr):
                        return
                    time.sleep(.05)
                raise AssertionError((expr,js("Array.from(document.querySelectorAll('.semi-modal a')).map(a=>a.getAttribute('href'))"),js("document.querySelector('.semi-modal')?.innerText?.slice(0,800)")))
            call('Emulation.setDeviceMetricsOverride',{'width':1440,'height':1000,'deviceScaleFactor':1,'mobile':False})
            call('Page.navigate', {'url':'http://127.0.0.1:'+str(server.server_address[1])+'/index.html'})

            def click(label, index=0, root='document'):
                js(f"Array.from({root}.querySelectorAll('button')).filter(b=>b.textContent.trim()==={json.dumps(label,ensure_ascii=False)})[{index}].click()")
            def fill(idx,value):
                js(f"document.querySelectorAll('.semi-modal input:not([type=checkbox])')[{idx}].focus()")
                call('Input.insertText',{'text':value})
            def shot(name):
                out=Path(os.environ.get('PURCHASE_PHASE3_PORTAL_VISUAL_DIR','/tmp/material-purchase-phase3-portal-visual'));out.mkdir(parents=True,exist_ok=True)
                out.joinpath(name+'.png').write_bytes(base64.b64decode(call('Page.captureScreenshot',{'format':'png'})['data']))
            until("!!document.body&&document.body.innerText.includes('采购清单逐项报价')&&document.body.innerText.includes('仓库A')&&document.body.innerText.includes('仓库B')")
            assert js("Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='正式提交').disabled")
            for idx,(brand,model,power) in enumerate([('品牌A','A1','50'),('品牌B','B2','45')]):
                click('填写响应',0)
                until("!!document.querySelector('.semi-modal')&&document.body.innerText.includes('逐项技术响应')")
                until(f"!!document.querySelector('.semi-modal a[href*=\"/items/{81+idx}/attachments/21/stream\"]')")
                fill(0,brand);fill(1,model);fill(4,power)
                js("document.querySelector('.semi-modal .semi-select').click()")
                until("Array.from(document.querySelectorAll('.semi-select-option')).some(e=>e.textContent.trim()==='无偏离')")
                choice='无偏离' if idx==0 else '负偏离'
                js(f"Array.from(document.querySelectorAll('.semi-select-option')).find(e=>e.textContent.trim()==={json.dumps(choice,ensure_ascii=False)}).click()")
                if idx==1:
                    js("document.querySelector('.semi-modal textarea').focus()")
                    call('Input.insertText',{'text':'实际功率45'})
                    shot('02-technical-response')
                click('完成',root="document.querySelector('.semi-modal')")
                until("!document.querySelector('.semi-modal')")
            until("!Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='正式提交').disabled")
            shot('01-quote-list')
            click('保存草稿')
            until("window.__requests.length===1&&document.body.innerText.includes('投标草稿已保存')")
            assert js("window.__requests[0].quote.items[0].response.brand_name==='品牌A'&&window.__requests[0].quote.items[1].response.brand_name==='品牌B'&&window.__requests[0].quote.total_amount_cent===80000")
            click('编辑响应',1)
            until("document.querySelector('.semi-modal input').value==='品牌B'")
            assert js("document.querySelector('.semi-modal textarea').value==='实际功率45'")
            shot('03-restored-draft')
            print('PASS actual portal React/Semi UI repeated lines, technical response, required validation, attachment scope URL, draft payload and restore')
    finally:
        proc.terminate()
        proc.wait(timeout=10)
        server.shutdown()
