/** Match whole path segments, so /dashboard/settings-old never selects Page. */
export function isCurrentRoute(pathname: string, href: string, exact = false): boolean {
  const path = pathname.split(/[?#]/, 1)[0].replace(/\/+$/, "") || "/";
  const target = href.split(/[?#]/, 1)[0].replace(/\/+$/, "") || "/";
  return path === target || (!exact && target !== "/" && path.startsWith(`${target}/`));
}
