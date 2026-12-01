import { hasCurrentConsent } from "./consent";
import { num, query } from "./db";
import { integrationRepo } from "./readme-integration";
import type { ActivationCohort, SetupCompletionSource } from "./setup";
import { getUserById, type User } from "./users";

export type ActivationAction = "name" | "project" | "payment" | "distribution";
export type DistributionState = {
  status: "not_checked" | "pending" | "not_found_in_scope" | "unavailable" | "unknown" | "verified";
  scope: "repository" | "creator_scan" | "unknown";
  inspectedRepositories: number;
  repo: string | null;
  /** Last positive observation, never the repository's actual installation time. */
  verifiedAt: number | null;
};
export type SupportObservation = {
  confirmed: number;
  pending: number;
  unsuccessful: number;
  unclassified: number;
  firstConfirmedAt: number | null;
};
export type CreatorActivation = {
  page: { status: "draft" | "published"; coreComplete: boolean; missing: ("name" | "consent" | "project")[] };
  payment: {
    configured: { stripe: boolean; paypal: boolean; usdc: boolean };
    stripeMode: User["stripeMode"];
    liveConfigured: boolean;
    /** Saved details and historical support do not prove current provider capability. */
    capability: "unknown";
  };
  distribution: DistributionState;
  firstSupport: {
    status: "none_recorded" | "pending" | "confirmed" | "not_confirmed" | "unknown";
    confirmedAt: number | null;
    unclassifiedRecords: number;
  };
  cohort: {
    classification: ActivationCohort;
    eligibleForLiveMetrics: boolean;
    flowVersion: string | null;
    completionSource: SetupCompletionSource | "not_completed";
    setupDoneAt: number | null;
  };
  nextAction: ActivationAction | "consent" | null;
  resumeAfterConsent: ActivationAction | null;
};

type ActivationUser = Pick<User, "authId" | "username" | "displayName" | "projectUrl" | "stripeKeyEnc" | "stripeMode"
  | "paypalEmail" | "usdcAddress" | "termsVersion" | "termsAcceptedAt" | "ageConfirmedAt"
  | "activationCohort" | "setupFlowVersion" | "setupCompletionSource" | "setupDoneAt">;

/** Current independent facts, not an inferred funnel or an instruction to hide an existing public page. */
export function creatorActivation(
  user: ActivationUser,
  support: SupportObservation,
  distribution: DistributionState,
): CreatorActivation {
  const consent = hasCurrentConsent(user);
  const named = Boolean(user.username && user.displayName.trim());
  const project = Boolean(user.projectUrl);
  const configured = { stripe: Boolean(user.stripeKeyEnc), paypal: Boolean(user.paypalEmail), usdc: Boolean(user.usdcAddress) };
  const liveConfigured = configured.paypal || configured.usdc || (configured.stripe && user.stripeMode === "live");
  const missing: CreatorActivation["page"]["missing"] = [];
  if (!named) missing.push("name");
  if (!consent) missing.push("consent");
  if (!project) missing.push("project");
  const next: ActivationAction | null = !named ? "name" : !project ? "project" : !liveConfigured ? "payment"
    : distribution.status !== "verified" ? "distribution" : null;
  return {
    page: { status: user.username ? "published" : "draft", coreComplete: missing.length === 0, missing },
    payment: { configured, stripeMode: user.stripeMode, liveConfigured, capability: "unknown" },
    distribution,
    firstSupport: {
      status: support.confirmed > 0 ? "confirmed" : support.pending > 0 ? "pending"
        : support.unclassified > 0 ? "unknown" : support.unsuccessful > 0 ? "not_confirmed" : "none_recorded",
      confirmedAt: support.firstConfirmedAt,
      unclassifiedRecords: support.unclassified,
    },
    cohort: {
      classification: user.activationCohort,
      eligibleForLiveMetrics: user.activationCohort === "live" && user.authId.startsWith("github:"),
      flowVersion: user.setupFlowVersion,
      completionSource: user.setupDoneAt === null ? "not_completed" : user.setupCompletionSource,
      setupDoneAt: user.setupDoneAt,
    },
    nextAction: consent ? next : "consent",
    resumeAfterConsent: consent ? null : next,
  };
}

/** Internal server read. Callers must authorize the user/admin before requesting an account's state. */
export async function getCreatorActivation(userId: string): Promise<CreatorActivation | null> {
  const user = await getUserById(userId);
  if (!user) return null;
  const [payments, readme] = await Promise.all([
    query(`SELECT
      COUNT(*) FILTER (WHERE activation_cohort = 'live' AND stripe_mode = 'live' AND status = 'paid') AS confirmed,
      COUNT(*) FILTER (WHERE activation_cohort = 'live' AND stripe_mode = 'live' AND status = 'pending') AS pending,
      COUNT(*) FILTER (WHERE activation_cohort = 'live' AND stripe_mode = 'live' AND status IN ('failed', 'expired')) AS unsuccessful,
      COUNT(*) FILTER (WHERE activation_cohort NOT IN ('test', 'internal') AND stripe_mode <> 'test'
        AND (activation_cohort = 'unknown' OR stripe_mode NOT IN ('live', 'test')
          OR status NOT IN ('paid', 'pending', 'failed', 'expired'))) AS unclassified,
      MIN(paid_at) FILTER (WHERE activation_cohort = 'live' AND stripe_mode = 'live' AND status = 'paid') AS first_confirmed_at
      FROM donations WHERE creator_id = ?`, [userId]),
    query(`SELECT c.status, c.completed_at, c.checked_count, r.repo, r.status AS repo_status,
      r.usernames, r.last_integrated_at
      FROM (SELECT ?::text AS user_id, ?::text AS selected_repo) subject
      LEFT JOIN creator_readme_checks c ON c.user_id = subject.user_id
      LEFT JOIN readme_integrations r ON r.repo = COALESCE(c.matched_repo, subject.selected_repo)`,
    [userId, user.projectUrl ? integrationRepo(user.projectUrl) : null]),
  ]);
  const p = payments.rows[0];
  const r = readme.rows[0];
  let usernames: unknown = [];
  try { usernames = JSON.parse(String(r?.usernames ?? "[]")); } catch { /* Unknown evidence stays unknown. */ }
  const matches = Boolean(user.username && Array.isArray(usernames) && usernames.includes(user.username.toLowerCase()));
  const positive = matches && r?.repo_status === "integrated";
  const inspected = num(r?.checked_count) ?? 0;
  const distribution: DistributionState = {
    status: positive ? "verified" : r?.status === "pending" ? "pending" : r?.status === "check_failed" ? "unavailable"
      : r?.status === "not_integrated" && inspected > 0 && r.completed_at !== null ? "not_found_in_scope"
        : r?.status ? "unknown" : "not_checked",
    scope: r?.status ? "creator_scan" : r?.repo ? "repository" : "unknown",
    inspectedRepositories: positive ? Math.max(1, inspected) : inspected,
    repo: r?.repo ? String(r.repo) : null,
    verifiedAt: matches ? num(r?.last_integrated_at) : null,
  };
  return creatorActivation(user, {
    confirmed: num(p?.confirmed) ?? 0, pending: num(p?.pending) ?? 0,
    unsuccessful: num(p?.unsuccessful) ?? 0, unclassified: num(p?.unclassified) ?? 0,
    firstConfirmedAt: num(p?.first_confirmed_at),
  }, distribution);
}
