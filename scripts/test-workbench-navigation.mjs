import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { workbenchSelectedKey, workbenchMenuGroups, initialWorkbenchMenu, reconcileWorkbenchMenu, changeWorkbenchOpenKeys } from "../src/lib/workbench-navigation.ts";

const leaf = itemKey => ({itemKey});
const group = (itemKey, keys) => ({itemKey,items:keys.map(leaf)});
const items = [
  leaf("/workbench"),
  group("enterprise",["/workbench/company","/workbench/qualifications"]),
  group("tender",["/workbench/notices","/workbench/projects","/workbench/bids","/workbench/awards"]),
  group("contracts",["/workbench/contracts"]),
  leaf("/workbench/messages"),
  group("system",["/workbench/account","/workbench/members"]),
];
const pending = [items[0],group("enterprise",["/workbench/admission"]),leaf("/workbench/notices"),group("system",["/workbench/account"])];
const navigate = (state, pathname, menu=items) => {
  const selected=workbenchSelectedKey(pathname);
  const {parent,available}=workbenchMenuGroups(menu,selected);
  return state ? reconcileWorkbenchMenu(state,selected,parent,available) : initialWorkbenchMenu(selected,parent);
};
const available = workbenchMenuGroups(items,"/workbench").available;

test("initial entry and direct detail links expand only the corresponding visible parent",()=>{
  for (const [path,keys] of [
    ["/workbench",[]],["/workbench/company",["enterprise"]],["/workbench/projects/18",["tender"]],
    ["/workbench/awards/1",["tender"]],["/workbench/tender-documents",["tender"]],
    ["/workbench/contracts/7",["contracts"]],["/workbench/messages",[]],["/workbench/account",["system"]],
  ]) assert.deepEqual(navigate(null,path).openKeys,keys,path);
});

test("clicking another child preserves closed unrelated menus and intentional expansions",()=>{
  let state=navigate(null,"/workbench/company");
  state=changeWorkbenchOpenKeys(state,["enterprise","system"],available);
  state=navigate(state,"/workbench/qualifications");
  assert.deepEqual(state.openKeys,["enterprise","system"]);
  state=changeWorkbenchOpenKeys(state,["enterprise"],available);
  state=navigate(state,"/workbench/bids");
  assert.deepEqual(state.openKeys,["enterprise","tender"]);
  state=changeWorkbenchOpenKeys(state,["tender"],available);
  assert.deepEqual(navigate(state,"/workbench/projects").openKeys,["tender"]);
});

test("manual collapse survives unchanged route/profile renders; new navigation reopens its parent",()=>{
  let state=navigate(null,"/workbench/company");
  state=changeWorkbenchOpenKeys(state,[],available);
  assert.equal(navigate(state,"/workbench/company"),state);
  assert.deepEqual(navigate(state,"/workbench/qualifications").openKeys,["enterprise"]);
});

test("permission changes remove unavailable groups and expand newly visible active parent",()=>{
  let state=navigate(null,"/workbench/projects/3",pending);
  assert.deepEqual(state.openKeys,[]);
  state=navigate(state,"/workbench/projects/3");
  assert.deepEqual(state.openKeys,["tender"]);
  state=changeWorkbenchOpenKeys(state,["tender","contracts","system"],available);
  state=navigate(state,"/workbench/projects/3",pending);
  assert.deepEqual(state.openKeys,["system"]);
  assert.deepEqual(navigate(null,"/workbench/notices",pending).openKeys,[]);
  assert.deepEqual(navigate(null,"/workbench/admission",pending).openKeys,["enterprise"]);
});

test("Nav uses controlled expansion, stable menu items and explicit open change handling",()=>{
  const source=readFileSync(new URL("../src/components/workspace-layout.tsx",import.meta.url),"utf8");
  assert.doesNotMatch(source,/defaultOpenKeys/);
  assert.match(source,/openKeys=\{currentMenu.openKeys\}/);
  assert.match(source,/onOpenChange=\{\(\{ openKeys \}\)/);
  assert.match(source,/const items = useMemo/);
});
