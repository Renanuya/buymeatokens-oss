import { SUPPORTERS_SHOWN, type CreatorPageModel } from "@/components/creator-page";
import { articlesBy } from "./articles";
import { isContributor } from "./contributors";
import { rememberRepoLanguage } from "./directory";
import { getStats, goalReached, listRecentPaid } from "./donations";
import { repoStats } from "./github";
import { reportError } from "./ops";
import { pageMode } from "./page-mode";
import { ENGLISH, type T } from "./i18n/text";
import { SUPPORT_BUNDLES } from "./pricing";
import { githubRepo } from "./profile";
import { USDC_PAUSED_REASON } from "./usdc-status";
import { hasPaymentMethod, type User } from "./users";

/** Everything the public page shows for `creator`, with the latest `supporters`, read from the database and GitHub. */
export async function loadCreatorPage(creator: User, supporters = SUPPORTERS_SHOWN, t: T = ENGLISH): Promise<CreatorPageModel> {
  const mode = pageMode(creator);
  const hasGoal = creator.goalUnits !== null && creator.goalStartedAt !== null;
  const repo = creator.projectUrl ? githubRepo(creator.projectUrl) : null;
  const [stats, recent, reached, repoInfo, contributor, articles] = await Promise.all([
    getStats(creator.id, mode),
    listRecentPaid(creator.id, mode, supporters),
    goalReached(creator),
    repo ? repoStats(repo) : Promise.resolve(null),
    isContributor(creator.login),
    articlesBy(creator.id).catch(() => []),
  ]);

  await rememberRepoLanguage(creator, repoInfo?.language).catch((error) => reportError("[directory] repo language", error));

  const name = creator.displayName || creator.username || "";
  const disabledReason = hasPaymentMethod(creator)
    ? null
    : creator.usdcAddress
      ? USDC_PAUSED_REASON
      : t("{name} hasn't connected payments yet. Check back soon!", { name });

  return {
    username: creator.username ?? "",
    name,
    avatarUrl: creator.avatarUrl,
    bio: creator.bio,
    tokenUse: creator.tokenUse,
    thankYou: creator.thankYou,
    projectUrl: creator.projectUrl,
    projectName: creator.projectName,
    socials: creator.socials,
    goal: hasGoal ? { units: creator.goalUnits!, reached, period: creator.goalPeriod } : null,
    lifetimeFreeAt: creator.lifetimeFreeGrantedAt,
    contributor,
    articles,
    stats: { units: stats.units, supporters: stats.supporters },
    hideNumbers: creator.hideNumbers,
    amounts: creator.supportAmounts ?? [...SUPPORT_BUNDLES],
    repo: repoInfo,
    supporters: recent.map((d) => ({
      id: d.id,
      name: d.supporterName,
      units: d.units,
      message: d.message,
      at: d.paidAt ?? d.createdAt,
      reply: d.reply,
      repliedAt: d.repliedAt,
      likedAt: d.likedAt,
    })),
    payments: {
      cardEnabled: Boolean(creator.stripeKeyEnc),
      paypalEnabled: Boolean(creator.paypalEmail),
      usdcAddress: creator.usdcAddress,
      disabledReason,
    },
  };
}
