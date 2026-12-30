import type { ComponentProps, ReactNode } from "react";
import { Spinner } from "@/components/glyph";
import { Anchor, type AnchorProps } from "./text-link";

const LOOKS = {
  /** The one main action. */
  primary: "btn-dark",
  /** The main action where money or a photo is involved: iris, and white in the dark theme. */
  brand: "btn-iris",
  /** Everything beside the main action. */
  secondary: "btn-line",
  /** Cancel, undo: no edge until hovered. */
  ghost: "btn-ghost",
  /** Can't be undone. */
  danger: "btn-danger",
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

/**
 * What a button says while it works: the spinner and a few words. It is one piece, so a button that spreads its text and
 * icon apart keeps these two together. Set `disabled` and `aria-busy` on the button too.
 */
export function Working({ size = "lg", children }: { size?: ButtonSize; children: ReactNode }) {
  return (
    <span className="inline-flex items-center justify-center gap-2">
      <Spinner className={size === "xs" ? "size-3" : "size-4"} />
      {children}
    </span>
  );
}
