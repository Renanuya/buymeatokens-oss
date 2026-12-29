import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { SolidGlyph, type SolidGlyphName } from "@/components/glyph";
import { IconTile } from "@/components/ui/icon-tile";
import { TabLinks } from "@/components/ui/tab-links";
import { TextLink } from "@/components/ui/text-link";
import { isAdmin } from "@/lib/access";
import { ALL_PAYMENTS, adminOverview, listPayments, overviewRange } from "@/lib/admin-panel";
import { articlesToReview } from "@/lib/articles";
import { ALL_REGISTRATIONS, creatorsWithoutConsent, registrationOverview, type MissingStep } from "@/lib/creator-activity";
import { first, formatUsd } from "@/lib/format";
import { TERMS_VERSION } from "@/lib/legal/config";
import { ANALYTICS_RANGES } from "@/lib/page-visits";
import { openReportCount } from "@/lib/reports";
import { getCurrentUser } from "@/lib/session";
import { AdminPage } from "./admin-page";
import { NumbersCard } from "./numbers-card";
import { PaymentTable } from "./payment-rows";
import { registrationsHref } from "./registration-search";
import { Nothing, SectionCard } from "./section-card";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

const LATEST_SHOWN = 6;
const number = (n: number) => n.toLocaleString("en-US");

export default async function AdminHomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!isAdmin(await getCurrentUser())) notFound();
  const range = overviewRange(first((await searchParams).range));
  const [overview, creators, withoutConsent, latest, reports, articles] = await Promise.all([
    adminOverview(range),
    registrationOverview(),
    creatorsWithoutConsent(TERMS_VERSION),
    listPayments(ALL_PAYMENTS, 1, LATEST_SHOWN),
    openReportCount(),
    articlesToReview(),
  ]);
  const { stats, missing } = creators;
  const list = (step: MissingStep) => registrationsHref({ ...ALL_REGISTRATIONS, missing: step });
  const some = (n: number, one: string, many: string) => `${number(n)} ${n === 1 ? one : many}`;
  // What someone should look at, most urgent first. A line with nothing in it is left out.
  const attention: { n: number; title: string; line: string; href: string; icon: SolidGlyphName }[] = [
    { n: reports, title: some(reports, "report to review", "reports to review"), line: "Visitors told us something is wrong", href: "/admin/reports", icon: "flag" },
    { n: articles, title: some(articles, "article to review", "articles to review"), line: "Written by creators, waiting to be published", href: "/admin/articles", icon: "text" },
    { n: overview.alerts, title: some(overview.alerts, "alert", "alerts"), line: "Server errors and payment problems this week", href: "/admin/alerts", icon: "alert" },
    { n: missing.email, title: some(missing.email, "creator we can't email", "creators we can't email"), line: "An automatic email failed", href: list("email"), icon: "at-sign" },
    { n: missing.webhook, title: some(missing.webhook, "creator with a webhook off", "creators with a webhook off"), line: "It was switched off or kept failing", href: list("webhook"), icon: "link" },
    { n: missing.payment, title: some(missing.payment, "page can't take payments", "pages can't take payments"), line: "No payment method yet", href: list("payment"), icon: "wallet" },
    { n: missing.page, title: some(missing.page, "account without a page", "accounts without a page"), line: "Signed up and stopped there", href: list("page"), icon: "user" },
    { n: missing.hidden, title: some(missing.hidden, "hidden page", "hidden pages"), line: "Taken offline by an admin", href: list("hidden"), icon: "lock" },
  ];
  const open = attention.filter((item) => item.n > 0);
  const best = overview.top[0]?.cents ?? 1;
  return (
    <AdminPage
      title="Overview"
      line="What came in, and what needs you."
      actions={<TabLinks label="Range" scroll={false} items={ANALYTICS_RANGES.map(({ key, label }) => ({ href: key === "30d" ? "/admin" : `/admin?range=${key}`, label, current: key === range }))} />}
    >
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7"><NumbersCard key={range} range={range} overview={overview} /></div>
        {/* Alert emails link to /admin#alerts. */}
        <SectionCard id="alerts" title="Needs you" className="lg:col-span-5">
          {open.length ? (
            <ul className="divide-y divide-line">
              {open.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="flex items-center gap-3 px-5 py-3 text-sm transition-colors hover:bg-tile focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus sm:px-6">
                    <IconTile size="sm" tone="soft"><SolidGlyph name={item.icon} className="size-4" /></IconTile>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{item.title}</span>
                      <span className="block text-muted">{item.line}</span>
                    </span>
                    <SolidGlyph name="arrow-right" className="size-3.5 shrink-0 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : <Nothing>Nothing right now.</Nothing>}
        </SectionCard>

        <SectionCard title="Latest payments" className="lg:col-span-7" more={<TextLink look="quiet" href="/admin/payments">See all</TextLink>}>
          {latest.payments.length ? <PaymentTable payments={latest.payments} compact /> : <Nothing>No confirmed payments yet.</Nothing>}
        </SectionCard>
        <SectionCard title="Top creators" className="lg:col-span-5" more={<TextLink look="quiet" href={registrationsHref({ ...ALL_REGISTRATIONS, sort: "received" })}>See all</TextLink>}>
          {overview.top.length ? (
            <ol className="py-2">
              {overview.top.map((creator) => (
                <li key={creator.id}>
                  <Link href={`/admin/creators/${encodeURIComponent(creator.id)}`} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 px-5 py-2.5 text-sm transition-colors hover:bg-tile focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus sm:px-6">
                    <Avatar name={creator.name} url={creator.avatarUrl} className="row-span-2 size-9 text-xs" />
                    <span className="truncate font-semibold">{creator.name}</span>
                    <span className="font-semibold tabular-nums">{formatUsd(creator.cents)}</span>
                    <span aria-hidden className="col-span-2 h-1.5 overflow-hidden rounded-full bg-tile">
                      <span className="block h-full rounded-full bg-chart-fill" style={{ width: `${(creator.cents / best) * 100}%` }} />
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          ) : <Nothing>No support in this range yet.</Nothing>}
        </SectionCard>
      </div>

      {withoutConsent > 0 && (
        <p className="text-sm text-muted">
          {number(withoutConsent)} of {number(stats.creatorPages)} creators haven&apos;t accepted Terms version {TERMS_VERSION} yet. They&apos;re
          asked on their next visit; their pages stay online.
        </p>
      )}
    </AdminPage>
  );
}
