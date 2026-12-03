"use client";

import { Spin } from "@douyinfe/semi-ui";

type LoadingStateProps = {
  message?: string;
  variant?: "page" | "section" | "compact";
  className?: string;
};

/**
 * Semi Spin without children reserves only the icon's width.
 * Render the loading message in normal document flow, outside Spin, so
 * Chinese text never collapses into the 20px spinner column.
 */
export function LoadingState({
  message = "正在加载…",
  variant = "section",
  className = "",
}: LoadingStateProps) {
  return <div className={`portal-loading portal-loading--${variant} ${className}`.trim()}
    role="status" aria-live="polite" aria-busy="true">
    <span className="portal-loading-indicator" aria-hidden="true"><Spin size={variant === "compact" ? "small" : "middle"} /></span>
    <span className="portal-loading-message">{message}</span>
  </div>;
}
