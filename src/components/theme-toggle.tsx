"use client";

import { useSyncExternalStore } from "react";
import { readTheme, subscribeToTheme, toggleTheme } from "@/lib/theme";
import { SolidGlyph } from "./glyph";

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribeToTheme, readTheme, () => "light");
  return (
    <button
      type="button"
      aria-label="Dark mode"
      aria-pressed={theme === "dark"}
      onClick={toggleTheme}
      className="theme-toggle relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg border border-button-edge bg-surface text-accent-text motion-safe:transition-colors hover:border-button-hover-edge hover:bg-lilac-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <span className="relative size-[18px]">
        <SolidGlyph name="sun" className="theme-toggle-sun absolute inset-0 size-full" />
        <SolidGlyph name="moon" className="theme-toggle-moon absolute inset-0 size-full" />
      </span>
    </button>
  );
}
