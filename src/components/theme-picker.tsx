"use client";

import { useId, useSyncExternalStore } from "react";
import { useT } from "#language";
import { currentLook, pickLook, subscribeToTheme } from "@/lib/theme";
import { LookSwitch } from "./ui/look-switch";

/**
 * The site's light or dark theme. CSS marks the current one, so it is right before JavaScript runs; which option is
 * checked is only known in the browser and follows after hydration. Before the first choice it shows the look of the
 * visitor's device.
 */
export function ThemePicker() {
  const t = useT();
  const current = useSyncExternalStore(subscribeToTheme, currentLook, () => null);
  // The footer and a menu can each show one on the same page.
  return <LookSwitch label={t("Theme")} labels={{ light: t("Light"), dark: t("Dark") }} name={useId()} value={current} fromTheme onChange={pickLook} />;
}
