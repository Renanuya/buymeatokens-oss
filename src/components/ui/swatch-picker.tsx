/**
 * A row of round colour swatches, for picking one. `label` names the group; each option's own label is its tooltip and
 * what screen readers say. `ring` is a hairline for colours that would vanish into the card.
 */
export function SwatchPicker<T extends string>({ label, value, options, colors, onChange }: {
  label: string;
  value: T;
  options: { key: T; label: string; ring?: string }[];
  /** The CSS colour of each option. */
  colors: Record<T, string>;
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap items-center gap-2 max-xs:gap-1">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role="radio"
          aria-checked={value === o.key}
          aria-label={o.label}
          title={o.label}
          onClick={() => onChange(o.key)}
          className={`size-7 rounded-full p-[3px] ring-2 transition ${value === o.key ? "ring-iris" : "ring-transparent hover:ring-ink/15"}`}
        >
          <span className={`block size-full rounded-full ${o.ring ?? ""}`} style={{ backgroundColor: colors[o.key] }} />
        </button>
      ))}
    </div>
  );
}
