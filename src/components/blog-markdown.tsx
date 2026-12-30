import Link from "next/link";
import type { ReactNode } from "react";
import { isValidElement } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { slugify } from "@/lib/slug";
import { CopyIconButton } from "./ui/copy-button";

/** The plain text inside rendered Markdown children, for heading anchors. */
export function textOf(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

/**
 * Renders a blog post. Raw HTML and pictures in the Markdown are ignored. `byCreator` is for articles we didn't write:
 * their links pass no ranking to other sites, always open in a new tab and are never prefetched. `compact` is for
 * a text inside a card.
 */
export function BlogMarkdown({ children, byCreator = false, compact = false }: { children: string; byCreator?: boolean; compact?: boolean }) {
  return (
    <div className={compact ? "blog-prose blog-prose-compact" : "blog-prose"}>
      <Markdown
        skipHtml
        remarkPlugins={[remarkGfm]}
        components={{
          // The page owns the only h1, so Markdown "#" headings are not used in posts.
          h1: ({ children }) => <h2 id={slugify(textOf(children))}>{children}</h2>,
          h2: ({ children }) => <h2 id={slugify(textOf(children))}>{children}</h2>,
          h3: ({ children }) => <h3 id={slugify(textOf(children))}>{children}</h3>,
          a: ({ href, children }) => {
            if (!href) return <span>{children}</span>;
            if (byCreator && !href.startsWith("#")) return <a href={href} target="_blank" rel="nofollow ugc noopener noreferrer">{children}</a>;
            if (href.startsWith("/") || href.startsWith("#")) return <Link href={href}>{children}</Link>;
            return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
          },
          table: ({ children }) => (
            <div className="blog-table">
              <table>{children}</table>
            </div>
          ),
          pre: ({ children }) => (
            <div className="blog-code">
              <pre>{children}</pre>
              {/* The code box is dark in both themes. */}
              <span className="on-night m-2.5 flex">
                <CopyIconButton value={textOf(children).replace(/\n$/, "")} label="Copy code" size="sm" tone="plain" />
              </span>
            </div>
          ),
          img: ({ alt }) => <span>{alt}</span>,
        }}
      >
        {children}
      </Markdown>
    </div>
  );
}
