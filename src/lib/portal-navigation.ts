/** Public navigation shared by every portal page. */
export const portalSections = [
  { href: "/", label: "首页" },
  { href: "/notices", label: "招标公告" },
  { href: "/awards", label: "中标公示" },
  { href: "/login", label: "登录" },
] as const;

/** Returns the accessible current-section marker for a navigation link. */
export function portalCurrent(pathname: string, href: string): "page" | "location" | undefined {
  if (pathname === href) return "page";
  if (
    href === "/login" &&
    (pathname === "/register" || pathname === "/forgot-password" || pathname === "/workbench" || pathname.startsWith("/workbench/"))
  ) {
    return "location";
  }
  if (href !== "/" && pathname.startsWith(href + "/")) return "location";
  return undefined;
}
