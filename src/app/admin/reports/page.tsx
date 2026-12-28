import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { PageTitle } from "@/components/page-title";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Pill } from "@/components/ui/status";
import { TabLinks } from "@/components/ui/tab-links";
import { TextLink } from "@/components/ui/text-link";
import { isAdmin } from "@/lib/access";
import { first, timeAgo } from "@/lib/format";
import { REPORT_REASONS, isReportReason } from "@/lib/report-reasons";
import { REPORT_NOTE_MAX, REPORT_STATUSES, listReports, openReportCount, type Report, type ReportStatus } from "@/lib/reports";
import { getCurrentUser } from "@/lib/session";
import { CloseReportForm } from "./close-form";

export const metadata: Metadata = { title: "Admin · Reports", robots: { index: false } };
export const dynamic = "force-dynamic";

const TABS: Record<ReportStatus, string> = { open: "Open", resolved: "Resolved", dismissed: "Dismissed" };
const EMPTY: Record<ReportStatus, string> = {
  open: "No reports are waiting for you.",
  resolved: "No reports have been resolved yet.",
  dismissed: "No reports have been dismissed yet.",
};

function reportsHref(status: ReportStatus, page = 1): string {
  const params = new URLSearchParams();
  if (status !== "open") params.set("status", status);
  if (page > 1) params.set("page", String(page));
  return `/admin/reports${params.size ? `?${params}` : ""}`;
}

function ReportCard({ report }: { report: Report }) {
  const { creator } = report;
  const others = report.openAboutCreator - (report.status === "open" ? 1 : 0);
  return (
    <Card as="section" inset="standard" aria-label={`Report about ${creator.name}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={creator.name} url={creator.avatarUrl} className="size-10 shrink-0 text-sm" />
          <div className="min-w-0">
            <p className="break-words font-semibold">{creator.name}</p>
            {creator.username && (
              <TextLink look="quiet" href={`/${creator.username}`} target="_blank" className="break-all">/{creator.username}</TextLink>
            )}
          </div>
        </div>
        <p className="text-sm text-muted">
          <time dateTime={new Date(report.createdAt).toISOString()}>{timeAgo(report.createdAt)}</time>
        </p>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <h2 className="font-semibold">{isReportReason(report.reason) ? REPORT_REASONS[report.reason] : report.reason}</h2>
        {others > 0 && (
          <Pill tone="accent">{others.toLocaleString("en-US")} {report.status === "open" ? "more" : "still"} open about this page</Pill>
        )}
      </div>
      {/* A stranger's words: plain text, and links in it stay unclickable. */}
      <p className={`mt-2 whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere] ${report.details ? "" : "text-muted"}`}>
        {report.details || "No details."}
      </p>
      {report.reporterEmail && (
        <p className="mt-3 text-sm text-muted">
          Reported by <TextLink look="inline" href={`mailto:${report.reporterEmail}`} className="break-all">{report.reporterEmail}</TextLink>
        </p>
      )}
      {report.status === "open" ? (
        <CloseReportForm id={report.id} noteMax={REPORT_NOTE_MAX} />
      ) : (
        <div className="mt-4 border-t border-line pt-4 text-sm">
          <p className="text-muted">
            {TABS[report.status]} {report.closedAt !== null && timeAgo(report.closedAt)}
            {report.closedBy && ` by @${report.closedBy}`}
          </p>
          {report.note && <p className="mt-1 [overflow-wrap:anywhere]">{report.note}</p>}
        </div>
      )}
    </Card>
  );
}

export default async function ReportsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!isAdmin(await getCurrentUser())) notFound();
  const params = await searchParams;
  const asked = first(params.status);
  const status = REPORT_STATUSES.find((s) => s === asked) ?? "open";
  const [{ reports, page, pages }, open] = await Promise.all([listReports(status, Number(first(params.page) ?? 1)), openReportCount()]);
  return (
    <main className="wrap max-w-3xl space-y-6 py-10 md:py-14">
      <PageTitle title="Reports">What visitors reported about creator pages. Nothing changes on a page until you act on it.</PageTitle>
      <TabLinks
        label="Report status"
        items={REPORT_STATUSES.map((s) => ({
          href: reportsHref(s),
          label: s === "open" && open > 0 ? `${TABS[s]} (${open.toLocaleString("en-US")})` : TABS[s],
          current: s === status,
        }))}
      />
      {reports.length === 0 && <p className="text-sm text-muted">{EMPTY[status]}</p>}
      {reports.map((report) => <ReportCard key={report.id} report={report} />)}
      {pages > 1 && (
        <nav aria-label="Report pages" className="flex items-center justify-between gap-4 text-sm">
          {page > 1 ? <Button look="secondary" size="sm" href={reportsHref(status, page - 1)}>Previous</Button> : <span />}
          <span className="text-muted">{page} / {pages}</span>
          {page < pages ? <Button look="secondary" size="sm" href={reportsHref(status, page + 1)}>Next</Button> : <span />}
        </nav>
      )}
    </main>
  );
}
