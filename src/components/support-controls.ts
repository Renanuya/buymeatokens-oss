// Amount tiles and payment-method choices, shared by the hero, demo, editor and live form.

/** The hero, demo and full form differ only in minimum height. Larger text makes a tile taller. */
const TILE_HEIGHT = { preview: "min-h-10", compact: "min-h-12.5", regular: "min-h-15" };

/**
 * Selected bundles have an iris edge in light mode and a white edge in dark mode. `invalid` is
 * for an amount that can't be paid: the red edge of an invalid field.
 */
export const bundleTile = (size: keyof typeof TILE_HEIGHT, active: boolean, invalid = false) =>
  `${invalid ? "" : `support-card-tile ${active ? "support-card-tile-selected" : ""}`} flex ${TILE_HEIGHT[size]} min-w-0 flex-col items-center justify-center rounded-xl border text-center transition duration-200 ${
    invalid ? "border-danger-edge bg-surface ring-4 ring-danger-ring" : active ? "border-focus bg-lilac-soft ring-4 ring-focus/10" : "border-field-edge bg-surface hover:border-field-hover-edge"
  }`;

/** One payment method in the pill-shaped selector, at least 44px high for touch. */
export const METHOD_CHOICE = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full text-sm font-semibold";

export const METHOD_SELECTED = "support-card-method-selected bg-raised text-ink shadow-raised inset-ring-1 inset-ring-active-tab-edge";

/** Keep unavailable methods legible. The strike and lack of a selected background signal their state. */
export const METHOD_OFF = "cursor-not-allowed text-muted line-through";
