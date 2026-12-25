"use client";

import { useId, useSyncExternalStore } from "react";
import { currentLook, pickLook, subscribeToTheme } from "@/lib/theme";
import { SolidGlyph } from "./glyph";

const LOOKS = [
  { look: "light", icon: "sun", label: "Light", color: "text-on-action dark-theme:text-muted dark-theme:hover:text-ink" },
  { look: "dark", icon: "moon", label: "Dark", color: "text-muted hover:text-ink dark-theme:text-on-action dark-theme:hover:text-on-action" },
] as const;

/**
 * Light or dark, as two small icons with a pill on the current one. CSS places the pill, so it is right before
 * JavaScript runs; which option is checked is only known in the browser and follows after hydration. Before the first
 * choice it shows the look of the visitor's device.
 */
export function ThemePicker() {
  const current = useSyncExternalStore(subscribeToTheme, currentLook, () => null);
  // The footer and a menu can each show one on the same page.
  const name = useId();
  return (
    <div role="radiogroup" aria-label="Theme" className="relative flex w-fit shrink-0 rounded-full bg-track p-1">
      <span
        aria-hidden
        className="absolute left-1 top-1 h-7 w-9 rounded-full bg-action shadow-raised transition-transform duration-200 ease-out motion-reduce:transition-none dark-theme:translate-x-full"
      />
      {LOOKS.map(({ look, icon, label, color }) => (
        <label
          key={look}
          title={label}
          className={`relative grid h-7 w-9 cursor-pointer place-items-center rounded-full transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus ${color}`}
        >
          <input type="radio" name={name} value={look} aria-label={label} checked={current === look} onChange={() => pickLook(look)} className="sr-only" />
          <SolidGlyph name={icon} className="size-3.5" />
        </label>
      ))}
    </div>
  );
}
