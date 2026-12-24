// The icon beside a line of "Where the tokens go": how it looks on the page, and the small set to pick from.

import { Glyph, SolidGlyph } from "@/components/glyph";
import { TOKEN_USE_ICONS, type TokenUseIcon } from "@/lib/profile";

/** The picked icon, or the sparkles every line has without one. */
export function TokenUseMark({ icon, className = "size-4" }: { icon: TokenUseIcon | null; className?: string }) {
  return icon ? <SolidGlyph name={icon} className={className} /> : <Glyph name="sparkles" strokeWidth={2} className={className} />;
}

export const tokenUseIconLabel = (icon: TokenUseIcon | null) => TOKEN_USE_ICONS.find((i) => i.name === icon)?.label ?? "Sparkles";

/**
 * The icons to choose from, opening under their line. Native radios: one Tab stop, arrows move and pick. A click, Enter,
 * Space or Escape puts the set away (`onClose`).
 */
export function TokenUseIconPicker({
  id,
  label,
  value,
  onChange,
  onClose,
}: {
  id: string;
  label: string;
  value: TokenUseIcon | null;
  onChange: (icon: TokenUseIcon | null) => void;
  onClose: () => void;
}) {
  return (
    <div className="grid grid-rows-[1fr] transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none starting:grid-rows-[0fr] starting:opacity-0">
      <div className="min-h-0 overflow-hidden">
        <div
          id={id}
          role="radiogroup"
          aria-label={label}
          className="grid w-fit grid-cols-5 gap-1 px-0.5 pb-1 pt-2 sm:grid-cols-10"
          onKeyDown={(e) => {
            if (e.key !== "Enter" && e.key !== " " && e.key !== "Escape") return;
            e.preventDefault();
            onClose();
          }}
        >
          {[null, ...TOKEN_USE_ICONS.map((i) => i.name)].map((icon) => (
            <label
              key={icon ?? "default"}
              title={tokenUseIconLabel(icon)}
              // A mouse click picks and closes; the arrow keys go through the radio's own change and keep the set open.
              onClick={(e) => {
                if (e.detail === 0) return;
                e.preventDefault();
                onChange(icon);
                onClose();
              }}
              className="relative grid size-10 cursor-pointer place-items-center rounded-lg text-ink/65 transition hover:bg-tile hover:text-ink has-[:checked]:bg-lilac has-[:checked]:text-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-focus"
            >
              {/* `form` points at no form, so the pick itself is never sent: the lines' own field carries it. */}
              <input
                type="radio"
                name={id}
                form="icon-pick-unsubmitted"
                checked={value === icon}
                autoFocus={value === icon}
                onChange={() => onChange(icon)}
                aria-label={tokenUseIconLabel(icon)}
                className="sr-only"
              />
              <TokenUseMark icon={icon} className="size-4.5" />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
