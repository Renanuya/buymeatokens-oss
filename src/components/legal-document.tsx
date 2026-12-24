import Link from "next/link";
import type { ReactNode } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { slugify, stripInlineMarkdown } from "@/lib/blog";
import { LEGAL_LINKS, legalCopy } from "@/lib/legal/copy";
import type { LegalDocument } from "@/lib/legal/documents";
import { textOf } from "./blog-markdown";
import { LegalContents, type LegalSection } from "./legal-contents";
import styles from "./legal-document.module.css";
import { LegalSectionLink } from "./legal-section-link";
import { PageTitle } from "./page-title";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";
import { TabLinks } from "./ui/tab-links";

type HastNode = { type: string; tagName?: string; value?: string; properties?: Record<string, unknown>; children?: HastNode[] };

const TABLE_ROLES: Record<string, string> = { table: "table", thead: "rowgroup", tbody: "rowgroup", tr: "row", th: "columnheader", td: "cell" };

/**
 * Tells every table cell the name of its column (data-label), which a phone shows because it stacks the rows. The
 * roles keep it a table for screen readers there: `display: block` can take the built-in ones away.
 */
function rehypeTableLabels() {
  const textIn = (node: HastNode): string => node.value ?? (node.children ?? []).map(textIn).join("");
  const visit = (node: HastNode, columns: string[]) => {
    if (node.tagName === "table") columns = [];
    const role = node.tagName && TABLE_ROLES[node.tagName];
    if (role) node.properties = { ...node.properties, role };
    if (node.tagName === "th") columns.push(textIn(node));
    if (node.tagName === "tr") {
      node.children?.filter((cell) => cell.tagName === "td").forEach((cell, i) => {
        cell.properties = { ...cell.properties, dataLabel: columns[i] };
      });
    }
    node.children?.forEach((child) => visit(child, columns));
  };
  return (tree: HastNode) => visit(tree, []);
}

/** A section's heading on a legal page, with a link to it. Its id is the same as in the contents list. */
export function LegalHeading({ children }: { children: ReactNode }) {
  const text = textOf(children);
  const id = slugify(text);
  return (
    <div className={styles.heading}>
      <h2 id={id}>{children}</h2>
      <LegalSectionLink id={id} text={text} />
    </div>
  );
}

/** The text column of a legal page. */
export function LegalProse({ children }: { children: ReactNode }) {
  return <div className={`legal-prose ${styles.prose}`}>{children}</div>;
}

function PlainProse({ children }: { children: ReactNode }) {
  return <div className="legal-prose">{children}</div>;
}

/**
 * Renders a legal text exactly as written: its own "#" title, numbered "##" sections, lists and tables. The consent
 * dialog shows it like this; `page` adds the links to each section and the phone layout of tables.
 */
export function LegalMarkdown({ children, newTabLinks = false, page = false }: { children: string; newTabLinks?: boolean; page?: boolean }) {
  const Prose = page ? LegalProse : PlainProse;
  return (
    <Prose>
      <Markdown
        skipHtml
        remarkPlugins={[remarkGfm]}
        rehypePlugins={page ? [rehypeTableLabels] : []}
        components={{
          h1: ({ children }) => <h1 className="display text-heading">{children}</h1>,
          h2: ({ children }) => page ? <LegalHeading>{children}</LegalHeading> : <h2 id={slugify(textOf(children))}>{children}</h2>,
          h3: ({ children }) => <h3 id={slugify(textOf(children))}>{children}</h3>,
          a: ({ href, children }) => {
            if (!href) return <span>{children}</span>;
            if (newTabLinks && !href.startsWith("#")) return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
            if (href.startsWith("/") || href.startsWith("#")) return <Link href={href}>{children}</Link>;
            return <a href={href} rel="noopener noreferrer">{children}</a>;
          },
          table: ({ children }) => (
            <div className="legal-table">
              <table role={page ? "table" : undefined}>{children}</table>
            </div>
          ),
          img: ({ alt }) => <span>{alt}</span>,
        }}
      >
        {children}
      </Markdown>
    </Prose>
  );
}

/**
 * The shared frame of /terms, /privacy and /faq/taxes: tabs between the three, the title, a contents list beside the
 * text (above it on a phone) and the site's header and footer. Printing leaves only the title and the text.
 */
export function LegalPage({ current, title, version, sections, children }: {
  current: (typeof LEGAL_LINKS)[number]["href"];
  title: string;
  version?: string;
  sections: string[];
  children: ReactNode;
}) {
  const { links } = legalCopy();
  const contents: LegalSection[] = sections.map((text) => ({ id: slugify(text), text }));
  return (
    <>
      <SiteHeader />
      <main className="wrap py-10 md:py-16">
        <article className={`mx-auto max-w-xl lg:max-w-4xl ${styles.page}`}>
          <TabLinks
            label="Legal pages"
            items={LEGAL_LINKS.map((link) => ({ href: link.href, label: links[link.key], current: link.href === current }))}
            className="mb-8 print:hidden md:mb-10"
          />
          <header className={styles.header}>
            <PageTitle eyebrow={version ? `Legal · Version ${version}` : "Legal"} title={title} />
          </header>
          <div className={`mt-8 lg:grid lg:grid-cols-[minmax(0,36rem)_minmax(0,1fr)] lg:gap-x-20 ${styles.body}`}>
            <div className="mb-8 print:hidden lg:col-start-2 lg:row-start-1 lg:mb-0">
              <LegalContents sections={contents} />
            </div>
            <div className="min-w-0 lg:col-start-1 lg:row-start-1">{children}</div>
          </div>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}

/** What a page needs from a legal text: its sections for the contents list, and the text without the "#" title. */
export function legalPageParts(doc: LegalDocument): { sections: string[]; body: string } {
  return {
    sections: [...doc.markdown.matchAll(/^##[ \t]+(.+?)[ \t]*\r?$/gm)].map((match) => stripInlineMarkdown(match[1])),
    body: doc.markdown.replace(/^#[ \t]+.+\r?\n/m, ""),
  };
}
