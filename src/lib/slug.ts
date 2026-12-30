// Apart from blog.ts, which reads files, so that Markdown can also be drawn in the browser.

/** Heading anchors. The Markdown renderer and the table of contents both use this, so they always match. */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "-");
}
