"use client";

import { useSyncExternalStore } from "react";
import { THEME_KEY, THEME_OPTIONS, type Theme } from "@/lib/theme";
import { SolidGlyph } from "./glyph";

const CHANGE = "bmt-theme-change";
const LABELS: Record<Theme, string> = { system: "System", light: "Light", dark: "Dark" };
const ICONS = { system: "monitor", light: "sun", dark: "moon" } as const;

function setTheme(theme: string | null) {
  const root = document.documentElement;
  if (theme === "light" || theme === "dark") root.dataset.theme = theme;
  else delete root.dataset.theme;
}

function subscribe(notify: () => void) {
  function sync(event: StorageEvent) {
    if (event.key !== THEME_KEY && event.key !== null) return;
    setTheme(event.newValue);
    notify();
  }
  window.addEventListener("storage", sync);
  window.addEventListener(CHANGE, notify);
  return () => {
    window.removeEventListener("storage", sync);
    window.removeEventListener(CHANGE, notify);
  };
}

function readTheme(): Theme {
  const theme = document.documentElement.dataset.theme;
  return theme === "light" || theme === "dark" ? theme : "system";
}

export function ThemePicker() {
  const theme = useSyncExternalStore(subscribe, readTheme, (): Theme => "system");
  return (
    <label className="relative inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface px-2.5 text-sm text-ink hover:border-ink/30 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-iris sm:gap-1.5">
      <SolidGlyph name={ICONS[theme]} className="size-4" />
      <span aria-hidden className="hidden sm:inline">{LABELS[theme]}</span>
      <select
        aria-label="Color theme"
        className="absolute inset-0 w-full cursor-pointer opacity-0"
        value={theme}
        onChange={(event) => {
          const selected = event.target.value;
          setTheme(selected);
          try {
            if (selected === "system") localStorage.removeItem(THEME_KEY);
            else localStorage.setItem(THEME_KEY, selected);
          } catch {
            // The choice still applies to the current page in restricted storage contexts.
          }
          window.dispatchEvent(new Event(CHANGE));
        }}
      >
        {THEME_OPTIONS.map((option) => <option key={option} value={option}>{LABELS[option]}</option>)}
      </select>
    </label>
  );
}
