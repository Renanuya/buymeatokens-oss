"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Pill } from "@/components/ui/status";

const ITEMS = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/analytics", label: "Analytics" },
  { href: "/dashboard/settings", label: "Page" },
  { href: "/dashboard/articles", label: "Articles" },
  { href: "/dashboard/stripe", label: "Payments" },
  { href: "/dashboard/account", label: "Account" },
];

/** The dashboard tabs. */
export function DashboardNav({ inline = false }: { inline?: boolean }) {
  return <HeaderTabs label="Dashboard" items={ITEMS} inline={inline} />;
}

/**
 * The tabs of a signed-in area; the first item is its start page, and `count` is how much waits there. `inline` sits in the header row on wide screens, its underline on the header's bottom
 * border; otherwise it is its own scrollable row under the header. `oneRow` is the width from which the header has room for them.
 */
export function HeaderTabs({ label, items, inline, oneRow = "lg" }: { label: string; items: { href: string; label: string; count?: number }[]; inline: boolean; oneRow?: "lg" | "xl" }) {
  const pathname = usePathname();
  const nav = useRef<HTMLElement>(null);

  // On narrow phones the tab row scrolls sideways: keep the current tab in view.
  useEffect(() => {
    const row = nav.current;
    const current = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!row || !current) return;
    const offset = current.getBoundingClientRect().left - row.getBoundingClientRect().left;
    row.scrollLeft += offset - (row.clientWidth - current.offsetWidth) / 2;
  }, [pathname]);

  return (
    <nav
      ref={nav}
      aria-label={label}
      className={
        inline
          ? `hidden gap-7 self-stretch ${oneRow === "xl" ? "xl:flex" : "lg:flex"}`
          : `wrap flex gap-3 overflow-x-auto overflow-y-hidden border-t border-line sm:gap-7 ${oneRow === "xl" ? "xl:hidden" : "lg:hidden"}`
      }
    >
      {items.map((item) => {
        const active = item === items[0] ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`group -mb-px flex items-center whitespace-nowrap border-b-2 text-sm font-semibold outline-none transition ${
              inline ? "" : "py-3.5"
            } ${active ? "border-selected-edge text-selected-text" : "border-transparent text-muted hover:text-ink"}`}
          >
            {/* The ring is on the text: around the whole tab, the scrolling row would cut it off. */}
            <span className="rounded-lg outline-offset-4 outline-focus group-focus-visible:outline-2">{item.label}</span>
            {Boolean(item.count) && <Pill tone="accent" className="ml-1.5">{item.count!.toLocaleString("en-US")}</Pill>}
          </Link>
        );
      })}
    </nav>
  );
}
