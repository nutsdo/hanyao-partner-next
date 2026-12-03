import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";
import vm from "node:vm";

const read = path => readFileSync(new URL("../src/"+path, import.meta.url), "utf8");
const viewer = read("components/workbench-image-preview.tsx");
const css = read("app/globals.css");

function renderPreview() {
  const effects = [];
  const frames = new Map();
  const events = [];
  let id = 0;
  const mod = {};
  const close = () => {};
  const Preview = () => null;
  vm.runInNewContext(ts.transpileModule(viewer,{
    compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2020}
  }).outputText,{
    exports:mod,
    require:name=>{
      if(name==="react")return {useEffect:(effect,deps)=>effects.push({effect,deps})};
      if(name==="@douyinfe/semi-ui")return {ImagePreview:Preview};
      if(name==="react/jsx-runtime")return {jsx:(type,props,key)=>({type,props,key})};
      throw Error(name);
    },
    requestAnimationFrame:callback=>{frames.set(++id,callback);return id;},
    cancelAnimationFrame:key=>frames.delete(key),
    window:{dispatchEvent:event=>events.push(event.type)},
    Event:class{constructor(type){this.type=type;}},
  });
  const element=mod.WorkbenchImagePreview({src:"blob:test-image",title:"测试图片",onClose:close});
  return {element,Preview,close,effects,frames,events};
}

test("shared viewer uses native Semi UI ImagePreview with default sizing and controls",()=>{
  const {element,Preview,close}=renderPreview();
  assert.equal(element.type,Preview);
  assert.deepEqual(Object.keys(element.props).sort(),["disableDownload","onClose","previewTitle","src","visible"]);
  assert.equal(element.props.visible,true);
  assert.equal(element.props.src,"blob:test-image");
  assert.equal(element.props.previewTitle,"测试图片");
  assert.equal(element.props.onClose,close);
  assert.equal(element.props.disableDownload,true);
});

test("one layout frame lets the native viewer recalculate its default fit",()=>{
  const {effects,frames,events}=renderPreview();
  assert.equal(effects.length,1);
  assert.equal(effects[0].deps[0],"blob:test-image");
  const cleanup=effects[0].effect();
  assert.equal(frames.size,1);
  assert.equal(events.length,0);
  [...frames.values()][0]();
  assert.deepEqual(events,["resize"]);
  cleanup();
  assert.equal(frames.size,0);
});

test("no custom preview layout, sizing or zoom settings remain",()=>{
  assert.doesNotMatch(viewer,/initialZoom|minZoom|maxZoom|ResizeObserver|showModal|onPointerMove/);
  assert.doesNotMatch(css,/\.workbench-image-viewer\b/);
});

test("all attachment preview entries retain the shared native viewer and PDF handling",()=>{
  const paths=["components/workbench-attachment.tsx","components/admission-file-preview.tsx","app/workbench/qualifications/page.tsx"];
  for(const file of paths){
    const source=read(file);
    assert.match(source,/<WorkbenchImagePreview src=/,file);
    assert.doesNotMatch(source,/<ImagePreview\b|initialZoom|certificateSizes/,file);
    assert.match(source,/preview=\{false\}/,file);
    assert.match(source,/<iframe/,file);
  }
  for(const file of readdirSync(new URL("../src",import.meta.url),{recursive:true})){
    if(typeof file==="string"&&file.endsWith(".tsx")&&file!=="components/workbench-image-preview.tsx")assert.doesNotMatch(read(file),/<ImagePreview\b/,file);
  }
});
