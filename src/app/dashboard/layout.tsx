import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { ConsentGate } from "@/components/consent-gate";
import { SignedInHint } from "@/components/signed-in";
import { ArrowUpRight } from "@/components/icons";
import { Logo } from "@/components/logo";
import { Message } from "@/components/form-message";
import { SiteFooter } from "@/components/site-footer";
import { isAdmin } from "@/lib/access";
import { needsConsent } from "@/lib/consent";
import { contactEmail } from "@/lib/legal/config";
import { requireCreator } from "@/lib/session";
import { AccountMenu } from "./account-menu";
import { DashboardNav } from "./dashboard-nav";

// A layout's own title needs the template again, or the tabs below it lose the site's name.
export const metadata: Metadata = { title: { default: "Dashboard", template: "%s · buymeatokens" }, robots: { index: false, follow: false } };

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await requireCreator();

  return (
    <ConsentGate required={needsConsent(user)} className="flex min-h-dvh flex-col">
      {/* One row on wide screens: logo, tabs, then the page link and the account menu. */}
      <header className="border-b border-line">
        <div className="wrap flex h-[68px] items-center gap-2 sm:gap-6 lg:gap-10">
          <Logo />
          <DashboardNav inline />
          <div className="ml-auto flex items-center gap-2.5">
            <Link
              href={`/${user.username}`}
              className="btn-line hidden h-[42px] gap-1.5 px-4 py-0 text-[13px] sm:inline-flex"
            >
              View my page <ArrowUpRight className="size-3" />
            </Link>
            <AccountMenu
              name={user.displayName || user.username!}
              username={user.username!}
              avatarUrl={user.avatarUrl}
              admin={isAdmin(user)}
            />
          </div>
        </div>
        <DashboardNav />
      </header>
      <main className="wrap flex-1 py-8 md:py-10">
        {user.hiddenAt !== null && (
          <Message role="status" className="mb-6">
            We took your page offline, so visitors can&apos;t see it or support you there.
            {contactEmail() ? ` To ask why or have it restored, write to ${contactEmail()}.` : ""} Your account and records are unchanged.
          </Message>
        )}
        {children}
      </main>
      <SiteFooter />
      <SignedInHint signedIn />
    </ConsentGate>
  );
}
