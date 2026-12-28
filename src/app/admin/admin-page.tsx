import type { ReactNode } from "react";
import Link from "next/link";

/**
 * One admin screen: its title with a line under it and what it can do on the right, then the content. `flush` is for a
 * table that runs edge to edge.
 */
export function AdminPage({ title, line, actions, flush = false, children }: {
  title: string; line?: ReactNode; actions?: ReactNode; flush?: boolean; children: ReactNode;
}) {
  return (
    <main className={flush ? "min-h-dvh bg-surface pt-5 lg:pt-6" : "mx-auto max-w-7xl space-y-5 px-4 py-5 lg:px-8 lg:py-6"}>
      <div className={`flex flex-wrap items-center justify-between gap-x-6 gap-y-3 ${flush ? "px-4 lg:px-8" : ""}`}>
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold leading-tight tracking-heading">{title}</h1>
          {line && <p className="mt-1 text-sm leading-relaxed text-muted">{line}</p>}
        </div>
        {actions}
      </div>
      {children}
    </main>
  );
}

/** Views of a table, each with its own address and how much is in it. The row scrolls sideways when it doesn't fit. */
export function ViewTabs({ label, items }: { label: string; items: { href: string; label: string; count: number; current: boolean }[] }) {
  return (
    <nav aria-label={label} className="mt-4 overflow-x-auto border-b border-line px-1 lg:px-5">
      <div className="flex w-max">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={item.current ? "page" : undefined}
            className={`flex min-h-11 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus ${item.current ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"}`}
          >
            {item.label} <span className="tabular-nums text-muted">{item.count.toLocaleString("en-US")}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
