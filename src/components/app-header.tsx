import type { ReactNode } from "react";
import { HeaderBrand } from "./logo";

/** Slim header for app pages (login, onboarding, creator pages). */
export function AppHeader({ children, showTheme = true }: { children?: ReactNode; showTheme?: boolean }) {
  return (
    <header className="border-b border-line">
      <div className="wrap flex h-[72px] items-center justify-between gap-2 sm:gap-6">
        <HeaderBrand showTheme={showTheme} />
        <div className="flex items-center gap-2 sm:gap-4">
          {children}
        </div>
      </div>
    </header>
  );
}
