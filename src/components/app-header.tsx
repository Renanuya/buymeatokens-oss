import type { ReactNode } from "react";
import { Logo } from "./logo";
import { ThemePicker } from "./theme-picker";

/** Slim header for app pages (login, onboarding, creator pages). */
export function AppHeader({ children, showTheme = true }: { children?: ReactNode; showTheme?: boolean }) {
  return (
    <header className="border-b border-line">
      <div className="wrap flex h-[72px] items-center justify-between gap-2 sm:gap-6">
        <Logo />
        <div className="flex items-center gap-2 sm:gap-4">
          {showTheme && <ThemePicker />}
          {children}
        </div>
      </div>
    </header>
  );
}
