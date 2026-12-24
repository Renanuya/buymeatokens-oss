"use client";

import { useRef } from "react";

/** Index of the option an arrow key moves to from `current`, wrapping at the ends; undefined for other keys. */
export function nextSegmentedIndex(current: number, key: string, count: number): number | undefined {
  switch (key) {
    case "ArrowRight":
    case "ArrowDown":
      return (current + 1) % count;
    case "ArrowLeft":
    case "ArrowUp":
      return (current - 1 + count) % count;
    default:
      return undefined;
  }
}

/** A small segmented control in the site's style, for picking one of a few options. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { key: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  return (
    <div role="radiogroup" aria-label={label} className="grid max-w-full grid-cols-3 gap-1 rounded-2xl bg-tile p-1 sm:flex sm:flex-nowrap sm:gap-0 sm:rounded-full">
      {options.map((o, i) => (
        <button
          key={o.key}
          ref={(el) => {
            buttons.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={value === o.key}
          tabIndex={value === o.key ? 0 : -1}
          onClick={() => onChange(o.key)}
          onKeyDown={(e) => {
            // Arrow keys move and select, wrapping at the ends; only the selected option is a tab stop.
            // Modified arrows (Alt, Ctrl, Meta, Shift) keep their browser or OS meaning and are left alone.
            if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
            const next = nextSegmentedIndex(i, e.key, options.length);
            if (next === undefined) return;
            e.preventDefault();
            onChange(options[next].key);
            buttons.current[next]?.focus();
          }}
          className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
            value === o.key ? "bg-tile-active text-ink shadow-[0_1px_3px_rgba(28,28,30,0.12)]" : "text-muted hover:text-ink"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
