import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { SolidGlyph } from "@/components/glyph";
import { Button } from "@/components/ui/button";
import { Card, CardHead } from "@/components/ui/card";
import { Pill } from "@/components/ui/status";
import { TextLink } from "@/components/ui/text-link";
import { isAdmin } from "@/lib/access";
import { first, formatDate, timeAgo } from "@/lib/format";
import { REPORT_LABELS, REPORT_REASONS, isReportReason, type ReportReason } from "@/lib/report-reasons";
import { REPORT_NOTE_MAX, REPORT_STATUSES, listReports, reportCounts, type Report, type ReportStatus } from "@/lib/reports";
import { getCurrentUser } from "@/lib/session";
import { getUserById } from "@/lib/users";
import { AdminPage, FilterTabs, ViewTabs } from "../admin-page";
import { BackToList, ListDetail, ListRow } from "../list-detail";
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

type View = { status: ReportStatus; reason: ReportReason | null };

function reportsHref({ status, reason }: View, page = 1, open?: string): string {
  const params = new URLSearchParams();
  if (status !== "open") params.set("status", status);
  if (reason) params.set("reason", reason);
  if (page > 1) params.set("page", String(page));
  if (open) params.set("open", open);
  return `/admin/reports${params.size ? `?${params}` : ""}`;
}

const REASONS = Object.keys(REPORT_LABELS) as ReportReason[];
const reasonLabel = (report: Report) => (isReportReason(report.reason) ? REPORT_LABELS[report.reason] : report.reason);
const reasonText = (report: Report) => (isReportReason(report.reason) ? REPORT_REASONS[report.reason] : report.reason);

/** A stranger typed the address: encoded, so that nothing after a "?" can add recipients or a text to the email. */
const mailto = (email: string) => `mailto:${email.split("@").map(encodeURIComponent).join("@")}`;

/** One report with everything needed to decide on it. */
function ReportDetail({ report, hidden, listHref }: { report: Report; hidden: boolean; listHref: string }) {
  const { creator } = report;
  const others = report.openAboutCreator - (report.status === "open" ? 1 : 0);
  return (
    <Card as="section" inset="standard" aria-label={`Report about ${creator.name}`}>
      <BackToList href={listHref}>All reports</BackToList>
      <CardHead title={reasonText(report)}>
        <time className="text-sm text-muted" dateTime={new Date(report.createdAt).toISOString()}>{timeAgo(report.createdAt)}</time>
      </CardHead>
      {/* A stranger's words: plain text, and links in it stay unclickable. */}
      <p className={`mt-3 whitespace-pre-wrap leading-relaxed wrap-anywhere ${report.details ? "" : "text-muted"}`}>
        {report.details || "The reporter didn't add details."}
      </p>
      <p className="mt-3 text-sm text-muted">
        {report.reporterEmail
          ? <>Reported by <TextLink look="inline" href={mailto(report.reporterEmail)} className="break-all">{report.reporterEmail}</TextLink></>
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
  const askedStatus = first(params.status);
  const askedReason = first(params.reason) ?? "";
  const view: View = {
    status: REPORT_STATUSES.find((s) => s === askedStatus) ?? "open",
    reason: isReportReason(askedReason) ? askedReason : null,
  };
  const { status, reason } = view;
  const [counts, { reports, page, pages }] = await Promise.all([reportCounts(), listReports(status, Number(first(params.page) ?? 1), reason)]);
  const asOpen = reports.find((report) => report.id === first(params.open));
  // Wide screens always have one open, so the next report is there after a decision. Phones start with the list.
  const shown = asOpen ?? reports[0];
  const reported = shown && (await getUserById(shown.creator.id));
  return (
    <AdminPage title="Reports" line="What visitors reported about creator pages. Nothing changes on a page until you decide.">
      <ViewTabs
        label="Report status"
        items={REPORT_STATUSES.map((s) => ({ href: reportsHref({ status: s, reason }), label: TABS[s], count: counts[s][reason ?? "all"], current: s === status }))}
      />
      <FilterTabs
        label="Reason"
        items={[
          { href: reportsHref({ status, reason: null }), label: "All", count: counts[status].all, current: reason === null },
          ...REASONS.map((r) => ({ href: reportsHref({ status, reason: r }), label: REPORT_LABELS[r], count: counts[status][r], current: r === reason })),
        ]}
      />
      {shown ? (
        <ListDetail
          opened={Boolean(asOpen)}
          list={
            <>
              <ul className="divide-y divide-line">
                {reports.map((report) => (
                  <li key={report.id}>
                    <ListRow href={reportsHref(view, page, report.id)} current={report === shown}>
                      <Avatar name={report.creator.name} url={report.creator.avatarUrl} className="size-10 text-sm" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="truncate font-semibold">{report.creator.name}</span>
                          <span className="shrink-0 text-muted">{timeAgo(report.createdAt)}</span>
                        </span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-2">
                          {reasonLabel(report)}
                          {report.openAboutCreator > 1 && <Pill tone="accent">{report.openAboutCreator.toLocaleString("en-US")} reports</Pill>}
                        </span>
                        {report.details && <span className="mt-0.5 line-clamp-1 text-muted wrap-anywhere">{report.details}</span>}
                      </span>
                    </ListRow>
                  </li>
                ))}
              </ul>
              <Pager label="Report pages" page={page} pages={pages} href={(n) => reportsHref(view, n)} />
            </>
          }
          detail={<ReportDetail report={shown} hidden={Boolean(reported && reported.hiddenAt !== null)} listHref={reportsHref(view, page)} />}
        />
      ) : (
        <Card inset="none"><Nothing>{reason ? `No ${TABS[status].toLowerCase()} reports with the reason “${REPORT_LABELS[reason]}”.` : EMPTY[status]}</Nothing></Card>
      )}
    </AdminPage>
  );
}
