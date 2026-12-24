"use client";

import { useEffect } from "react";
import { subscribeToTheme, toggleTheme } from "@/lib/theme";
import { SolidGlyph } from "./glyph";
import { IconButton } from "./ui/icon-button";

/** Flips the site between light and dark. Before the first click it follows the visitor's device. */
export function ThemePicker() {
  // Keeps this tab in step when the theme changes in another one.
  useEffect(() => subscribeToTheme(() => {}), []);
  return (
    <IconButton label="Switch between light and dark" title="Switch between light and dark" tone="outline" onClick={toggleTheme}>
      <SolidGlyph name="moon" className="size-4 dark-theme:hidden" />
      <SolidGlyph name="sun" className="hidden size-4 dark-theme:block" />
    </IconButton>
  );
}
