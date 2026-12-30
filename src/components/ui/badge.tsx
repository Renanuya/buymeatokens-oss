import type { ComponentProps } from "react";
import { SolidGlyph, type SolidGlyphName } from "@/components/glyph";
import { Anchor } from "./text-link";

const TONES = {
  /** The holographic foil of early supporters (globals.css). */
  foil: "early-supporter-badge",
  /** The night pill of contributors (globals.css). */
  night: "contributor-badge",
  lilac: "bg-lilac text-ink",
} as const;

/**
 * Something a creator earned, beside their name: an icon as tall as the text (12px) and one or two words, 26px high.
 * With `href` it is a link. For a plain label or a number, use Pill.
 */
export function Badge({
  tone,
  icon,
  href,
  children,
  ...props
}: Pick<ComponentProps<"span">, "title"> & { tone: keyof typeof TONES; icon: SolidGlyphName; href?: string; children: string }) {
  const className = `inline-flex items-center gap-1.5 rounded-full border border-transparent px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${TONES[tone]}`;
  const content = (
    <>
      <SolidGlyph name={icon} className="size-3 shrink-0" />
      <span>{children}</span>
    </>
  );
  return href ? <Anchor href={href} className={className} {...props}>{content}</Anchor> : <span className={className} {...props}>{content}</span>;
}
