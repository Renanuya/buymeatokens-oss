"use client";

import { useSyncExternalStore } from "react";
import { readTheme, selectTheme, subscribeToTheme, THEME_OPTIONS, type Theme } from "@/lib/theme";
import { SolidGlyph } from "./glyph";

const LABELS: Record<Theme, string> = { system: "System", light: "Light", dark: "Dark" };
const ICONS = { system: "monitor", light: "sun", dark: "moon" } as const;

export function ThemePicker() {
  const theme = useSyncExternalStore(subscribeToTheme, readTheme, (): Theme => "system");
  return (
    <label className="relative inline-flex h-9 min-w-9 shrink-0 items-center justify-center rounded-lg border border-button-edge bg-surface px-2 text-sm font-medium text-accent-text transition-colors hover:border-button-hover-edge hover:bg-lilac-soft focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus">
      {THEME_OPTIONS.map((option) => (
        <span key={option} aria-hidden className="theme-indicator items-center gap-1.5" data-theme-choice={option}>
          <SolidGlyph name={ICONS[option]} className="size-4" />
          <span className="hidden sm:inline">{LABELS[option]}</span>
        </span>
      ))}
      <select
        aria-label="Color theme"
        className="absolute inset-0 w-full cursor-pointer opacity-0"
        value={theme}
        onChange={(event) => {
          const choice = THEME_OPTIONS.find((option) => option === event.currentTarget.value);
          if (choice) selectTheme(choice);
        }}
      >
        {THEME_OPTIONS.map((option) => (
          <option key={option} value={option}>{LABELS[option]}</option>
        ))}
      </select>
    </label>
  );
}
