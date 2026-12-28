import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { SettingRow, SettingsGroup } from "@/app/dashboard/account/settings-rows";
import { Avatar } from "@/components/avatar";
import { CreatorReadmeStatus } from "@/components/creator-readme-status";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Status } from "@/components/ui/status";
import { TextLink } from "@/components/ui/text-link";
import { isAdmin } from "@/lib/access";
import { ALL_PAYMENTS, REASON_MAX, creatorExtras, listPayments, type AdminAction } from "@/lib/admin-panel";
import { hasCurrentConsent } from "@/lib/consent";
import { getRegistration } from "@/lib/creator-activity";
import { formatDate, formatUsd, timeAgo } from "@/lib/format";
import { DAY_MS, visitorsSince } from "@/lib/page-visits";
import { integrationRepo } from "@/lib/readme-integration";
import { getCurrentUser } from "@/lib/session";
import { USDC_PAUSED } from "@/lib/usdc-status";
import { getUserById, type User } from "@/lib/users";
import { PaymentRows, paymentsHref } from "../../payment-rows";
import { ReadmeScanForm } from "../../readme/scan-form";
import { CreatorState, creatorName } from "../creator-rows";
import { PageVisibility } from "./page-visibility";

export const metadata: Metadata = { title: "Admin · Creator", robots: { index: false } };
export const dynamic = "force-dynamic";

const PAYMENTS_SHOWN = 5;

const ACTION: Record<string, string> = {
  hide_page: "Page hidden",
  show_page: "Page put back online",
  remove_supporter_text: "A supporter's name and message removed",
};

/** How the creator can be paid. Never the address, email or key itself: an admin doesn't need them here. */
function paymentMethods(user: User): string {
  const methods = [
    user.paypalEmail && "PayPal",
    user.stripeKeyEnc && (user.stripeMode === "test" ? "Stripe (test mode)" : "Stripe"),
    user.usdcAddress && (USDC_PAUSED ? "USDC (paused, takes no payments)" : "USDC"),
  ].filter(Boolean);
  return methods.join(", ") || "None connected";
}

function Stat({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <Card inset="compact">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
    </Card>
  );
}

function History({ actions }: { actions: AdminAction[] }) {
  if (!actions.length) return <p className="px-4 py-4 text-sm text-muted sm:px-5">Nothing has been done to this account from the admin area.</p>;
  return (
    <ul className="divide-y divide-line">
      {actions.map((entry) => (
        <li key={entry.id} className="px-4 py-3.5 text-sm sm:px-5">
          <p className="font-semibold">{ACTION[entry.action] ?? entry.action}</p>
          {entry.reason && <p className="mt-0.5 wrap-anywhere">{entry.reason}</p>}
          <p className="mt-0.5 text-xs text-muted">{entry.by ? `@${entry.by}` : "A former admin"} · {formatDate(entry.at)}</p>
        </li>
      ))}
    </ul>
  );
}

export default async function CreatorAdminPage({ params }: { params: Promise<{ id: string }> }) {
  if (!isAdmin(await getCurrentUser())) notFound();
  const { id } = await params;
  const entry = await getRegistration(id);
  const user = entry && (await getUserById(id));
  if (!entry || !user) notFound();
  const filters = { ...ALL_PAYMENTS, creator: user.username ?? user.login?.toLowerCase() ?? "" };
  const [extras, recent, visitors] = await Promise.all([
    creatorExtras(id),
    listPayments(filters, 1, PAYMENTS_SHOWN),
    visitorsSince(id, Date.now() - 29 * DAY_MS),
  ]);
  const name = creatorName(entry);
  const repo = user.projectUrl ? integrationRepo(user.projectUrl) : null;
  return (
    <main className="wrap max-w-4xl space-y-8 py-8 md:py-10">
      <div>
        <TextLink look="quiet" href="/admin/creators">All creators</TextLink>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <Avatar name={name} url={user.avatarUrl} className="size-14 text-lg" />
            <div className="min-w-0">
              <h1 className="font-display text-title font-semibold leading-tight tracking-heading wrap-anywhere">{name}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                <CreatorState user={entry} />
                <span className="text-sm text-muted">Joined {formatDate(user.createdAt)}</span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {user.login && <Button look="secondary" size="sm" href={`https://github.com/${user.login}`} target="_blank" rel="noreferrer">GitHub</Button>}
            {user.username && user.hiddenAt === null && <Button look="secondary" size="sm" href={`/${user.username}`} target="_blank">Open page</Button>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Received" value={formatUsd(extras.received.cents)} note="All time, after refunds" />
        <Stat label="Payments" value={extras.received.payments.toLocaleString("en-US")} note={extras.received.last ? `Last ${timeAgo(extras.received.last)}` : "None yet"} />
        <Stat label="Visitors" value={visitors.toLocaleString("en-US")} note="Last 30 days" />
        <Stat label="Badge copies" value={entry.badgeCopies.toLocaleString("en-US")} note={entry.lastCopiedAt ? `Last ${timeAgo(entry.lastCopiedAt)}` : "None yet"} />
      </div>

      <SettingsGroup title="Page">
        <SettingRow
          title="Visibility"
          line={!user.username ? "This account has no page yet."
            : user.hiddenAt !== null ? `/${user.username} has been offline since ${formatDate(user.hiddenAt)}.`
            : `/${user.username} is online.${user.listedAt !== null ? " Listed in the directory." : ""}${user.leaderboardOptIn ? " On the leaderboard." : ""}`}
          control={user.username && <PageVisibility userId={user.id} name={name} hidden={user.hiddenAt !== null} reasonMax={REASON_MAX} />}
        />
        <SettingRow title="Project" line={user.projectUrl ? <TextLink look="inline" href={user.projectUrl} target="_blank" rel="noreferrer">{user.projectName || user.projectUrl}</TextLink> : "None chosen"} control={null} />
        <SettingRow title="Payment methods" line={paymentMethods(user)} control={null} />
        <SettingRow
          title="README badge"
          line={<CreatorReadmeStatus check={entry.readmeCheck} setupDoneAt={entry.setupDoneAt} />}
          control={repo && <ReadmeScanForm repo={repo} />}
        />
      </SettingsGroup>

      <SettingsGroup title="Account">
        <SettingRow
          title="Email"
          status={entry.welcomeStatus === "failed" && <><Status state="warning" /> Welcome email failed</>}
          line={user.email ? <TextLink look="inline" href={`mailto:${user.email}`}>{user.email}</TextLink> : "Not available yet"}
          control={user.email && <Button look="secondary" size="xs" href={`/admin/emails?user=${encodeURIComponent(user.id)}`}>Emails</Button>}
        />
        <SettingRow
          title="Terms"
          line={hasCurrentConsent(user) && user.termsAcceptedAt !== null ? `Current version accepted ${formatDate(user.termsAcceptedAt)}` : "Current version not accepted yet"}
          control={null}
        />
        <SettingRow
          title="Notifications"
          line={[
            `Support emails ${user.supportEmails ? "on" : "off"}`,
            user.discordWebhookEnc ? "Discord connected" : user.discordFailedAt !== null ? "Discord stopped working" : "Discord not connected",
            extras.webhooks.total ? `${extras.webhooks.total} webhook${extras.webhooks.total === 1 ? "" : "s"}${extras.webhooks.off ? `, ${extras.webhooks.off} switched off` : ""}` : "no webhooks",
          ].join(" · ")}
          control={null}
        />
      </SettingsGroup>

      <SettingsGroup title="Latest payments">
        {recent.payments.length ? <PaymentRows payments={recent.payments} showCreator={false} /> : <p className="px-4 py-4 text-sm text-muted sm:px-5">No confirmed payments yet.</p>}
        <div className="px-4 py-3 sm:px-5"><TextLink look="quiet" href={paymentsHref(filters)}>All payments, refunds and unfinished checkouts</TextLink></div>
      </SettingsGroup>

      <SettingsGroup title="Admin history"><History actions={extras.actions} /></SettingsGroup>
    </main>
  );
}
