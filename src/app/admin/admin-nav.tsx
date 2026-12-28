"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SolidGlyph, type SolidGlyphName } from "@/components/glyph";

type Item = { href: string; label: string; icon: SolidGlyphName };
const MAIN: Item[] = [
  { href: "/admin", label: "Home", icon: "home" },
  { href: "/admin/creators", label: "Creators", icon: "users" },
  { href: "/admin/payments", label: "Payments", icon: "card" },
  { href: "/admin/alerts", label: "Alerts", icon: "alert" },
];
const MORE: Item[] = [
  { href: "/admin/emails", label: "Emails", icon: "at-sign" },
  { href: "/admin/readme", label: "README scan", icon: "text" },
];

const isCurrent = (pathname: string, href: string) => (href === "/admin" ? pathname === href : pathname.startsWith(href));
const FOCUS = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus";

function MenuLink({ item, current, count = 0 }: { item: Item; current: boolean; count?: number }) {
  return (
    <Link
      href={item.href}
      aria-current={current ? "page" : undefined}
      className={`flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${FOCUS} ${current ? "bg-selected-bg text-selected-text" : "text-muted hover:bg-tile hover:text-ink"}`}
    >
      <SolidGlyph name={item.icon} className="size-4 shrink-0" />
      {item.label}
      {count > 0 && <span className="ml-auto tabular-nums">{count.toLocaleString("en-US")}</span>}
    </Link>
  );
}

/** The menu on wide screens. */
export function AdminMenu({ alerts }: { alerts: number }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="grid gap-1">
      {[...MAIN, ...MORE].map((item) => (
        <MenuLink key={item.href} item={item} current={isCurrent(pathname, item.href)} count={item.href === "/admin/alerts" ? alerts : 0} />
      ))}
    </nav>
  );
}

/** The bar along the bottom of a phone, with the pages used less often under "More". */
export function AdminTabBar({ alerts }: { alerts: number }) {
  const pathname = usePathname();
  const inMore = MORE.some((item) => isCurrent(pathname, item.href));
  const tab = (current: boolean) =>
    `relative flex min-h-14 flex-col items-center justify-center gap-1 text-sm font-medium transition-colors ${FOCUS} ${current ? "text-accent-text" : "text-muted"}`;
  return (
    <nav aria-label="Admin sections" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface px-1 pb-[env(safe-area-inset-bottom)] lg:hidden">
      {MAIN.map((item) => (
        <Link key={item.href} href={item.href} aria-current={isCurrent(pathname, item.href) ? "page" : undefined} className={tab(isCurrent(pathname, item.href))}>
          <SolidGlyph name={item.icon} className="size-5" />
          {item.label}
          {item.href === "/admin/alerts" && alerts > 0 && <span aria-hidden className="absolute right-1/4 top-2 size-2 rounded-full bg-dot-warning" />}
        </Link>
      ))}
      {/* A new page closes it again. */}
      <details key={pathname} className="group">
        <summary className={`cursor-pointer list-none [&::-webkit-details-marker]:hidden ${tab(inMore)}`}>
          <SolidGlyph name="menu" className="size-5" />
          More
        </summary>
        <div className="absolute inset-x-3 bottom-full mb-2 grid gap-1 rounded-xl bg-surface p-2 shadow-menu outline-1 outline-line">
          {MORE.map((item) => <MenuLink key={item.href} item={item} current={isCurrent(pathname, item.href)} />)}
          <MenuLink item={{ href: "/dashboard", label: "Dashboard", icon: "log-out" }} current={false} />
        </div>
      </details>
    </nav>
  );
}
