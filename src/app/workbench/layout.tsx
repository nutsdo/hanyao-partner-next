import type { ReactNode } from "react";
import { WorkbenchShell } from "@/components/workspace-layout";

export default function WorkbenchLayout({ children }: { children: ReactNode }) {
  return <WorkbenchShell>{children}</WorkbenchShell>;
}
