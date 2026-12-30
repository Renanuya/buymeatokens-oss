import Link from "next/link";
import type { ReactNode } from "react";
import { SolidGlyph } from "@/components/glyph";
import { Heading } from "@/components/ui/heading";
import { TextLink } from "@/components/ui/text-link";
import type { Heading as PostHeading } from "@/lib/blog";

/** Something to read, as a card. `children` is the line at its foot. */
export function PostCard({ href, eyebrow, title, description, children }: { href: string; eyebrow?: string; title: string; description: string; children?: ReactNode }) {
  return (
    <Link href={href} className="card card-inset group flex h-full flex-col transition hover:border-button-hover-edge">
      {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
      <Heading as="h3" size="card" className="wrap-anywhere group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4">{title}</Heading>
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
          <Heading size="section" id={`${id}-title`} className="mt-3">{title}</Heading>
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
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-prose wrap-anywhere md:text-xl">{description}</p>
        <DottedLine className="mt-6 text-note font-medium text-muted" items={facts} />
      </header>
    </>
  );
}

/**
 * The text on the left and its headings on the right; on narrow screens the headings open above the text. `lead` comes
 * before both. The two lists look like those of the legal pages (legal-contents.tsx).
 */
export function PostBody({ headings, lead, children }: { headings: PostHeading[]; lead?: ReactNode; children: ReactNode }) {
  const contents = headings.length > 2;
  return (
    <div className="mt-10 grid grid-cols-1 gap-10 border-t border-line pt-10 md:mt-14 lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-16 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 max-w-[720px]">
        {lead}
        {contents && (
          <details className="group mb-10 border-y border-line lg:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-3.5 text-sm font-semibold [&::-webkit-details-marker]:hidden">
              On this page
              <SolidGlyph name="plus" className="size-4 shrink-0 text-muted transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none" />
            </summary>
            <ol className="pb-3 text-sm">
              {headings.map((heading) => (
                <li key={heading.id}><a href={`#${heading.id}`} className="block py-2 text-muted transition wrap-anywhere hover:text-ink">{heading.text}</a></li>
              ))}
            </ol>
          </details>
        )}
        {children}
      </div>
      {contents && (
        <aside className="hidden lg:block">
          <nav aria-label="On this page" className="sticky top-8 max-h-[calc(100dvh-4rem)] overflow-y-auto">
            <p className="text-sm font-semibold">On this page</p>
            <ol className="mt-3 border-l border-line text-sm leading-snug">
              {headings.map((heading) => (
                <li key={heading.id}>
                  <a href={`#${heading.id}`} className="-ml-px block border-l-2 border-transparent py-1.5 pl-4 text-muted transition-colors wrap-anywhere hover:text-ink">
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
