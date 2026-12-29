import type { ReactNode } from "react";

/** A stand-alone section name or a headline with an eyebrow, followed by its introduction. */
export function PageTitle({ eyebrow, title, children }: { eyebrow?: string; title: ReactNode; children?: ReactNode }) {
  return (
    <div>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1 className={eyebrow ? "display mt-4 text-heading" : "display text-4xl md:text-5xl big-text:text-2xl"}>{title}</h1>
      {children && (
        <div className={eyebrow ? "mt-4 max-w-2xl leading-relaxed text-ink/75" : "mt-3 max-w-2xl text-base leading-6 text-muted"}>
          {children}
        </div>
      )}
    </div>
  );
}

/** The title of a narrow dashboard page (Payments, Articles, Account), with one line under it. */
export function CompactTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div>
      <h1 className="font-display text-title font-semibold leading-tight tracking-heading">{title}</h1>
      {children && <div className="mt-1 text-lead text-muted">{children}</div>}
    </div>
  );
}

/** Common reading width and control position for the roadmap, project directory and leaderboard. */
export function BrowsePage({ title, description, children }: { title: string; description: ReactNode; children: ReactNode }) {
  return (
    <main className="browse-page wrap flex-1 py-9 sm:py-12 lg:py-16 big-text:px-2">
      <div className="mx-auto max-w-5xl">
        <PageTitle title={title}>{description}</PageTitle>
        <div className="mt-6 sm:mt-8">{children}</div>
      </div>
    </main>
  );
}
