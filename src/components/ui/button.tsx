import type { ComponentProps } from "react";
import { Anchor, type AnchorProps } from "./text-link";

const LOOKS = {
  /** The one main action. */
  primary: "btn-dark",
  /** The main action where money or a photo is involved: iris. */
  brand: "btn-iris",
  /** Everything beside the main action. */
  secondary: "btn-line",
  /** Cancel, undo: no edge until hovered. */
  ghost: "btn-ghost",
  /** Can't be undone. */
  danger: "btn-danger",
  /** White on a card that is dark in both themes; .preview-light keeps it white in the dark theme. */
  "on-dark": "preview-light btn-on-dark",
} as const;

/** Heights: xs 32px, sm 40, md 44 (beside a field), lg 48, xl 52 (the main button of a page). */
const SIZES = { xs: "btn-xs", sm: "btn-sm", md: "btn-md", lg: "btn-lg", xl: "btn-xl" } as const;

export type ButtonLook = keyof typeof LOOKS;
export type ButtonSize = keyof typeof SIZES;

/** The classes alone, for an element <Button> can't render, such as a <span> inside a card that is itself a link. */
export function buttonClass(look: ButtonLook, size: ButtonSize = "lg") {
  return `${LOOKS[look]} ${SIZES[size]}`;
}

type ButtonProps = { look: ButtonLook; size?: ButtonSize } & (
  | AnchorProps
  // A <button> without a type submits its form, so the type is always written out.
  | (Omit<ComponentProps<"button">, "type"> & { type: "button" | "submit"; href?: undefined })
);

/**
 * The site's button. With `href` it is a link (see Anchor for which kind), without it a <button>.
 * `className` is for layout only (margin, width, placement, order) and for `group`, when an icon inside moves on hover.
 */
export function Button({ look, size, className, ...props }: ButtonProps) {
  const classes = className ? `${buttonClass(look, size)} ${className}` : buttonClass(look, size);
  return props.href === undefined ? <button className={classes} {...props} /> : <Anchor className={classes} {...props} />;
}
