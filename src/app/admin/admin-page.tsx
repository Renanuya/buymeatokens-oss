import type { ReactNode } from "react";
import { PageTitle } from "@/components/page-title";
import { TabLinks } from "@/components/ui/tab-links";

/** One admin screen, as wide as the dashboard: its title with a line under it, what it can do on the right, then the content. */
export function AdminPage({ title, line, actions, children }: { title: ReactNode; line?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <main className="wrap space-y-4 py-8 md:py-10">
      <div className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <PageTitle title={title}>{line}</PageTitle>
        {actions && <div className="shrink-0">{actions}</div>}
      </div>
      {children}
    </main>
  );
}

/**
 * Views of a list, each with its own address and how much is in it. The row scrolls sideways when it doesn't fit. Pass
 * `className="max-sm:hidden"` for more views than a phone can show, and offer them in the list's form there.
 */
export function ViewTabs({ label, className = "", items }: { label: string; className?: string; items: { href: string; label: string; count: number; current: boolean }[] }) {
  return (
    <div className={`overflow-x-auto overflow-y-hidden ${className}`.trimEnd()}>
      <TabLinks
        label={label}
        variant="section"
        scroll={false}
        className="w-max min-w-full"
        items={items.map(({ href, label: name, current, count }) => ({ href, current, label: `${name} (${count.toLocaleString("en-US")})` }))}
      />
    </div>
  );
}

/** A filter below the views, one press each, with how much every choice would show. It wraps on phones. */
export function FilterTabs({ label, items }: { label: string; items: { href: string; label: string; count: number; current: boolean }[] }) {
  return (
    <TabLinks label={label} scroll={false} items={items.map(({ href, label: name, current, count }) => ({ href, current, label: `${name} (${count.toLocaleString("en-US")})` }))} />
  );
}
