import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { SolidGlyph } from "@/components/glyph";
import { Button } from "@/components/ui/button";
import { Card, CardHead } from "@/components/ui/card";
import { Pill } from "@/components/ui/status";
import { TextLink } from "@/components/ui/text-link";
import { isAdmin } from "@/lib/access";
import { first, formatDate, timeAgo } from "@/lib/format";
import { REPORT_REASONS, isReportReason } from "@/lib/report-reasons";
import { REPORT_NOTE_MAX, REPORT_STATUSES, listReports, type Report, type ReportStatus } from "@/lib/reports";
import { getCurrentUser } from "@/lib/session";
import { getUserById } from "@/lib/users";
import { AdminPage, ViewTabs } from "../admin-page";
import { Pager } from "../pager";
import { Nothing } from "../section-card";
import { CloseReportForm } from "./close-form";

export const metadata: Metadata = { title: "Admin · Reports", robots: { index: false } };
export const dynamic = "force-dynamic";

const TABS: Record<ReportStatus, string> = { open: "Open", resolved: "Resolved", dismissed: "Dismissed" };
const EMPTY: Record<ReportStatus, string> = {
  open: "No reports are waiting for you.",
  resolved: "No reports have been resolved yet.",
  dismissed: "No reports have been dismissed yet.",
};

function reportsHref(status: ReportStatus, page = 1, open?: string): string {
  const params = new URLSearchParams();
  if (status !== "open") params.set("status", status);
  if (page > 1) params.set("page", String(page));
  if (open) params.set("open", open);
  return `/admin/reports${params.size ? `?${params}` : ""}`;
}

const reasonText = (report: Report) => (isReportReason(report.reason) ? REPORT_REASONS[report.reason] : report.reason);

/** One report with everything needed to decide on it. */
function ReportDetail({ report, hidden, listHref, className }: { report: Report; hidden: boolean; listHref: string; className: string }) {
  const { creator } = report;
  const others = report.openAboutCreator - (report.status === "open" ? 1 : 0);
  return (
    <Card as="section" inset="standard" aria-label={`Report about ${creator.name}`} className={className}>
      <TextLink look="quiet" href={listHref} className="mb-5 inline-flex items-center gap-2 xl:hidden"><SolidGlyph name="arrow-left" className="size-3" />All reports</TextLink>
      <CardHead title={reasonText(report)}>
        <time className="text-sm text-muted" dateTime={new Date(report.createdAt).toISOString()}>{timeAgo(report.createdAt)}</time>
      </CardHead>
      {/* A stranger's words: plain text, and links in it stay unclickable. */}
      <p className={`mt-3 whitespace-pre-wrap leading-relaxed wrap-anywhere ${report.details ? "" : "text-muted"}`}>
        {report.details || "The reporter didn't add details."}
      </p>
      <p className="mt-3 text-sm text-muted">
        {report.reporterEmail
          ? <>Reported by <TextLink look="inline" href={`mailto:${report.reporterEmail}`} className="break-all">{report.reporterEmail}</TextLink></>
          : "The reporter left no email address."}
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-line p-4">
        <Avatar name={creator.name} url={creator.avatarUrl} className="size-10 text-sm" />
        <div className="min-w-0 flex-1 basis-40">
          <p className="font-semibold wrap-anywhere">{creator.name}</p>
          <p className="text-sm text-muted">
            {hidden ? "Page hidden" : creator.username ? `/${creator.username}` : "No page"}
            {others > 0 && ` · ${others.toLocaleString("en-US")} ${report.status === "open" ? "more" : "still"} open`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {creator.username && !hidden && <Button look="secondary" size="sm" href={`/${creator.username}`} target="_blank"><SolidGlyph name="external-link" className="size-3.5" />Open page</Button>}
          <Button look="secondary" size="sm" href={`/admin/creators/${encodeURIComponent(creator.id)}`}>Creator</Button>
        </div>
      </div>

      {report.status === "open" ? (
        <CloseReportForm key={report.id} id={report.id} noteMax={REPORT_NOTE_MAX} canHide={creator.username !== null && !hidden} />
      ) : (
        <div className="mt-5 border-t border-line pt-5 text-sm">
          <p className="font-semibold">{TABS[report.status]}{report.closedBy && ` by @${report.closedBy}`}{report.closedAt !== null && `, ${formatDate(report.closedAt)}`}</p>
          <p className="mt-1 text-muted wrap-anywhere">{report.note || "No note."}</p>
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
  const lists = await Promise.all(REPORT_STATUSES.map((s) => listReports(s, s === status ? Number(first(params.page) ?? 1) : 1)));
  const { reports, page, pages } = lists[REPORT_STATUSES.indexOf(status)];
  const asOpen = reports.find((report) => report.id === first(params.open));
  // Wide screens always have one open, so the next report is there after a decision. Phones start with the list.
  const shown = asOpen ?? reports[0];
  const reported = shown && (await getUserById(shown.creator.id));
  return (
    <AdminPage title="Reports" line="What visitors reported about creator pages. Nothing changes on a page until you decide.">
      <ViewTabs
        label="Report status"
        items={REPORT_STATUSES.map((s, i) => ({ href: reportsHref(s), label: TABS[s], count: lists[i].total, current: s === status }))}
      />
      {shown ? (
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
          <Card inset="none" className={`overflow-hidden xl:col-span-5 ${asOpen ? "max-xl:hidden" : ""}`}>
            <ul className="divide-y divide-line">
              {reports.map((report) => (
                <li key={report.id}>
                  <Link
                    href={reportsHref(status, page, report.id)}
                    scroll={false}
                    aria-current={report === shown ? "true" : undefined}
                    className={`flex items-start gap-3 px-5 py-4 text-sm transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus sm:px-6 ${report === shown ? "xl:bg-selected-bg max-xl:hover:bg-tile" : "hover:bg-tile"}`}
                  >
                    <Avatar name={report.creator.name} url={report.creator.avatarUrl} className="size-10 text-sm" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="truncate font-semibold">{report.creator.name}</span>
                        <span className="shrink-0 text-muted">{timeAgo(report.createdAt)}</span>
                      </span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-2">
                        {reasonText(report)}
                        {report.openAboutCreator > 1 && <Pill tone="accent">{report.openAboutCreator.toLocaleString("en-US")} reports</Pill>}
                      </span>
                      {report.details && <span className="mt-0.5 line-clamp-1 text-muted wrap-anywhere">{report.details}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Pager label="Report pages" page={page} pages={pages} href={(n) => reportsHref(status, n)} />
          </Card>
          <ReportDetail report={shown} hidden={Boolean(reported && reported.hiddenAt !== null)} listHref={reportsHref(status, page)} className={`xl:sticky xl:top-4 xl:col-span-7 ${asOpen ? "" : "max-xl:hidden"}`} />
        </div>
      ) : (
        <Card inset="none"><Nothing>{EMPTY[status]}</Nothing></Card>
      )}
    </AdminPage>
  );
}
