import type { ComponentProps } from "react";

const SIZES = {
  /** A part of a page: 24px on phones, 28px from sm. */
  section: "text-2xl leading-tight sm:text-title",
  /** A card or a dialog: 20px. */
  card: "text-xl leading-tight",
} as const;

/** The classes alone, for a heading that has to stay another component. */
export const headingClass = (size: keyof typeof SIZES) => `font-display font-semibold tracking-heading ${SIZES[size]}`;

/**
 * The title of a part of a page or of a card. For the page's own title use PageTitle or CompactTitle; for a card with
 * something beside its title, CardHead. `className` is for layout only.
 */
export function Heading({ as: Tag = "h2", size, className, ...props }: ComponentProps<"h2"> & { as?: "h1" | "h2" | "h3" | "p"; size: keyof typeof SIZES }) {
  return <Tag className={className ? `${headingClass(size)} ${className}` : headingClass(size)} {...props} />;
}
