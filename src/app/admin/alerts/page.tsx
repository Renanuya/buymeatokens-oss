import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardHead } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { Pill } from "@/components/ui/status";
import { isAdmin } from "@/lib/access";
import { ALERT_WINDOW_MS } from "@/lib/admin-panel";
import { ALERT_AREAS, alertText, type AlertArea, type AlertText } from "@/lib/alert-text";
import { emailConfigured } from "@/lib/email";
import { first } from "@/lib/format";
import { opsAlertRecipient, recentOpsEvents, type OpsEvent } from "@/lib/ops";
import { getCurrentUser } from "@/lib/session";
import { AdminPage, FilterTabs } from "../admin-page";
import { BackToList, ListDetail, ListRow } from "../list-detail";
import { Pager } from "../pager";
import { Nothing } from "../section-card";
import { When } from "../when";

export const metadata: Metadata = { title: "Admin · Alerts", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Kinds of problem read at once. Far more than a week has had; the rest would be the oldest ones. */
const READ_MAX = 500;
const PAGE_SIZE = 10;
const AREAS = Object.keys(ALERT_AREAS) as AlertArea[];

type Alert = OpsEvent & { text: AlertText };

function alertsHref(area: AlertArea | null, page = 1, open?: string): string {
  const params = new URLSearchParams();
  if (area) params.set("area", area);
  if (page > 1) params.set("page", String(page));
  if (open) params.set("open", open);
  return `/admin/alerts${params.size ? `?${params}` : ""}`;
}

const times = (n: number) => (n === 1 ? "Once" : `${n.toLocaleString("en-US")} times`);

/** One problem: what it means, how often it happened, and the message to look for in the logs. */
function AlertDetail({ alert, listHref }: { alert: Alert; listHref: string }) {
  const { text } = alert;
  const facts = [
    { label: "Happened", value: times(alert.count) },
    { label: "Last", value: <When at={alert.lastAt} /> },
    { label: "First", value: <When at={alert.firstAt} /> },
    { label: "Emailed to you", value: alert.notifiedAt === null ? "Not yet" : <When at={alert.notifiedAt} /> },
  ];
  return (
    <Card as="section" inset="standard" aria-label={text.title}>
      <BackToList href={listHref}>All alerts</BackToList>
      <CardHead title={text.title}><Pill tone="quiet">{ALERT_AREAS[text.area]}</Pill></CardHead>
      <p className="mt-3 max-w-prose text-sm leading-relaxed">{text.help}</p>
      {text.link && <div className="mt-4"><Button look="secondary" size="sm" href={text.link.href}>{text.link.label}</Button></div>}
      <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-5 text-sm sm:grid-cols-4">
        {facts.map(({ label, value }) => (
          <div key={label}>
            <dt className="text-muted">{label}</dt>
            <dd className="mt-1">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 border-t border-line pt-5">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-sm font-semibold">Technical message</h3>
          <CopyButton value={[alert.tag, alert.detail].filter(Boolean).join("\n")} label="Copy" />
        </div>
        <div className="mt-3 space-y-1 rounded-xl bg-tile p-4 font-mono text-sm leading-relaxed wrap-anywhere">
          <p>{alert.tag}</p>
          {alert.detail && <p className="text-muted">{alert.detail}</p>}
        </div>
      </div>
    </Card>
  );
}

export default async function AlertsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!isAdmin(await getCurrentUser())) notFound();
  const params = await searchParams;
  const events = await recentOpsEvents(Date.now() - ALERT_WINDOW_MS, READ_MAX).catch(() => null);
  const mailed = Boolean(opsAlertRecipient()) && emailConfigured();
  const all: Alert[] = (events ?? []).map((event) => ({ ...event, text: alertText(event.tag) }));
  const area = AREAS.find((a) => a === first(params.area)) ?? null;
  const alerts = area ? all.filter((alert) => alert.text.area === area) : all;
  const pages = Math.max(1, Math.ceil(alerts.length / PAGE_SIZE));
  const requested = Number(first(params.page) ?? 1);
  const page = Number.isSafeInteger(requested) ? Math.min(pages, Math.max(1, requested)) : 1;
  const rows = alerts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const asOpen = rows.find((alert) => alert.key === first(params.open));
  // As in Reports: wide screens always have one open, phones start with the list.
  const shown = asOpen ?? rows[0];
  return (
    <AdminPage
      title="Alerts"
      line={`What went wrong on the site in the last seven days, newest first. ${mailed ? "You also get new ones by email." : "Alert emails aren't set up, so you only see them here."}`}
    >
      {all.length > 0 && (
        <FilterTabs
          label="Area"
          items={[
            { href: alertsHref(null), label: "All", count: all.length, current: area === null },
            ...AREAS.map((a) => ({ href: alertsHref(a), label: ALERT_AREAS[a], count: all.filter((alert) => alert.text.area === a).length, current: a === area })),
          ]}
        />
      )}
      {shown ? (
        <ListDetail
          opened={Boolean(asOpen)}
          list={
            <>
              <ul className="divide-y divide-line">
                {rows.map((alert) => (
                  <li key={alert.key}>
                    <ListRow href={alertsHref(area, page, alert.key)} current={alert === shown}>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="font-semibold wrap-anywhere">{alert.text.title}</span>
                          <span className="shrink-0 text-muted"><When at={alert.lastAt} /></span>
                        </span>
                        <span className="block text-note leading-5 text-muted">{ALERT_AREAS[alert.text.area]} · {times(alert.count)}</span>
                      </span>
                    </ListRow>
                  </li>
                ))}
              </ul>
              <Pager label="Alert pages" page={page} pages={pages} href={(n) => alertsHref(area, n)} />
            </>
          }
          detail={<AlertDetail alert={shown} listHref={alertsHref(area, page)} />}
        />
      ) : (
        <Card inset="none">
          <Nothing>{!events ? "Alerts couldn't be loaded." : area ? "Nothing went wrong here in the last seven days." : "Nothing went wrong in the last seven days."}</Nothing>
        </Card>
      )}
    </AdminPage>
  );
}
