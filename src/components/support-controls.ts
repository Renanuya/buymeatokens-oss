// Amount tiles and payment-method choices, shared by the hero, demo, editor and live form.

/** The hero, demo and full form differ only in minimum height. Larger text makes a tile taller. */
const TILE_HEIGHT = { preview: "min-h-10", compact: "min-h-12.5", regular: "min-h-15" };

/**
 * The selected edge is thicker in both themes. `invalid` is
 * for an amount that can't be paid: the red edge of an invalid field.
 */
export const bundleTile = (size: keyof typeof TILE_HEIGHT, active: boolean, invalid = false) =>
  `${invalid ? "" : `support-card-tile ${active ? "support-card-tile-selected" : ""}`} flex ${TILE_HEIGHT[size]} min-w-0 flex-col items-center justify-center rounded-xl border text-center transition duration-200 focus-visible:outline-2 focus-visible:outline-dashed focus-visible:outline-offset-2 focus-visible:outline-focus ${
    invalid ? "border-danger-edge bg-surface ring-4 ring-danger-ring" : active ? "choice-selected" : "border-field-edge bg-surface hover:border-field-hover-edge"
  }`;

/** One payment method in the pill-shaped selector, at least 44px high for touch. */
export const METHOD_CHOICE = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full text-sm font-semibold focus-visible:outline-2 focus-visible:outline-dashed focus-visible:outline-offset-2 focus-visible:outline-focus";

export const METHOD_SELECTED = "bg-selected-bg text-ink inset-ring-2 inset-ring-selected-edge";

/** Keep unavailable methods legible. The strike and lack of a selected background signal their state. */
export const METHOD_OFF = "cursor-not-allowed text-muted line-through";
