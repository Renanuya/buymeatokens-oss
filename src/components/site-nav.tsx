"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "#language";

/** For aria-current: "page" when this link leads to the page on screen, or to the section it is in (a blog post). */
export function currentPage(pathname: string | null, href: string): "page" | undefined {
  return pathname === href || pathname?.startsWith(`${href}/`) ? "page" : undefined;
}

/** The links in the marketing header on wide screens. The one for the current page is underlined. */
export function SiteNav({ links }: { links: { href: string; label: string }[] }) {
  const pathname = usePathname();
  const t = useT();
  return (
    <nav aria-label={t("Main")} className="hidden items-center gap-6 whitespace-nowrap text-note font-medium lg:flex xl:gap-10">
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          aria-current={currentPage(pathname, link.href)}
          className="decoration-2 underline-offset-8 transition hover:text-link-hover aria-[current=page]:underline"
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
