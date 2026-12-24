export const THEME_KEY = "bmt-theme";
type Appearance = "light" | "dark";
export type Theme = "system" | Appearance;
const THEME_CHANGE = "bmt-theme-change";
const SYSTEM_DARK = "(prefers-color-scheme: dark)";
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
let interruptThemeTransition: (() => void) | undefined;

// An absent override lets CSS follow the OS before hydration and whenever it changes.
export const THEME_SCRIPT = `try {
  const theme = localStorage.getItem(${JSON.stringify(THEME_KEY)});
  if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme;
} catch {}`;

export function readTheme(): Theme {
  const theme = document.documentElement.dataset.theme;
  return theme === "light" || theme === "dark" ? theme : "system";
}

function appearance(theme: Theme): Appearance {
  return theme === "system" ? (matchMedia(SYSTEM_DARK).matches ? "dark" : "light") : theme;
}

function applyTheme(theme: string | null) {
  const { dataset } = document.documentElement;
  if (theme === "light" || theme === "dark") dataset.theme = theme;
  else delete dataset.theme;
}

export function restoreTheme() {
  try {
    applyTheme(localStorage.getItem(THEME_KEY));
  } catch {
    // Keep any override already applied in this document.
  }
}

function saveTheme(theme: Theme) {
  applyTheme(theme);
  try {
    if (theme === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch {
    // The current document still uses the preference when storage is unavailable.
  }
  window.dispatchEvent(new Event(THEME_CHANGE));
}

export function selectTheme(theme: Theme) {
  const interrupted = interruptThemeTransition;
  interrupted?.();
  const current = readTheme();
  if (current === theme) return;
  if (
    interrupted ||
    !document.startViewTransition ||
    matchMedia(REDUCED_MOTION).matches ||
    appearance(current) === appearance(theme)
  ) {
    saveTheme(theme);
    return;
  }

  const root = document.documentElement;
  let pending = true;
  function commit() {
    if (!pending) return;
    pending = false;
    saveTheme(theme);
  }

  root.classList.add("theme-crossfade");
  const transition = document.startViewTransition(commit);
  // A fast second click can skip the fade before the browser captures it.
  void transition.ready.catch(() => {});
  interruptThemeTransition = () => {
    transition.skipTransition();
    commit();
  };
  const finish = () => {
    root.classList.remove("theme-crossfade");
    interruptThemeTransition = undefined;
  };
  void transition.finished.then(finish, finish);
}

/** The look on screen now: the visitor's choice, or their device's before they choose. */
export function currentLook(): Appearance {
  return appearance(readTheme());
}

/** Shows this look. Picking the device's own look clears the choice, so the site follows the device again. */
export function pickLook(look: Appearance) {
  interruptThemeTransition?.();
  if (look === currentLook()) return;
  selectTheme(look === appearance("system") ? "system" : look);
}

export function subscribeToTheme(notify: () => void) {
  function sync(event: StorageEvent) {
    if (event.key !== THEME_KEY && event.key !== null) return;
    try {
      if (event.storageArea !== localStorage) return;
      applyTheme(localStorage.getItem(THEME_KEY));
    } catch {
      return;
    }
    notify();
  }

  const device = matchMedia(SYSTEM_DARK);
  device.addEventListener("change", notify);
  window.addEventListener("storage", sync);
  window.addEventListener(THEME_CHANGE, notify);
  return () => {
    device.removeEventListener("change", notify);
    window.removeEventListener("storage", sync);
    window.removeEventListener(THEME_CHANGE, notify);
  };
}
