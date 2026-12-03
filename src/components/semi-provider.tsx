"use client";

import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { semiGlobal } from "@douyinfe/semi-ui";

// React 19 no longer exposes render/createRoot through react-dom.
// Configure Semi before any portal descendant can invoke an imperative API
// such as Toast.success or Modal.confirm, including on first interaction.
semiGlobal.config.createRoot = createRoot;

export function SemiProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
