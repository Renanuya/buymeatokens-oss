export const THEME_KEY = "bmt-theme";
export const THEME_OPTIONS = ["system", "light", "dark"] as const;
export type Theme = (typeof THEME_OPTIONS)[number];

// System mode is handled by CSS, including when JavaScript or storage is unavailable.
export const THEME_SCRIPT = `try { var theme = localStorage.getItem(${JSON.stringify(THEME_KEY)}); if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme; } catch {}`;
