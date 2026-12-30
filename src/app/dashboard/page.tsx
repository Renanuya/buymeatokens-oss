import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { BillingBanner } from "@/components/billing-banner";
import { LinkField } from "@/components/copy-field";
import { SupportItem, goalPercent } from "@/components/creator-profile";
import { ReadmeTools } from "@/components/readme-tools";
import { CreatorBadges } from "@/components/early-supporter-badge";
import { EmptyState } from "@/components/empty-state";
import { EarningsCard } from "./earnings-card";
import { AlertsCard } from "./alerts-card";
import { RepoNotices } from "./repo-notices";
import { SolidGlyph, PaymentMark } from "@/components/glyph";
import { ArrowUpRight } from "@/components/icons";
import { PageTitle } from "@/components/page-title";
import { Reveal } from "@/components/reveal";
import { ShareButtons } from "@/components/share-buttons";
import { planState } from "@/lib/billing";
import { appUrl } from "@/lib/config";
import { articlesBy } from "@/lib/articles";
import { isContributor } from "@/lib/contributors";
import { isSeededDemoCreator } from "@/lib/demo-seed";
import { earningsHistory, getStats, goalReached as progressOf, listRecentPaid } from "@/lib/donations";
import { visitorsSince } from "@/lib/page-visits";
import { formatTokens, formatUsd, shortName } from "@/lib/format";
import { supportCents } from "@/lib/pricing";
import { githubRepo } from "@/lib/profile";
import { readmeAnswerNotice } from "@/lib/readme-answer";
import { storedStripeKeyLast4 } from "@/lib/payment-secrets";
import { syncCreator } from "@/lib/reconcile";
import { listRepoNotices } from "@/lib/repo-notices";
import { reportError } from "@/lib/ops";
import { SETUP_STEPS, resumePath, setupProgress } from "@/lib/setup";
import { requireCreator } from "@/lib/session";
import { USDC_PAUSED } from "@/lib/usdc-status";
import { getUserById, hasPaymentMethod } from "@/lib/users";
import { Button, buttonClass } from "@/components/ui/button";
import { Card, CardHead, NightLabel } from "@/components/ui/card";
import { Heading } from "@/components/ui/heading";
import { IconTile } from "@/components/ui/icon-tile";
import { Pill, Status } from "@/components/ui/status";
import { TextLink } from "@/components/ui/text-link";

const DASHBOARD_SYNC_BUDGET_MS = 3_000;
const RECENT_SHOWN = 5;
/** A card's title that a link can point at (#readme-badge). */
const LINKED_HEAD = "*:scroll-mt-8";

/** Up to this weight, the list and Stream alerts together are about as tall as the Payments and Get found cards. */
const SHORT_LIST_WEIGHT = 6.5;

/** Roughly how tall the list is, in plain rows: a message adds about half a row, a reply about one. */
const listWeight = (rows: { message: string; reply: string | null }[]) =>
  rows.reduce((sum, row) => sum + 1 + (row.message ? 0.5 : 0) + (row.reply ? 1 : 0), 0);

export default async function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sessionUser = await requireCreator();
  // Pick up payments whose supporters closed the tab before returning to the thank-you page. Stripe gets a short
  // budget so a slow Stripe can't keep the dashboard from loading; what's left is checked on the next visit or by cron.
  await syncCreator(sessionUser, AbortSignal.timeout(DASHBOARD_SYNC_BUDGET_MS)).catch((error) =>
    reportError("[dashboard sync]", error),
  );
  const user = (await getUserById(sessionUser.id)) ?? sessionUser;
  const username = sessionUser.username!;

  const mode = user.stripeMode ?? "live";
  const hasGoal = user.goalUnits !== null && user.goalStartedAt !== null;
  const [stats, recent, goalReached, history, contributor, visitors, repoNotices, articles] = await Promise.all([
    getStats(user.id, mode),
    listRecentPaid(user.id, null, RECENT_SHOWN),
    progressOf(user),
    earningsHistory(user.id, mode),
    isContributor(isSeededDemoCreator(user) ? null : user.login),
    visitorsSince(user.id, Date.now() - 29 * 86_400_000).catch(() => null),
    listRepoNotices(user).catch(() => []),
    articlesBy(user.id).catch(() => []),
  ]);
  const setupDone = user.setupDoneAt !== null;
  const stepsDone = setupProgress(user);
  const nextStep = SETUP_STEPS[stepsDone];

  const base = appUrl();
  const host = new URL(base).host;
  const pageUrl = `${base}/${username}`;
  const firstName = shortName(user.displayName) || username;
  const payments = [
    { method: "paypal" as const, title: "PayPal", color: "text-paypal-mark", detail: user.paypalEmail },
    {
      method: "usdc" as const,
      title: "USDC on Base",
      color: USDC_PAUSED ? "text-muted" : "text-usdc-mark",
      detail: user.usdcAddress ? `${user.usdcAddress.slice(0, 6)}…${user.usdcAddress.slice(-4)}` : null,
    },
    {
      method: "stripe" as const,
      title: "Stripe",
      color: "text-stripe-mark",
      detail: user.stripeKeyEnc ? `Cards · ${mode} mode · key ••••${storedStripeKeyLast4(user.stripeKeyEnc) ?? "····"}` : null,
    },
  ];

  // Beside a short list there is room for Stream alerts under it. A long one fills its column, so the card takes a row
  // of its own.
  const shortList = listWeight(recent) <= SHORT_LIST_WEIGHT;

  return (
    <div className="space-y-4">
      {/* The creator's badges sit under their name, as on their page. */}
      <Reveal className="mb-8 flex items-center gap-4 sm:gap-5">
        <Avatar name={user.displayName} url={user.avatarUrl} size="lg" />
        <div className="min-w-0">
          <PageTitle title={<>Hey {firstName}.</>} />
          <div className="mt-3 empty:hidden">
            <CreatorBadges lifetimeFreeAt={user.lifetimeFreeGrantedAt} contributor={contributor} writer={articles.length > 0} />
          </div>
        </div>
      </Reveal>

      {!setupDone && (
        <Reveal className="flex flex-col gap-6 card-inset rounded-panel bg-lilac md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <p className="eyebrow flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-primary" />
              Setup · {stepsDone} of {SETUP_STEPS.length} done
            </p>
            <Heading as="p" size="section" className="mt-3">Finish setting up your page.</Heading>
            <p className="mt-2 max-w-md text-sm text-muted">
              {nextStep ? `Next up: ${nextStep.label.toLowerCase()}. ` : ""}Your progress is saved.
            </p>
            <div className="mt-5 grid max-w-sm gap-1.5" style={{ gridTemplateColumns: `repeat(${SETUP_STEPS.length}, minmax(0, 1fr))` }} aria-hidden>
              {SETUP_STEPS.map((step, i) => (
                <span key={step.slug} className={`h-1 rounded-full ${i < stepsDone ? "bg-chart-fill" : "bg-surface"}`} />
              ))}
            </div>
          </div>
          <Button look="primary" href={resumePath(user)} className="group self-start md:self-auto">
            Continue setup
            <SolidGlyph name="arrow-right" className="size-3 transition-transform duration-300 group-hover:translate-x-0.5" />
          </Button>
        </Reveal>
      )}

      {setupDone && !hasPaymentMethod(user) && (
        <Reveal>
          <Card inset="standard" tone="night" className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <NightLabel>One last step</NightLabel>
              <Heading as="p" size="section" className="mt-3">
                Set up payments to start receiving <span className="text-fuel-text">fuel.</span>
              </Heading>
              <p className="mt-2 max-w-md text-sm text-muted">
                {USDC_PAUSED ? "USDC is inactive for now. " : ""}Add PayPal and you&apos;re live in 30 seconds, or connect Stripe for cards.
              </p>
            </div>
            <Button look="primary" href="/dashboard/stripe" className="group self-start md:self-auto">
              Set up payments
              <SolidGlyph name="arrow-right" className="size-3 transition-transform duration-300 group-hover:translate-x-0.5" />
            </Button>
          </Card>
        </Reveal>
      )}

      <RepoNotices notices={repoNotices} />

      <BillingBanner state={planState(user)} />

      {/* Both columns end on the same line in every row: the chart, the list and the last card of a stack grow to match. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:grid-rows-[auto_1fr_auto]">
        <Reveal delay={60} className="flex flex-col lg:col-span-7">
          <EarningsCard history={history} lifetime={stats} now={Date.now()} />
          {mode === "test" && user.stripeKeyEnc && (
            <p className="mt-2 text-xs text-accent-text">Showing test-mode numbers. Switch to a live key to go public.</p>
          )}
        </Reveal>
        <div className="flex flex-col gap-4 lg:col-span-5">
          <Reveal delay={90}>
            <Card inset="standard">
              <CardHead title="Token goal">
                {hasGoal && <TextLink look="quiet" href="/dashboard/settings#goal">Edit</TextLink>}
              </CardHead>
              {/* Both states share one layout, so the card keeps its height and the Your page card below doesn't
                  stretch into an empty block when there is no goal. */}
              {hasGoal ? (
                <div className="mt-4 flex items-center gap-5 max-xs:gap-3.5 big-text:flex-col big-text:items-start">
                  <GoalRing percent={goalPercent(goalReached, user.goalUnits!)} />
                  <div className="min-w-0">
                    <p className="font-display text-2xl font-semibold tracking-heading tabular-nums">
                      {formatTokens(goalReached)} <span className="text-muted">/ {formatTokens(user.goalUnits!)}</span>
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      {formatUsd(supportCents(user.goalUnits!))} of support
                      {user.goalPeriod === "monthly" && ", this month"}
                    </p>
                    <p className="mt-3 flex">
                      <Pill tone={goalReached >= user.goalUnits! ? "accent" : "quiet"} className="inline-flex items-center gap-1">
                        <SolidGlyph name="trending" className="size-3" />
                        {goalReached >= user.goalUnits! ? "Goal reached" : `${formatTokens(user.goalUnits! - goalReached)} to go`}
                      </Pill>
                    </p>
                  </div>
                </div>
              ) : (
                <div className="mt-4 flex items-center gap-5 max-xs:gap-3.5">
                  <GoalRing percent={null} />
                  <div className="min-w-0">
                    <p className="font-semibold">No goal yet</p>
                    <p className="mt-1 text-sm text-muted">A goal adds a progress bar to your page.</p>
                    <Button look="secondary" size="xs" href="/dashboard/settings#goal" className="mt-3">
                      Set a goal
                      <SolidGlyph name="arrow-right" className="size-3" />
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          </Reveal>
          <Reveal delay={150}>
            <Card inset="standard" className="h-full">
              <CardHead title="Your page">
                {visitors !== null && (
                  <TextLink look="quiet" href="/dashboard/analytics">
                    {visitors.toLocaleString("en-US")} {visitors === 1 ? "visitor" : "visitors"} · 30 days
                  </TextLink>
                )}
              </CardHead>
              <div className="mt-4">
                <LinkField href={pageUrl}>
                  <span className="text-muted">{host}/</span>
                  <span className="font-semibold text-ink">{username}</span>
                </LinkField>
                <ShareButtons url={pageUrl} className="mt-2" />
              </div>
            </Card>
          </Reveal>
        </div>

        <Reveal delay={120} className="lg:col-span-7">
          <Card inset="standard" className="flex h-full flex-col">
            <CardHead title="Recent support" id="recent-support" className={LINKED_HEAD}>
              <TextLink look="quiet" href={`/${username}#supporters`} className="inline-flex items-center gap-1">
                See on your page <ArrowUpRight />
              </TextLink>
            </CardHead>
            {recent.length === 0 ? (
              <EmptyState
                variant="inline"
                icon={<SolidGlyph name="heart" className="size-5" />}
                title="No support yet"
                hint="Share your page or add the badge to your README to get the first tokens rolling in."
              >
                <ShareButtons url={pageUrl} className="mt-5 w-full max-w-sm" />
              </EmptyState>
            ) : (
              <ul className="mt-2 divide-y divide-line *:last:pb-0">
                {recent.map((d) => (
                  <SupportItem
                    key={d.id}
                    name={d.supporterName}
                    units={d.units}
                    message={d.message}
                    at={d.paidAt ?? d.createdAt}
                    amountCents={d.amountCents}
                    refundedCents={d.refundedCents}
                    test={d.stripeMode === "test"}
                    compact
                    thread={{
                      donationId: d.id,
                      reply: d.reply,
                      repliedAt: d.repliedAt,
                      liked: d.likedAt !== null,
                      creator: { name: user.displayName || username, avatarUrl: user.avatarUrl },
                      owner: true,
                    }}
                  />
                ))}
              </ul>
            )}
          </Card>
        </Reveal>
        <div className={`flex flex-col gap-4 lg:col-span-5 [&>:last-child]:flex-1 ${shortList ? "lg:row-span-2" : ""}`}>
          <Reveal delay={210}>
            <Card inset="standard">
              <CardHead title="Payments"><TextLink look="quiet" href="/dashboard/stripe">Manage</TextLink></CardHead>
              <ul className="mt-4 space-y-2">
                {payments.map((m) => {
                  const paused = USDC_PAUSED && m.method === "usdc";
                  const row = "flex min-h-15 items-center gap-3 rounded-xl border border-line px-3 py-2.5";
                  const about = (
                    <>
                      <IconTile size="sm" tone="quiet"><PaymentMark method={m.method} className={`size-4 ${m.color}`} /></IconTile>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold leading-5">{m.title}</span>
                        <span className="block truncate text-xs text-muted">{paused ? "Inactive for now" : (m.detail ?? "Not set up")}</span>
                      </span>
                    </>
                  );
                  return (
                    <li key={m.method}>
                      {m.detail && !paused ? (
                        <div className={row}>
                          {about}
                          <span className="inline-flex items-center gap-1.5 text-note text-muted"><Status state="on" /> On</span>
                        </div>
                      ) : (
                        <Link href={`/dashboard/stripe#${m.method}`} className={`${row} transition hover:border-button-hover-edge`}>
                          {about}
                          <span className={buttonClass("secondary", "xs")}>{paused ? "Why?" : "Set up"}</span>
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Card>
          </Reveal>
          <Reveal delay={270}>
            <Card inset="standard" className="flex h-full flex-col">
              <CardHead title="Get found" id="readme-badge" className={LINKED_HEAD} />
              <ReadmeTools
                username={username}
                pageUrl={pageUrl}
                base={base}
                hasGoal={hasGoal}
                numbersHidden={user.hideNumbers}
                repo={githubRepo(user.projectUrl)}
                notice={readmeAnswerNotice(await searchParams, user.id, githubRepo(user.projectUrl))}
              />
            </Card>
          </Reveal>
        </div>
        {/* One place in the tree for both layouts: the card holds a URL that is shown once, and must not remount. */}
        <Reveal delay={285} className={shortList ? "lg:col-span-7 lg:col-start-1 lg:row-start-3" : "lg:col-span-12"}>
          <Card inset="standard">
            <CardHead title="Stream alerts" />
            <AlertsCard enabled={user.alertsEnabled} />
          </Card>
        </Reveal>
      </div>
    </div>
  );
}

// The ring's round ends reach this far past the arc, together, in percent of the circle: 11 of its 314 units.
const RING_ENDS = 3.5;

/** The arc to draw for a goal, so that it looks as long as it says. Under 100% a gap always stays visible. */
const ringArc = (percent: number) => (percent >= 100 ? 100 : Math.max(0.1, Math.min(percent, 97) - RING_ENDS));

/** A progress ring in iris, filling in on load. Without a goal (`null`) it is the empty track with the goal mark. */
function GoalRing({ percent }: { percent: number | null }) {
  return (
    <div className="relative size-28 shrink-0 max-xs:size-24">
      <svg viewBox="4.5 4.5 111 111" className="size-full -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r="50" fill="none" strokeWidth="11" className="stroke-tile" />
        {percent !== null && percent > 0 && (
          <circle
            cx="60"
            cy="60"
            r="50"
            fill="none"
            strokeWidth="11"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray={`${ringArc(percent)} 100`}
            strokeDashoffset={-RING_ENDS / 2}
            className="ring-fill stroke-chart-fill"
          />
        )}
      </svg>
      {percent === null ? (
        <span className="absolute inset-0 grid place-items-center text-accent-text">
          <SolidGlyph name="goal" className="size-5" />
        </span>
      ) : (
        <p className="absolute inset-0 grid place-items-center font-display text-2xl font-semibold tracking-heading tabular-nums">
          {percent}%
        </p>
      )}
    </div>
  );
}
