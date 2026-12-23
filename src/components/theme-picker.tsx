"use client";

import { useEffect } from "react";
import { subscribeToTheme, toggleTheme } from "@/lib/theme";
import { SolidGlyph } from "./glyph";

/** Flips the site between light and dark. Before the first click it follows the visitor's device. */
export function ThemePicker() {
  // Keeps this tab in step when the theme changes in another one.
  useEffect(() => subscribeToTheme(() => {}), []);
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Switch between light and dark"
      title="Switch between light and dark"
      className="grid size-9 shrink-0 place-items-center rounded-lg border border-button-edge bg-surface text-accent-text transition-colors hover:border-button-hover-edge hover:bg-lilac-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <SolidGlyph name="moon" className="size-4 dark-theme:hidden" />
      <SolidGlyph name="sun" className="hidden size-4 dark-theme:block" />
    </button>
  );
}
