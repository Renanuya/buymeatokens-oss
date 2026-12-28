// The text on a creator's link preview card (src/app/[username]/opengraph-image.tsx), kept pure so it can be tested.

import { TEST_MARK } from "./badge-options";
import { formatTokens, oneLine } from "./format";

/** The creator's name at a size that fits one line of the card: long names get smaller, very long ones are cut. */
export function cardName(name: string): { text: string; size: number } {
  const text = oneLine(name, 32) || "A creator";
  const length = Array.from(text).length;
  const size = length <= 12 ? 84 : length <= 18 ? 72 : length <= 24 ? 60 : 52;
  return { text, size };
}

/**
 * Markdown down to plain words: links keep their text, images, HTML tags and formatting marks go. A mark is only removed
 * where it formats something, so "pg_stat_viewer", "x86_64", "~5 MB" and "< 20 ms" stay as the creator wrote them.
 */
export function plainText(markdown: string): string {
  // Code is set aside first: what looks like a mark or a tag inside it is text.
  const code: string[] = [];
  return markdown
    .replace(/\uE000/g, "")
    .replace(/`([^`\n]+)`/g, (_, text: string) => `\uE000${code.push(text) - 1}\uE000`)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<(https?:\/\/[^\s>]+)>/gi, "$1")
    .replace(/<(?:\/?[a-z][\w-]*(?:\s+[a-z_:][^>]*)?\s*\/?|!--[^>]*--)>/gi, " ")
    .replace(/^\s*(?:#{1,6}|>|[-*+]|\d+\.)\s+/gm, "")
    .replace(/^\s*\|.*$/gm, (row) => row.replace(/\|/g, " "))
    .replace(/\*\*(?=\S)([^\n]*?\S)\*\*/g, "$1")
    .replace(/\*(?=[^\s*])([^\n]*?[^\s*])\*/g, "$1")
    .replace(/~~(?=\S)([^\n]*?\S)~~/g, "$1")
    // Underscores format only whole words, so a name that has them inside keeps them.
    .replace(/(?<![\p{L}\p{N}_])(__?)(?=[^\s_])([^\n]*?[^\s_])\1(?![\p{L}\p{N}_])/gu, "$2")
    .replace(/`/g, "")
    .replace(/\uE000(\d+)\uE000/g, (_, index: string) => code[Number(index)] ?? "");
}

/**
 * One line of at most `max` characters that ends cleanly: at the end of a sentence when one is near the limit
 * ("…designed for the AI era."), else on a whole word with "…", never mid-word ("…era. I bu…"). A single word longer
 * than most of the line is cut where it must be.
 */
export function wordCut(text: string, max: number): string {
  const line = oneLine(text, Number.MAX_SAFE_INTEGER);
  const chars = Array.from(line);
  if (chars.length <= max) return line;
  const head = chars.slice(0, max).join("");
  const sentence = [...head.matchAll(/[.!?](?=\s)/g)].at(-1);
  if (sentence?.index !== undefined && sentence.index + 1 >= max * 0.6) return head.slice(0, sentence.index + 1);
  const space = head.lastIndexOf(" ");
  const cut = space >= max * 0.6 ? head.slice(0, space) : chars.slice(0, max - 1).join("");
  return `${cut.replace(/[\s,;:.\-–—]+$/, "")}…`;
}

/** Up to two lines under the name: what they're building, and the start of their description. */
export function cardLines(creator: { projectName: string | null; bio: string }): string[] {
  const project = creator.projectName ? wordCut(`Building ${creator.projectName}`, 48) : "";
  const bio = wordCut(plainText(creator.bio), project ? 96 : 110);
  return [project, bio].filter(Boolean);
}

/** The bottom-left of the card: the goal's progress, or the totals, or an invitation. */
export type CardStats =
  | { kind: "goal"; label: string; percent: number }
  | { kind: "totals"; label: string }
  | { kind: "first"; label: string };

export function cardStats(input: {
  units: number;
  /** Null when the creator hides the count: then nothing says how many there are, or that there are none. */
  supporters: number | null;
  goal: { units: number; reached: number } | null;
  /** The numbers are test support; they are marked, as on the badge. */
  test?: boolean;
}): CardStats {
  const mark = input.test ? TEST_MARK : "";
  if (input.goal && input.goal.units > 0) {
    const percent = Math.max(0, Math.min(100, Math.round((input.goal.reached / input.goal.units) * 100)));
    return { kind: "goal", label: `${mark}${formatTokens(input.goal.reached)} of ${formatTokens(input.goal.units)} tokens`, percent };
  }
  if (input.units > 0) {
    if (input.supporters === null) return { kind: "totals", label: `${mark}${formatTokens(input.units)} tokens received` };
    const people = input.supporters === 1 ? "1 supporter" : `${input.supporters.toLocaleString("en-US")} supporters`;
    return { kind: "totals", label: `${mark}${formatTokens(input.units)} tokens from ${people}` };
  }
  return { kind: "first", label: input.supporters === null ? "Help pay for my AI tokens" : "Be the first to buy me AI tokens" };
}
