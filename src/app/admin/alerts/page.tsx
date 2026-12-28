import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SolidGlyph } from "@/components/glyph";
import { Card } from "@/components/ui/card";
import { isAdmin } from "@/lib/access";
import { ALERT_WINDOW_MS } from "@/lib/admin-panel";
import { emailConfigured } from "@/lib/email";
import { opsAlertRecipient, recentOpsEvents } from "@/lib/ops";
import { getCurrentUser } from "@/lib/session";
import { AdminPage } from "../admin-page";
import { Nothing } from "../section-card";
import { AlertRows } from "../alert-rows";

export const metadata: Metadata = { title: "Admin · Alerts", robots: { index: false } };
export const dynamic = "force-dynamic";

const SHOWN = 10;

export default async function AlertsPage() {
  if (!isAdmin(await getCurrentUser())) notFound();
  const events = await recentOpsEvents(Date.now() - ALERT_WINDOW_MS, 50).catch(() => null);
  const mailed = Boolean(opsAlertRecipient()) && emailConfigured();
  return (
    <AdminPage
      title="Alerts"
      line={`Server errors and payment problems from the last seven days. ${mailed ? "New ones are emailed to you." : "Set OPS_ALERT_TO or EMAIL_TEST_TO to get them by email."}`}
    >
      <Card inset="none" className="overflow-hidden">
        {!events?.length ? (
          <Nothing>{events ? "No server errors or payment problems in the last seven days." : "Alerts couldn't be loaded."}</Nothing>
        ) : (
          <>
            <AlertRows events={events.slice(0, SHOWN)} />
            {events.length > SHOWN && (
              <details className="group border-t border-line">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 px-5 text-sm font-semibold text-muted transition hover:text-ink sm:px-6 [&::-webkit-details-marker]:hidden">
                  <span className="group-open:hidden">Show {events.length - SHOWN} more</span>
                  <span className="hidden group-open:inline">Show fewer</span>
                  <SolidGlyph name="chevron-down" className="size-4 transition group-open:rotate-180" />
                </summary>
                <div className="border-t border-line"><AlertRows events={events.slice(SHOWN)} /></div>
              </details>
            )}
          </>
        )}
      </Card>
    </AdminPage>
  );
}
