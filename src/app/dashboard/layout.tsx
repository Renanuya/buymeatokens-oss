import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { ConsentGate } from "@/components/consent-gate";
import { SignedInHint } from "@/components/signed-in";
import { SolidGlyph } from "@/components/glyph";
import { LegalFooter } from "@/components/legal-footer";
import { Logo } from "@/components/logo";
import { isAdmin } from "@/lib/access";
import { needsConsent } from "@/lib/consent";
import { requireCreator } from "@/lib/session";
import { AccountMenu } from "./account-menu";
import { DashboardNav } from "./dashboard-nav";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false, follow: false } };

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await requireCreator();
  const admin = isAdmin(user);

  return (
    <ConsentGate required={needsConsent(user)} className="dashboard-shell flex min-h-dvh flex-col">
      <a href="#dashboard-content" className="sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:not-sr-only focus:rounded-xl focus:bg-white focus:p-3 focus:text-sm focus:font-semibold">Skip to content</a>
      <header className="border-b border-line">
        <div className="wrap flex h-[68px] items-center gap-3">
          <Logo />
          <div className="ml-auto flex items-center gap-2.5">
            <Link
              href={`/${user.username}`}
              aria-label="View my public page"
              className="btn-line min-h-11 min-w-11 gap-1.5 px-3 py-0 text-sm"
            >
              <span className="hidden min-[400px]:inline">View my page</span>
              <SolidGlyph name="arrow-up-right" className="size-3.5" />
            </Link>
            <AccountMenu name={user.displayName || user.username!} username={user.username!} avatarUrl={user.avatarUrl} showAdmin={admin} />
          </div>
        </div>
        <DashboardNav showAdmin={admin} />
      </header>
      <main id="dashboard-content" tabIndex={-1} className="wrap flex-1 py-8 md:py-10">{children}</main>
      <LegalFooter />
      <SignedInHint signedIn />
    </ConsentGate>
  );
}
