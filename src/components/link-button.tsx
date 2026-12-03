"use client";

import Link from "next/link";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

type LinkButtonProps = Omit<ComponentPropsWithoutRef<"a">, "href" | "type"> & {
  href: string;
  theme?: "solid" | "light" | "borderless" | "outline";
  type?: "primary" | "secondary" | "tertiary" | "warning" | "danger";
  size?: "small" | "default" | "large";
  icon?: ReactNode;
};

/** Actual links, styled like Semi buttons. Downloads must bypass the Next router. */
export function LinkButton({
  href, theme = "light", type = "primary", size = "default",
  icon, children, className, download, ...props
}: LinkButtonProps) {
  const classes = [
    "semi-button", "workspace-link-button", `semi-button-${type}`, `semi-button-${theme}`,
    size !== "default" && `semi-button-size-${size}`,
    icon && "semi-button-with-icon",
    icon && children == null && "semi-button-with-icon-only",
    className,
  ].filter(Boolean).join(" ");
  const content = <span className="semi-button-content">
    {icon}{icon && children != null ? <span className="semi-button-content-right">{children}</span> : children}
  </span>;

  if (download !== undefined || !href.startsWith("/") || href.startsWith("//")) {
    return <a {...props} className={classes} href={href} download={download}>{content}</a>;
  }
  return <Link {...props} href={href} className={classes}>{content}</Link>;
}
