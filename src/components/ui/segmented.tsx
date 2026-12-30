"use client";

import { useRef } from "react";
import { TRACK, trackOption } from "./tab-links";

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

/**
 * A small segmented control in the site's style, for picking one of a few options. Three columns (two for two options) as wide as its
 * container, or one row of its own width when that container is at least 384px wide: put `@container` on the element
 * around it. The window's width says too little, since a card can be a narrow column on a laptop.
 */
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
    <div role="radiogroup" aria-label={label} className={`grid w-full ${options.length === 2 ? "grid-cols-2" : "grid-cols-3"} gap-1 rounded-panel @sm:flex @sm:flex-wrap @sm:w-auto @sm:gap-0 @sm:rounded-full ${TRACK}`}>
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
          className={trackOption(value === o.key)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
