import Link from "next/link";
import type { ComponentProps } from "react";
import { SolidGlyph } from "@/components/glyph";

export type AnchorProps = Omit<ComponentProps<"a">, "href"> & { href: string; scroll?: boolean; prefetch?: boolean };

// Another site, mailto: and tel:, a place on this page, or an API route: nothing for next/link to load or prefetch.
const NOT_A_PAGE = /^([a-z][a-z\d+.-]*:|\/\/|#|\/api\/)/i;

/**
 * next/link for the site's own pages, a plain <a> for everything else. A download or a new tab is a full request
 * either way, so those are plain too: give links to files outside /api (a CSV export) the `download` attribute.
 */
export function Anchor({ href, scroll, prefetch, ...props }: AnchorProps) {
  const download = props.download !== undefined && props.download !== false;
  if (NOT_A_PAGE.test(href) || download || props.target === "_blank") return <a {...props} href={href} />;
  return <Link {...props} href={href} scroll={scroll} prefetch={prefetch} />;
}

const LOOKS = {
  /** Inside a sentence: semibold and underlined. */
  inline: "link-inline",
  /** A small muted link beside the main content. */
  quiet: "link-quiet",
  /** On its own line, like "See the leaderboard": underlined by a border, with room for an icon. */
  arrow: "link-arrow",
} as const;

export type TextLinkLook = keyof typeof LOOKS;

/** A link that reads as text. `className` is for layout only (margin, placement, wrapping). */
export function TextLink({ look, className, ...props }: AnchorProps & { look: TextLinkLook }) {
  return <Anchor className={className ? `${LOOKS[look]} ${className}` : LOOKS[look]} {...props} />;
}

/** The way back to the list a page belongs to, above its title. */
export function BackLink({ href, className = "", children }: { href: string; className?: string; children: string }) {
  return (
    <TextLink look="quiet" href={href} className={`inline-flex items-center gap-2 ${className}`.trimEnd()}>
      <SolidGlyph name="arrow-left" className="size-3" />{children}
    </TextLink>
  );
}

/** A button that reads as a link: "Undo", "Log out", "Try again". Same looks as TextLink; `className` is for layout only. */
export function TextButton({ look, className, ...props }: Omit<ComponentProps<"button">, "type"> & { type: "button" | "submit"; look: TextLinkLook }) {
  const classes = `${LOOKS[look]} cursor-pointer disabled:cursor-not-allowed disabled:opacity-40`;
  return <button className={className ? `${classes} ${className}` : classes} {...props} />;
}
