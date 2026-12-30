"use client";

import { useId, useSyncExternalStore } from "react";
import { currentLook, pickLook, subscribeToTheme } from "@/lib/theme";
import { LookSwitch } from "./ui/look-switch";

/**
 * The site's light or dark theme. CSS marks the current one, so it is right before JavaScript runs; which option is
 * checked is only known in the browser and follows after hydration. Before the first choice it shows the look of the
 * visitor's device.
 */
export function ThemePicker() {
  const current = useSyncExternalStore(subscribeToTheme, currentLook, () => null);
  // The footer and a menu can each show one on the same page.
  return <LookSwitch label="Theme" labels={{ light: "Light", dark: "Dark" }} name={useId()} value={current} fromTheme onChange={pickLook} />;
}
