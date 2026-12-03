type MenuItem = { itemKey: string; items?: readonly MenuItem[] };

export function workbenchSelectedKey(pathname: string): string {
  if (pathname === "/workbench/tender-documents") return "/workbench/projects";
  for (const key of ["/workbench/projects", "/workbench/awards", "/workbench/contracts"]) {
    if (pathname.startsWith(key + "/")) return key;
  }
  return pathname;
}

export function workbenchMenuGroups(items: readonly MenuItem[], selected: string) {
  const groups = items.filter(item => item.items?.length);
  return {
    available: groups.map(group => group.itemKey),
    parent: groups.find(group => group.items?.some(item => item.itemKey === selected))?.itemKey,
  };
}

type MenuState = { selected: string; parent?: string; openKeys: string[] };

export function initialWorkbenchMenu(selected: string, parent?: string): MenuState {
  return { selected, parent, openKeys: parent ? [parent] : [] };
}

function validOpenKeys(keys: readonly (string | number)[], available: readonly string[]) {
  return [...new Set(keys.filter((key): key is string => typeof key === "string" && available.includes(key)))];
}

/** Route or permissions may change the active parent; ordinary re-renders must not reopen groups. */
export function reconcileWorkbenchMenu(
  state: MenuState, selected: string, parent: string | undefined, available: readonly string[],
): MenuState {
  const changed = state.selected !== selected || state.parent !== parent;
  const openKeys = validOpenKeys(changed && parent ? [...state.openKeys, parent] : state.openKeys, available);
  if (!changed && openKeys.length === state.openKeys.length && openKeys.every((key, index) => key === state.openKeys[index])) {
    return state;
  }
  return { selected, parent, openKeys };
}

export function changeWorkbenchOpenKeys(
  state: MenuState, keys: readonly (string | number)[], available: readonly string[],
): MenuState {
  return { ...state, openKeys: validOpenKeys(keys, available) };
}
