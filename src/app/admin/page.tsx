import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { SolidGlyph, type SolidGlyphName } from "@/components/glyph";
import { Card } from "@/components/ui/card";
import { TabLinks } from "@/components/ui/tab-links";
import { TextLink } from "@/components/ui/text-link";
import { isAdmin } from "@/lib/access";
import { ALL_PAYMENTS, adminOverview, listPayments, overviewRange, type OverviewSeries } from "@/lib/admin-panel";
import { ALL_REGISTRATIONS, creatorsWithoutConsent, registrationOverview, type MissingStep } from "@/lib/creator-activity";
import { first, formatUsd } from "@/lib/format";
import { TERMS_VERSION } from "@/lib/legal/config";
import { ANALYTICS_RANGES, type AnalyticsRange } from "@/lib/page-visits";
import { getCurrentUser } from "@/lib/session";
import { AdminPage } from "./admin-page";
import { PaymentTable } from "./payment-rows";
import { registrationsHref } from "./registration-search";
import { SparkBars } from "./spark-bars";
import { SupportChart } from "./support-chart";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

const LATEST_SHOWN = 12;
const BEFORE: Record<AnalyticsRange, string> = { "7d": "the 7 days before", "30d": "the 30 days before", "12m": "the 12 months before" };

const number = (n: number) => n.toLocaleString("en-US");

/** "+4 on the 30 days before": the difference in words, so it doesn't lean on its colour. */
function Change({ series: { now, before }, range, format }: { series: OverviewSeries; range: AnalyticsRange; format: (n: number) => string }) {
  if (now === before) return <span className="text-muted">Same as {BEFORE[range]}</span>;
  const up = now > before;
  return <span className={up ? "text-success-strong" : "text-danger-text"}>{up ? "+" : "−"}{format(Math.abs(now - before))} on {BEFORE[range]}</span>;
}

function Figure({ label, series, range }: { label: string; series: OverviewSeries; range: AnalyticsRange }) {
  return (
    <div className="flex items-end justify-between gap-3 px-4 py-3.5 sm:px-5">
      <div className="min-w-0">
        <p className="text-sm text-muted">{label}</p>
        <p className="mt-0.5 text-2xl font-semibold leading-tight tracking-heading tabular-nums">{number(series.now)}</p>
        <p className="text-sm font-medium"><Change series={series} range={range} format={number} /></p>
      </div>
      <SparkBars values={series.points.map((point) => point.now)} className="h-10 w-28 shrink-0" />
    </div>
  );
}

function Section({ id, title, more, children }: { id?: string; title: string; more?: ReactNode; children: ReactNode }) {
  return (
    <Card as="section" inset="none" id={id} className="scroll-mt-6 overflow-hidden">
      <div className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-5">
        <h2 className="font-display text-base font-semibold">{title}</h2>
        {more}
      </div>
      {children}
    </Card>
  );
}

const Empty = ({ children }: { children: ReactNode }) => <p className="border-t border-line px-4 py-6 text-sm text-muted sm:px-5">{children}</p>;

const TILE = {
  danger: "bg-danger-surface text-danger-icon",
  warning: "bg-warning-surface text-warning-icon",
  quiet: "bg-lilac-soft text-accent-text",
};

export default async function AdminHomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!isAdmin(await getCurrentUser())) notFound();
  const range = overviewRange(first((await searchParams).range));
  const [overview, creators, withoutConsent, latest] = await Promise.all([
    adminOverview(range),
    registrationOverview(),
    creatorsWithoutConsent(TERMS_VERSION),
    listPayments(ALL_PAYMENTS, 1, LATEST_SHOWN),
  ]);
  const { stats, missing } = creators;
  const list = (step: MissingStep) => registrationsHref({ ...ALL_REGISTRATIONS, missing: step });
  const some = (n: number, one: string, many: string) => `${number(n)} ${n === 1 ? one : many}`;
  // What someone should look at, most urgent first. A line with nothing in it is left out.
  const attention: { n: number; title: string; line: string; href: string; icon: SolidGlyphName; tone: keyof typeof TILE }[] = [
    { n: overview.alerts, title: some(overview.alerts, "alert", "alerts"), line: "Server errors and payment problems this week", href: "/admin/alerts", icon: "alert", tone: "danger" },
    { n: missing.email, title: some(missing.email, "creator we can't email", "creators we can't email"), line: "An automatic email failed", href: list("email"), icon: "at-sign", tone: "warning" },
    { n: missing.webhook, title: some(missing.webhook, "creator with a webhook off", "creators with a webhook off"), line: "It was switched off or kept failing", href: list("webhook"), icon: "link", tone: "warning" },
    { n: missing.payment, title: some(missing.payment, "page can't take payments", "pages can't take payments"), line: "No payment method yet", href: list("payment"), icon: "wallet", tone: "quiet" },
    { n: missing.page, title: some(missing.page, "account without a page", "accounts without a page"), line: "Signed up and stopped there", href: list("page"), icon: "user", tone: "quiet" },
    { n: missing.hidden, title: some(missing.hidden, "hidden page", "hidden pages"), line: "Taken offline by an admin", href: list("hidden"), icon: "lock", tone: "quiet" },
  ];
  const open = attention.filter((item) => item.n > 0);
  const best = overview.top[0]?.cents ?? 1;
  return (
    <AdminPage
      title="Home"
      actions={<TabLinks label="Period" scroll={false} items={ANALYTICS_RANGES.map(({ key, label }) => ({ href: key === "30d" ? "/admin" : `/admin?range=${key}`, label, current: key === range }))} />}
    >
      <Card as="section" inset="none" aria-label="Numbers">
        <div className="px-4 pb-4 pt-4 sm:px-5 sm:pt-5">
          <p className="text-sm text-muted">Support received</p>
          <p className="mt-0.5 flex flex-wrap items-baseline gap-x-3">
            <span className="text-4xl font-semibold tracking-heading tabular-nums">{formatUsd(overview.cents.now)}</span>
            <span className="text-sm font-medium"><Change series={overview.cents} range={range} format={formatUsd} /></span>
          </p>
          <div className="mt-3"><SupportChart key={range} range={range} points={overview.cents.points} /></div>
        </div>
        <div className="grid divide-y divide-line border-t border-line md:grid-cols-3 md:divide-x md:divide-y-0">
          <Figure label="Payments" series={overview.payments} range={range} />
          <Figure label="New accounts" series={overview.signups} range={range} />
          <Figure label="Page visitors" series={overview.visitors} range={range} />
        </div>
      </Card>

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* Narrow screens show what needs a look before the payments. */}
        <div className="grid gap-5 xl:order-last max-xl:md:grid-cols-2 max-xl:md:items-start">
          {/* Alert emails link to /admin#alerts. */}
          <Section id="alerts" title="Needs you">
            {open.length ? (
              <ul className="divide-y divide-line border-t border-line">
                {open.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className="flex items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-tile focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus sm:px-5">
                      <span aria-hidden className={`grid size-9 shrink-0 place-items-center rounded-xl ${TILE[item.tone]}`}><SolidGlyph name={item.icon} className="size-4" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{item.title}</span>
                        <span className="block text-muted">{item.line}</span>
                      </span>
                      <SolidGlyph name="arrow-right" className="size-3.5 shrink-0 text-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <Empty>Nothing right now.</Empty>}
          </Section>
          <Section title="Top creators" more={<TextLink look="quiet" href={registrationsHref({ ...ALL_REGISTRATIONS, sort: "received" })}>See all</TextLink>}>
            {overview.top.length ? (
              <ol className="grid gap-1 border-t border-line py-2">
                {overview.top.map((creator) => (
                  <li key={creator.id}>
                    <Link href={`/admin/creators/${encodeURIComponent(creator.id)}`} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 px-4 py-2 text-sm transition-colors hover:bg-tile focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus sm:px-5">
                      <Avatar name={creator.name} url={creator.avatarUrl} className="row-span-2 size-9 text-xs" />
                      <span className="truncate font-semibold">{creator.name}</span>
                      <span className="font-semibold tabular-nums">{formatUsd(creator.cents)}</span>
                      <span aria-hidden className="col-span-2 h-1 overflow-hidden rounded-full bg-track">
                        <span className="block h-full rounded-full bg-chart-fill" style={{ width: `${(creator.cents / best) * 100}%` }} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            ) : <Empty>No support in this period yet.</Empty>}
          </Section>
        </div>
        <Section title="Latest payments" more={<TextLink look="quiet" href="/admin/payments">See all</TextLink>}>
          {latest.payments.length ? <PaymentTable payments={latest.payments} compact /> : <Empty>No confirmed payments yet.</Empty>}
        </Section>
      </div>

      {withoutConsent > 0 && (
        <p className="px-1 text-sm text-muted">
          {number(withoutConsent)} of {number(stats.creatorPages)} creators haven&apos;t accepted Terms version {TERMS_VERSION} yet. They&apos;re
          asked on their next visit; their pages stay online.
        </p>
      )}
    </AdminPage>
  );
}
