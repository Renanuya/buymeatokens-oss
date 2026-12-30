import { nextSegmentedIndex } from "./segmented";

/**
 * A row of round colour swatches, for picking one. `label` names the group; each option's own label is its tooltip and
 * what screen readers say. `ring` is a hairline for colours that would vanish into the card. `value` is null when none of
 * them is picked.
 */
export function SwatchPicker<T extends string>({ label, value, options, colors, onChange }: {
  label: string;
  value: T | null;
  options: { key: T; label: string; ring?: string }[];
  /** The CSS colour of each option. */
  colors: Record<T, string>;
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap items-center gap-2 @max-2xs:gap-1">
      {options.map((o, i) => (
        <button
          key={o.key}
          type="button"
          role="radio"
          tabIndex={value === o.key || (value === null && i === 0) ? 0 : -1}
          onKeyDown={(event) => {
            if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
            const next = nextSegmentedIndex(i, event.key, options.length);
            if (next === undefined) return;
            event.preventDefault();
            onChange(options[next].key);
            event.currentTarget.parentElement?.querySelectorAll("button")[next]?.focus();
          }}
          aria-checked={value === o.key}
          aria-label={o.label}
          title={o.label}
          onClick={() => onChange(o.key)}
          className={`size-7 @2xs:size-8 rounded-full p-1 ring-2 transition-shadow motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus ${value === o.key ? "ring-selected-edge" : "ring-transparent hover:ring-button-hover-edge"}`}
        >
          <span className={`block size-full rounded-full ${o.ring ?? ""}`} style={{ backgroundColor: colors[o.key] }} />
        </button>
      ))}
    </div>
  );
}
