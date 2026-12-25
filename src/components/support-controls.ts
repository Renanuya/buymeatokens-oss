// Amount tiles and payment-method choices, shared by the live support form and the homepage demo.

/** The demo card is denser than the live form (50 and 60px); only the height differs. Larger text makes a tile taller. */
const TILE_HEIGHT = { compact: "min-h-12.5", regular: "min-h-15" };

/**
 * A bundle, or the custom amount: lilac-soft with an iris edge when picked, like the setup's option tiles. `invalid` is
 * for an amount that can't be paid: the red edge of an invalid field.
 */
export const bundleTile = (size: keyof typeof TILE_HEIGHT, active: boolean, invalid = false) =>
  `${invalid ? "" : `support-card-tile ${active ? "support-card-tile-selected" : ""}`} flex ${TILE_HEIGHT[size]} min-w-0 flex-col items-center justify-center rounded-xl border text-center transition duration-200 ${
    invalid ? "border-danger-edge bg-surface ring-4 ring-danger-ring" : active ? "border-focus bg-lilac-soft ring-4 ring-iris/10" : "border-field-edge bg-surface hover:border-field-hover-edge"
  }`;

/** One payment method in the pill-shaped selector, at least 44px high for touch. */
export const METHOD_CHOICE = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full text-sm font-semibold";

/** A method that can't be picked now: faded like every disabled button, struck through, and no shape of its own. */
export const METHOD_OFF = "cursor-not-allowed text-muted line-through opacity-40";
