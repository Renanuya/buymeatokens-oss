import type { ComponentProps } from "react";
import { Anchor, type AnchorProps } from "./text-link";

const SIZES = { sm: "size-8", md: "size-9", lg: "size-10", xl: "size-11" } as const;
const SHAPES = { square: "rounded-lg", round: "rounded-full" } as const;
const TONES = {
  /** No edge until hovered: close, dismiss, remove. */
  plain: "text-muted not-disabled:hover:bg-tile not-disabled:hover:text-ink",
  /** The same on a gray box, such as a link field, where a tile has the box's own colour. */
  inset: "text-muted not-disabled:hover:bg-tile-active not-disabled:hover:text-ink",
  /** Stands on its own, beside a field or a button. */
  outline: "border border-button-edge bg-surface text-ink not-disabled:hover:border-button-hover-edge",
} as const;

export type IconButtonLook = { size?: keyof typeof SIZES; shape?: keyof typeof SHAPES; tone?: keyof typeof TONES };

/** The classes alone, for ui/copy-button. */
export const iconButtonClass = ({ size = "md", shape = "square", tone = "plain" }: IconButtonLook) =>
  `grid ${SIZES[size]} shrink-0 place-items-center ${SHAPES[shape]} ${TONES[tone]} transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-40`;

type IconButtonProps = { label: string } & IconButtonLook &
  ((Omit<AnchorProps, "aria-label">) | (Omit<ComponentProps<"button">, "aria-label"> & { href?: undefined }));

/**
 * A button that is only an icon, or with `href` a link. `label` is what screen readers say; add `title` for a tooltip.
 * Sizes: sm 32px, md 36, lg 40, xl 44 (beside a field or a button of that height). The icon inside is 16px, or 20px in
 * xl. `className` is for layout only (margin, placement).
 */
export function IconButton({ label, size, shape, tone, className, ...props }: IconButtonProps) {
  const classes = `${iconButtonClass({ size, shape, tone })}${className ? ` ${className}` : ""}`;
  if (props.href !== undefined) return <Anchor aria-label={label} className={classes} {...props} />;
  return <button type="button" aria-label={label} className={classes} {...props} />;
}
