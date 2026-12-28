import type { ReactNode } from "react";
import Link from "next/link";
import { SolidGlyph } from "@/components/glyph";
import { Card } from "@/components/ui/card";
import { TextLink } from "@/components/ui/text-link";

/**
 * A list with one of its rows open beside it. Below `xl` there is room for one of the two: the list, or the row once
 * it was `opened`. The detail then starts with BackToList.
 */
export function ListDetail({ list, detail, opened }: { list: ReactNode; detail: ReactNode; opened: boolean }) {
  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
      <Card inset="none" className={`overflow-hidden xl:col-span-5 ${opened ? "max-xl:hidden" : ""}`}>{list}</Card>
      <div className={`min-w-0 xl:sticky xl:top-4 xl:col-span-7 ${opened ? "" : "max-xl:hidden"}`}>{detail}</div>
    </div>
  );
}

/** One row of the list: a link that opens it. */
export function ListRow({ href, current, children }: { href: string; current: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={current ? "true" : undefined}
      className={`flex items-start gap-3 px-5 py-4 text-sm transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus sm:px-6 ${current ? "xl:bg-selected-bg max-xl:hover:bg-tile" : "hover:bg-tile"}`}
    >
      {children}
    </Link>
  );
}

export function BackToList({ href, children }: { href: string; children: string }) {
  return (
    <TextLink look="quiet" href={href} className="mb-5 inline-flex items-center gap-2 xl:hidden">
      <SolidGlyph name="arrow-left" className="size-3" />{children}
    </TextLink>
  );
}
