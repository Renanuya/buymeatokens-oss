import type { ReactNode } from "react";

/** One admin screen: a compact title with a line under it, then the content. */
export function AdminPage({ title, line, children }: { title: string; line?: ReactNode; children: ReactNode }) {
  return (
    <main className="wrap max-w-6xl space-y-8 py-8 md:py-10">
      <div>
        <h1 className="font-display text-title font-semibold leading-tight tracking-heading">{title}</h1>
        {line && <p className="mt-1 text-sm leading-relaxed text-muted">{line}</p>}
      </div>
      {children}
    </main>
  );
}
