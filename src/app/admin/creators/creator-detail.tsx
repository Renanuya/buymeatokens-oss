import type { ReactNode } from "react";
import { Avatar } from "@/components/avatar";
import { CreatorReadmeStatus } from "@/components/creator-readme-status";
import { Message } from "@/components/form-message";
import { SolidGlyph } from "@/components/glyph";
import { PageTitle } from "@/components/page-title";
import { Button } from "@/components/ui/button";
import { Heading } from "@/components/ui/heading";
import { TextLink } from "@/components/ui/text-link";
import { ALL_PAYMENTS, REASON_MAX, creatorExtras, listPayments, type AdminAction } from "@/lib/admin-panel";
import { hasCurrentConsent } from "@/lib/consent";
import { getRegistration } from "@/lib/creator-activity";
import { formatDate, formatUsd, timeAgo } from "@/lib/format";
import { DAY_MS, visitorsSince } from "@/lib/page-visits";
import { integrationRepo } from "@/lib/readme-integration";
import { USDC_PAUSED } from "@/lib/usdc-status";
import { getUserById, type User } from "@/lib/users";
import { ReadmeScanForm } from "../readme/scan-form";
import { SparkBars } from "../spark-bars";
import { CreatorTag, creatorName, creatorState } from "./creator-rows";
import { LookSwitchOff } from "./[id]/look-switch-off";
import { PageVisibility } from "./[id]/page-visibility";

/** Everything the admin area shows about one creator, or null when there is no such GitHub account. */
export async function loadCreator(id: string, payments: number) {
  const entry = await getRegistration(id);
  const user = entry && (await getUserById(id));
  if (!entry || !user) return null;
  const filters = { ...ALL_PAYMENTS, creator: user.username ?? user.login?.toLowerCase() ?? "" };
  const [extras, recent, visitors] = await Promise.all([
    creatorExtras(id),
    listPayments({ ...filters, creatorId: id }, 1, payments),
    visitorsSince(id, Date.now() - 29 * DAY_MS),
  ]);
  return { entry, user, filters, extras, recent, visitors, name: creatorName(entry) };
}
export type CreatorData = NonNullable<Awaited<ReturnType<typeof loadCreator>>>;

export function CreatorHead({ data: { entry, user, name }, heading, children }: { data: CreatorData; heading: "h1" | "h2"; children?: ReactNode }) {
  return (
    <div className="flex min-w-0 items-start gap-4">
      <Avatar name={name} url={user.avatarUrl} size={heading === "h1" ? "lg" : "md"} />
      {/* A name can be one long word: it breaks instead of pushing the page sideways. */}
      <div className="min-w-0 flex-1 wrap-anywhere">
        {heading === "h1" ? <PageTitle title={name} /> : <Heading size="card">{name}</Heading>}
        <p className="mt-1.5 text-sm wrap-anywhere text-muted">{user.username ? `/${user.username}` : `@${user.login ?? "unknown"}`}</p>
        <p className="mt-2 text-sm"><CreatorTag value={creatorState(entry)} /></p>
      </div>
      {children}
    </div>
  );
}

export function CreatorActions({ data: { user, name } }: { data: CreatorData }) {
  return (
    <div className="flex flex-wrap items-start gap-2">
      {user.username && user.hiddenAt === null && (
        <Button look="secondary" size="sm" href={`/${user.username}`} target="_blank"><SolidGlyph name="external-link" />Open page</Button>
      )}
      {user.login && (
        <Button look="secondary" size="sm" href={`https://github.com/${user.login}`} target="_blank" rel="noreferrer"><SolidGlyph name="github" />GitHub</Button>
      )}
      {user.username && <PageVisibility userId={user.id} name={name} hidden={user.hiddenAt !== null} reasonMax={REASON_MAX} />}
      {(user.look || user.lookOffAt !== null) && <LookSwitchOff userId={user.id} name={name} off={user.lookOffAt !== null} reasonMax={REASON_MAX} />}
    </div>
  );
}

/** What the creator received, how often and who came by, and the support of the last 30 days as bars. */
export function CreatorNumbers({ data: { extras, visitors } }: { data: CreatorData }) {
  const { received, days } = extras;
  const month = days.reduce((sum, day) => sum + day.cents, 0);
  const figures = [
    { label: "Received", value: formatUsd(received.cents) },
    { label: "Payments", value: received.payments.toLocaleString("en-US") },
    { label: "Visitors, 30d", value: visitors.toLocaleString("en-US") },
  ];
  return (
    <div className="@container">
      {/* One under the other where the boxes are too narrow for an amount: on phones and beside the list. */}
      <dl className="grid divide-y divide-line rounded-xl border border-line @md:grid-cols-3 @md:divide-x @md:divide-y-0">
        {figures.map((figure) => (
          <div key={figure.label} className="flex min-w-0 items-center justify-between gap-3 px-3 py-2.5 @md:flex-col @md:items-start @md:gap-1">
            <dt className="text-sm text-muted">{figure.label}</dt>
            <dd className="font-display text-xl font-semibold whitespace-nowrap tracking-heading tabular-nums">{figure.value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-5">
        <p className="flex justify-between gap-3 text-sm text-muted">Support, last 30 days <span className="font-semibold tabular-nums text-ink">{formatUsd(month)}</span></p>
        <SparkBars values={days.map((day) => day.cents)} className="mt-3 h-16 w-full" />
        <p className="mt-2 flex justify-between text-2xs font-medium text-muted"><span>{formatDate(days[0].start)}</span><span>Today</span></p>
      </div>
    </div>
  );
}

/** How the creator can be paid. Never the address, email or key itself: an admin doesn't need them here. */
function paymentMethods(user: User): string {
  const methods = [
    user.paypalEmail && "PayPal",
    user.stripeKeyEnc && (user.stripeMode === "test" ? "Stripe (test mode)" : "Stripe"),
    user.usdcAddress && (USDC_PAUSED ? "USDC (paused, takes no payments)" : "USDC"),
  ].filter(Boolean);
  return methods.join(", ") || "None connected";
}

/** The account as names and values. */
export function CreatorFacts({ data: { entry, user, extras } }: { data: CreatorData }) {
  const repo = user.projectUrl ? integrationRepo(user.projectUrl) : null;
  const facts: { label: string; value: ReactNode }[] = [
    {
      label: "Page",
      value: !user.username ? "None yet"
        : user.hiddenAt !== null ? `Offline since ${formatDate(user.hiddenAt)}`
        : ["Online", user.listedAt !== null && "in the directory", user.leaderboardOptIn && !user.hideNumbers && "on the leaderboard"].filter(Boolean).join(", "),
    },
    { label: "Project", value: user.projectUrl ? <TextLink look="inline" href={user.projectUrl} target="_blank" rel="noreferrer">{user.projectName || user.projectUrl}</TextLink> : "None chosen" },
    { label: "Paid with", value: paymentMethods(user) },
    {
      label: "Email",
      value: user.email ? (
        <>
          <TextLink look="inline" href={`mailto:${user.email}`}>{user.email}</TextLink>
          {entry.emailFailed && <Message tone="warning" className="mt-1">{entry.welcomeStatus === "failed" ? "Welcome email failed" : "An automatic email failed"}</Message>}
          <div className="mt-1"><TextLink look="quiet" href={`/admin/emails?creator=${encodeURIComponent(user.username ?? user.login ?? "")}`}>See our emails</TextLink></div>
        </>
      ) : "Not available yet",
    },
    {
      label: "README badge",
      value: (
        <div className="grid gap-2">
          <CreatorReadmeStatus check={entry.readmeCheck} setupDoneAt={entry.setupDoneAt} />
          {repo && <ReadmeScanForm repo={repo} />}
        </div>
      ),
    },
    { label: "Badge copies", value: entry.badgeCopies ? `${entry.badgeCopies.toLocaleString("en-US")}, last ${timeAgo(entry.lastCopiedAt!)}` : "None yet" },
    {
      label: "Notifications",
      value: [
        `Emails ${user.supportEmails ? "on" : "off"}`,
        user.discordWebhookEnc ? "Discord connected" : user.discordFailedAt !== null ? "Discord stopped working" : null,
        extras.webhooks.total ? `${extras.webhooks.total} webhook${extras.webhooks.total === 1 ? "" : "s"}${extras.webhooks.off ? `, ${extras.webhooks.off} switched off` : ""}` : null,
      ].filter(Boolean).join(", "),
    },
    { label: "Terms", value: hasCurrentConsent(user) && user.termsAcceptedAt !== null ? `Accepted ${formatDate(user.termsAcceptedAt)}` : "Current version not accepted yet" },
    ...(extras.openReports ? [{
      label: "Reports",
      value: <TextLink look="inline" href="/admin/reports">{extras.openReports.toLocaleString("en-US")} open</TextLink>,
    }] : []),
    { label: "Joined", value: formatDate(user.createdAt) },
  ];
  return (
    <dl className="divide-y divide-line text-sm">
      {facts.map((fact) => (
        <div key={fact.label} className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-x-4 py-2.5">
          <dt className="text-muted">{fact.label}</dt>
          <dd className="wrap-anywhere">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}

const ACTION: Record<string, string> = {
  hide_page: "Page hidden",
  show_page: "Page put back online",
  look_off: "Own look switched off",
  look_on: "Own look switched back on",
  publish_article: "Article published",
  return_article: "Article sent back",
  take_down_article: "Article taken down",
  remove_supporter_text: "A supporter's name and message removed",
};

export function CreatorHistory({ actions }: { actions: AdminAction[] }) {
  if (!actions.length) return <p className="py-2.5 text-sm text-muted">Nothing has been done to this account from the admin area.</p>;
  return (
    <ul className="divide-y divide-line text-sm">
      {actions.map((entry) => (
        <li key={entry.id} className="py-2.5">
          <p className="font-semibold">{ACTION[entry.action] ?? entry.action}</p>
          {entry.reason && <p className="wrap-anywhere">{entry.reason}</p>}
          <p className="text-muted">{entry.by ? `@${entry.by}` : "A former admin"}, {formatDate(entry.at)}</p>
        </li>
      ))}
    </ul>
  );
}
