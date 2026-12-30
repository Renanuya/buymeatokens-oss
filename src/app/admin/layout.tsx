import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { Logo } from "@/components/logo";
import { SiteFooter } from "@/components/site-footer";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/ui/status";
import { isAdmin } from "@/lib/access";
import { articlesToReview } from "@/lib/articles";
import { alertCount } from "@/lib/admin-panel";
import { openReportCount } from "@/lib/reports";
import { getCurrentUser } from "@/lib/session";
import { AdminNav } from "./admin-nav";

/** The admin area's own header, tabs and footer. Every page and action under /admin also checks isAdmin itself. */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  if (!isAdmin(await getCurrentUser())) notFound();
  // A count that can't be read must not take the whole area down.
  const [reports, articles, alerts] = await Promise.all([openReportCount(), articlesToReview(), alertCount()].map((count) => count.catch(() => 0)));
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line">
        <div className="wrap flex h-17 items-center gap-2.5 lg:gap-10">
          <div className="flex items-center gap-2.5">
            <Logo />
            <Pill tone="accent">Admin</Pill>
          </div>
          <AdminNav inline reports={reports} articles={articles} alerts={alerts} />
          <Button look="secondary" size="sm" href="/dashboard" aria-label="Back to dashboard" className="ml-auto whitespace-nowrap">
            <span className="sm:hidden">Back</span>
            <span className="hidden sm:inline">Back to dashboard</span>
          </Button>
        </div>
        <AdminNav reports={reports} articles={articles} alerts={alerts} />
      </header>
      <div className="flex-1">{children}</div>
      <SiteFooter />
    </div>
  );
}
