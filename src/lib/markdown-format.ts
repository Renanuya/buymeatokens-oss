import type { SolidGlyphName } from "@/components/glyph";

/** A formatting button: what it puts around the selection (`before` and `after`), or in front of each line (`line`). */
export type MarkdownTool = {
  name: string;
  icon: SolidGlyphName;
  sample: string;
  shortcut?: string;
} & ({ before: string; after: string; line?: undefined } | { line: "heading" | "bullet" | "numbered" });

const BOLD: MarkdownTool = { name: "Bold", icon: "bold", before: "**", after: "**", sample: "bold text", shortcut: "b" };
const ITALIC: MarkdownTool = { name: "Italic", icon: "italic", before: "_", after: "_", sample: "italic text", shortcut: "i" };
const LINK: MarkdownTool = { name: "Link", icon: "link", before: "[", after: "](https://)", sample: "link text", shortcut: "k" };
const BULLETS: MarkdownTool = { name: "Bulleted list", icon: "list", line: "bullet", sample: "List item" };
const NUMBERS: MarkdownTool = { name: "Numbered list", icon: "list-ordered", line: "numbered", sample: "First item" };
const CODE: MarkdownTool = { name: "Code", icon: "code", before: "`", after: "`", sample: "code" };
const HEADING: MarkdownTool = { name: "Heading", icon: "heading", line: "heading", sample: "Heading" };

/** In groups, with a thin line between them. */
export const PROFILE_TOOLS = [[BOLD, ITALIC], [LINK], [BULLETS, NUMBERS, CODE]];
export const ARTICLE_TOOLS = [[HEADING, BOLD, ITALIC], [LINK], [BULLETS, NUMBERS, CODE]];

const PREFIX = { heading: /^#{1,6} /, bullet: /^[-*] /, numbered: /^\d+\. / };

/** What a button changes: `text` replaces `from` to `to`, then `select` is selected. Pressed again, it undoes itself. */
export function markdownEdit(value: string, start: number, end: number, tool: MarkdownTool) {
  if (tool.line) {
    const { line } = tool;
    const from = value.lastIndexOf("\n", start - 1) + 1;
    const next = value.indexOf("\n", end);
    const to = next < 0 ? value.length : next;
    const lines = (value.slice(from, to) || tool.sample).split("\n");
    const on = lines.every((text) => PREFIX[line].test(text));
    const text = lines
      .map((text, i) => {
        const bare = text.replace(PREFIX[line], "");
        return on ? bare : `${line === "heading" ? "##" : line === "numbered" ? `${i + 1}.` : "-"} ${bare}`;
      })
      .join("\n");
    return { from, to, text, select: [from, from + text.length] as const };
  }
  const selected = value.slice(start, end);
  // Several lines of code, or code on a line of its own, are a block.
  const alone = start === end && /(^|\n)$/.test(value.slice(0, start)) && /^(\n|$)/.test(value.slice(end));
  const block = tool === CODE && (selected.includes("\n") || alone);
  const before = block ? "```\n" : tool.before;
  const after = block ? "\n```" : tool.after;
  if (selected && value.slice(0, start).endsWith(before) && value.startsWith(after, end)) {
    const from = start - before.length;
    return { from, to: end + after.length, text: selected, select: [from, from + selected.length] as const };
  }
  const inner = selected || tool.sample;
  const at = start + before.length;
  return { from: start, to: end, text: before + inner + after, select: [at, at + inner.length] as const };
}
