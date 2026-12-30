// Amount tiles and payment-method choices, shared by the hero, demo, editor and live form.

import { MAX_SUPPORT_UNITS } from "@/lib/pricing";
import { choiceClass } from "./ui/field";

/** One more digit than the largest amount has, so a number that is too big can still be typed and gets its error. */
export const CUSTOM_DIGITS = String(MAX_SUPPORT_UNITS).length + 1;

/** The hero, demo and full form differ only in minimum height. Larger text makes a tile taller. */
const TILE_HEIGHT = { preview: "min-h-10", compact: "min-h-12.5", regular: "min-h-15" };

/** A tile someone types in gets a field's ring while they do. */
const TYPING = "has-[input:focus]:border-focus has-[input:focus]:ring-4 has-[input:focus]:ring-focus/15";
const TYPING_INVALID = "rounded-xl border border-danger-edge bg-surface transition has-[input:focus]:border-danger-focus has-[input:focus]:ring-4 has-[input:focus]:ring-danger-ring";

/**
 * The selected edge is thicker in both themes. `invalid` is
 * for an amount that can't be paid: the red edge of an invalid field.
 */
export const bundleTile = (size: keyof typeof TILE_HEIGHT, active: boolean, invalid = false) =>
  `${invalid ? "" : `support-card-tile ${active ? "support-card-tile-selected" : ""}`} flex ${TILE_HEIGHT[size]} min-w-0 flex-col items-center justify-center text-center duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
    invalid ? TYPING_INVALID : `${choiceClass(active)} ${TYPING}`
  }`;

/** One payment method in the pill-shaped selector, at least 44px high for touch. */
export const METHOD_CHOICE = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

export const METHOD_SELECTED = "choice-selected border text-selected-text";

/** Keep unavailable methods legible. The strike and lack of a selected background signal their state. */
export const METHOD_OFF = "cursor-not-allowed text-muted line-through";
