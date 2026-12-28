import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SolidGlyph } from "@/components/glyph";
import { Card, CardHead } from "@/components/ui/card";
import { Status } from "@/components/ui/status";
import { TextLink } from "@/components/ui/text-link";
import { isAdmin } from "@/lib/access";
import { ALERT_WINDOW_MS, ALL_PAYMENTS, OVERVIEW_DAYS, adminOverview, listPayments, type Change } from "@/lib/admin-panel";
import { ALL_REGISTRATIONS, creatorsWithoutConsent, registrationOverview, type MissingStep } from "@/lib/creator-activity";
import { formatUsd } from "@/lib/format";
import { TERMS_VERSION } from "@/lib/legal/config";
import { recentOpsEvents } from "@/lib/ops";
import { getCurrentUser } from "@/lib/session";
import { AdminPage } from "./admin-page";
import { AlertRows } from "./alert-rows";
import { CreatorRows } from "./creators/creator-rows";
import { PaymentRows } from "./payment-rows";
import { registrationsHref } from "./registration-search";

export const metadata: Metadata = { title: "Admin · Overview", robots: { index: false } };
export const dynamic = "force-dynamic";

const ALERTS_SHOWN = 3;
const LATEST_SHOWN = 5;

const number = (n: number) => n.toLocaleString("en-US");

/** "+4 vs the 30 days before": the difference in words, so it doesn't lean on a colour. */
function change({ now, before }: Change, format: (n: number) => string): string {
  if (now === before) return `Same as the ${OVERVIEW_DAYS} days before`;
  return `${now > before ? "+" : "−"}${format(Math.abs(now - before))} vs the ${OVERVIEW_DAYS} days before`;
}

function Stat({ label, value, note, href }: { label: string; value: string; note: string; href: string }) {
  return (
    <Link href={href} className="card card-compact block transition hover:border-button-hover-edge focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-3xl font-semibold tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted">{note}</p>
    </Link>
  );
}

function Section({ id, title, href, more, children }: { id?: string; title: string; href: string; more: string; children: ReactNode }) {
  return (
    <Card as="section" inset="none" id={id} className="scroll-mt-8 overflow-hidden">
      <div className="border-b border-line px-4 py-4 sm:px-5">
        <CardHead title={title}><TextLink look="quiet" href={href}>{more}</TextLink></CardHead>
      </div>
      {children}
    </Card>
  );
}

const Empty = ({ children }: { children: ReactNode }) => <p className="px-4 py-6 text-sm text-muted sm:px-5">{children}</p>;

export default async function AdminOverviewPage() {
  if (!isAdmin(await getCurrentUser())) notFound();
  const [overview, creators, withoutConsent, latest, alerts] = await Promise.all([
    adminOverview(),
    registrationOverview(),
    creatorsWithoutConsent(TERMS_VERSION),
    listPayments(ALL_PAYMENTS, 1, LATEST_SHOWN),
    recentOpsEvents(Date.now() - ALERT_WINDOW_MS, ALERTS_SHOWN).catch(() => null),
  ]);
  const { stats, missing } = creators;
  const list = (step: MissingStep) => registrationsHref({ ...ALL_REGISTRATIONS, missing: step });
  // What someone should look at, most urgent first. A line with nothing in it is left out.
  const attention = [
    { n: overview.alerts, one: "server error or payment problem in the last seven days", many: "server errors or payment problems in the last seven days", href: "/admin/alerts", urgent: true },
    { n: missing.email, one: "creator we couldn't send an email to", many: "creators we couldn't send an email to", href: list("email"), urgent: true },
    { n: missing.webhook, one: "creator with a webhook that is switched off", many: "creators with a webhook that is switched off", href: list("webhook"), urgent: true },
    { n: missing.payment, one: "page that can't take payments yet", many: "pages that can't take payments yet", href: list("payment"), urgent: false },
    { n: missing.page, one: "account that never made a page", many: "accounts that never made a page", href: list("page"), urgent: false },
    { n: missing.hidden, one: "page hidden by an admin", many: "pages hidden by an admin", href: list("hidden"), urgent: false },
  ].filter((item) => item.n > 0);
  const ready = stats.creatorPages - missing.payment;
  return (
    <AdminPage title="Overview" line={`The last ${OVERVIEW_DAYS} days on buymeatokens.`}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Support received" value={formatUsd(overview.cents.now)} note={change(overview.cents, formatUsd)} href="/admin/payments" />
        <Stat label="Payments" value={number(overview.payments.now)} note={change(overview.payments, number)} href="/admin/payments" />
        <Stat label="New accounts" value={number(overview.signups.now)} note={change(overview.signups, number)} href="/admin/creators" />
        <Stat label="Pages taking payments" value={number(ready)} note={`Of ${number(stats.creatorPages)} pages, ${number(stats.registrations)} accounts`} href="/admin/creators" />
      </div>

      <Card as="section" inset="none" className="overflow-hidden">
        <div className="border-b border-line px-4 py-4 sm:px-5"><CardHead title="Needs a look" /></div>
        {attention.length ? (
          <ul className="divide-y divide-line">
            {attention.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="flex min-h-12 items-center gap-3 px-4 py-3 text-sm transition hover:bg-tile focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus sm:px-5">
                  <Status state={item.urgent ? "warning" : "off"} />
                  <span className="min-w-0 flex-1"><span className="font-semibold tabular-nums">{number(item.n)}</span> {item.n === 1 ? item.one : item.many}</span>
                  <SolidGlyph name="arrow-right" className="size-3.5 shrink-0 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        ) : <Empty>Nothing right now.</Empty>}
      </Card>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <Section title="Latest payments" href="/admin/payments" more="All payments">
          {latest.payments.length ? <PaymentRows payments={latest.payments} /> : <Empty>No confirmed payments yet.</Empty>}
        </Section>
        <Section title="New creators" href="/admin/creators" more="All creators">
          {creators.registrations.length ? <CreatorRows users={creators.registrations.slice(0, LATEST_SHOWN)} compact /> : <Empty>No GitHub registrations yet.</Empty>}
        </Section>
      </div>

      <Section id="alerts" title="Latest alerts" href="/admin/alerts" more="All alerts">
        {alerts === null ? <Empty>Alerts couldn&apos;t be loaded.</Empty>
          : alerts.length ? <AlertRows events={alerts} />
          : <Empty>No server errors or payment problems in the last seven days.</Empty>}
      </Section>

      {withoutConsent > 0 && (
        <p className="px-1 text-sm text-muted">
          {number(withoutConsent)} of {number(stats.creatorPages)} creators haven&apos;t accepted Terms version {TERMS_VERSION} yet. They&apos;re
          asked on their next visit; their pages stay online.
        </p>
      )}
    </AdminPage>
  );
}
