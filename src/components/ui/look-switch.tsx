import { SolidGlyph } from "@/components/glyph";
import { TRACK } from "./tab-links";

/** The two options of a light/dark switch. */
const LOOKS = [
  { look: "light", icon: "sun" },
  { look: "dark", icon: "moon" },
] as const;

export type Look = (typeof LOOKS)[number]["look"];

/**
 * Light or dark, as a sun and a moon with the current one filled. `labels` say what each does, for the tooltip and
 * screen readers. Leave `value` null while the current look isn't known yet: with `fromTheme` CSS then marks the one the
 * page has, so it is right before JavaScript runs.
 */
export function LookSwitch({ label, labels, name, value, fromTheme = false, onChange }: {
  label: string;
  labels: Record<Look, string>;
  /** The name of the radio group, unique on the page. */
  name: string;
  value: Look | null;
  fromTheme?: boolean;
  onChange: (look: Look) => void;
}) {
  const picked = "bg-action text-on-action shadow-raised";
  const quiet = "text-muted hover:text-ink";
  const themed = {
    light: "bg-action text-on-action shadow-raised dark-theme:bg-transparent dark-theme:text-muted dark-theme:shadow-none dark-theme:hover:text-ink",
    dark: "text-muted hover:text-ink dark-theme:bg-action dark-theme:text-on-action dark-theme:shadow-raised dark-theme:hover:text-on-action",
  };
  return (
    <div role="radiogroup" aria-label={label} className={`flex w-fit shrink-0 rounded-full ${TRACK}`}>
      {LOOKS.map(({ look, icon }) => (
        <label
          key={look}
          title={labels[look]}
          className={`grid size-8 cursor-pointer place-items-center rounded-full transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus ${
            fromTheme ? themed[look] : value === look ? picked : quiet
          }`}
        >
          <input type="radio" name={name} value={look} aria-label={labels[look]} checked={value === look} onChange={() => onChange(look)} className="sr-only" />
          <SolidGlyph name={icon} />
        </label>
      ))}
    </div>
  );
}
