import Link from "next/link";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { TextLink } from "@/components/ui/text-link";
import type { Heading } from "@/lib/blog";

/** Something to read, as a card: a guide or a creator's article. `children` is the line at its foot. */
export function PostCard({ href, eyebrow, title, description, children }: { href: string; eyebrow?: string; title: string; description: string; children?: ReactNode }) {
  return (
    <Link href={href} className="card card-inset group flex h-full flex-col transition hover:border-ink/25">
      {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
      <h3 className="font-display text-xl font-semibold leading-snug tracking-heading wrap-anywhere group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4">{title}</h3>
      <p className="mt-3 flex-1 text-sm leading-relaxed text-muted wrap-anywhere">{description}</p>
      {children && <p className="mt-5 text-xs font-medium text-muted wrap-anywhere">{children}</p>}
    </Link>
  );
}

/** A titled part of the blog's front page: how much there is, its name, a line about it and its cards. */
export function BlogSection({ id, count, title, line, children }: { id: string; count: string; title: string; line: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-8 border-t border-line pt-8">
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow">{count}</p>
          <h2 id={`${id}-title`} className="mt-3 font-display text-3xl font-semibold tracking-heading">{title}</h2>
        </div>
        <p className="max-w-lg text-balance text-sm leading-relaxed text-muted md:text-right">{line}</p>
      </div>
      <ul className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">{children}</ul>
    </section>
  );
}

/** Short facts with a dot between them. The dot at the start of each line is clipped away, so none is left hanging when they wrap. */
export function DottedLine({ items, className }: { items: ReactNode[]; className: string }) {
  return (
    <div className={`overflow-hidden ${className}`}>
      <p className="-ml-7 flex flex-wrap gap-y-1">
        {items.map((item, i) => (
          <span key={i} className="relative pl-7">
            {i > 0 && <span aria-hidden className="absolute left-0 w-7 text-center">·</span>}
            {item}
          </span>
        ))}
      </p>
    </div>
  );
}

/** The top of something to read: where it is in the blog, its title, a summary and short facts. */
export function PostHeader({ section, title, description, facts }: { section: { href: string; name: string }; title: string; description: string; facts: ReactNode[] }) {
  return (
    <>
      <nav aria-label="Breadcrumb" className="text-note font-medium text-muted">
        <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <li><TextLink look="quiet" href="/blog">Blog</TextLink></li>
          <li aria-hidden>/</li>
          <li><TextLink look="quiet" href={section.href}>{section.name}</TextLink></li>
        </ol>
      </nav>
      <header className="mt-8 max-w-4xl md:mt-12">
        <h1 className="display text-heading wrap-anywhere">{title}</h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted wrap-anywhere md:text-xl">{description}</p>
        <DottedLine className="mt-6 text-note font-medium text-muted" items={facts} />
      </header>
    </>
  );
}

/** The text on the left and its headings on the right; on narrow screens the headings open above the text. `lead` comes before both. */
export function PostBody({ headings, lead, children }: { headings: Heading[]; lead?: ReactNode; children: ReactNode }) {
  const contents = headings.length > 2;
  return (
    <div className="mt-10 grid grid-cols-1 gap-10 border-t border-line pt-10 md:mt-14 lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-16 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 max-w-[720px]">
        {lead}
        {contents && (
          <Card as="details" inset="none" className="mb-10 px-5 py-4 lg:hidden">
            <summary className="cursor-pointer text-sm font-semibold">On this page</summary>
            <ol className="mt-3 space-y-2 text-sm">
              {headings.map((heading) => (
                <li key={heading.id}><a href={`#${heading.id}`} className="text-muted transition wrap-anywhere hover:text-ink">{heading.text}</a></li>
              ))}
            </ol>
          </Card>
        )}
        {children}
      </div>
      {contents && (
        <aside className="hidden lg:block">
          <nav aria-label="On this page" className="sticky top-8">
            <p className="eyebrow">On this page</p>
            <ol className="mt-4 space-y-2.5 border-l border-line text-note leading-snug">
              {headings.map((heading) => (
                <li key={heading.id}>
                  <a href={`#${heading.id}`} className="-ml-px block border-l border-transparent pl-4 text-muted transition wrap-anywhere hover:border-ink hover:text-ink">
                    {heading.text}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </aside>
      )}
    </div>
  );
}
