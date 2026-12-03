import Link from "next/link";
import { PageTitle } from "@/components/page-title";
import { aiDraftEnabled } from "@/lib/ai-draft";
import { appUrl } from "@/lib/config";
import { CATEGORIES, LANGUAGES, languageFromGitHub } from "@/lib/directory";
import { formatDate } from "@/lib/format";
import { repoStats, topRepos } from "@/lib/github";
import { githubRepo } from "@/lib/profile";
import { requireCreator } from "@/lib/session";
import {
  hasPaymentMethod,
  nextUsernameChangeAt,
  oldHandleRedirectsUntil,
  USERNAME_CHANGE_COOLDOWN_DAYS,
  USERNAME_REDIRECT_DAYS,
} from "@/lib/users";
import { SettingsList } from "./settings-list";

/** "Make it yours": every page detail as one row that opens where it is. Payments and account settings have their own tabs. */
export default async function SettingsPage() {
  const user = await requireCreator();
  const repo = githubRepo(user.projectUrl);
  const [repos, stats] = await Promise.all([
    user.login ? topRepos(user.login) : Promise.resolve([]),
    // Only for the directory's language suggestion, which follows the linked repo until the creator picks one.
    !user.projectLanguage && repo ? repoStats(repo).catch(() => null) : Promise.resolve(null),
  ]);
  const nextChange = nextUsernameChangeAt(user);
  const redirectsUntil = oldHandleRedirectsUntil(user.usernameChangedAt);

  return (
    <div className="space-y-10">
      <PageTitle eyebrow="Your page" title="Make it yours.">
        What supporters see at /{user.username}. Open a row to change it.
      </PageTitle>
      <SettingsList
        details={{
          displayName: user.displayName,
          projectUrl: user.projectUrl ?? "",
          projectName: user.projectName ?? "",
          bio: user.bio,
          tokenUse: user.tokenUse,
          thankYou: user.thankYou,
          goalUnits: user.goalUnits,
          goalPeriod: user.goalPeriod,
          socials: user.socials,
        }}
        repos={repos}
        aiDrafts={aiDraftEnabled()}
        address={{
          host: new URL(appUrl()).host,
          current: user.username,
          nextChange: nextChange === null ? null : formatDate(nextChange),
          redirectsUntil: redirectsUntil === null ? null : formatDate(redirectsUntil),
          cooldownDays: USERNAME_CHANGE_COOLDOWN_DAYS,
          redirectDays: USERNAME_REDIRECT_DAYS,
        }}
        directory={{
          categories: [...CATEGORIES],
          languages: [...LANGUAGES],
          initial: {
            listed: user.listedAt !== null,
            category: user.projectCategory ?? "",
            language: user.projectLanguage ?? languageFromGitHub(stats?.language),
          },
          ready: hasPaymentMethod(user) && Boolean(user.projectName?.trim() || user.bio.trim()),
        }}
      />
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6 text-sm">
        <p className="text-muted">Download your payment history, or delete your account and your page.</p>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <Link href="/dashboard/account" className="font-semibold text-ink underline underline-offset-4">
            Account &amp; data
          </Link>
          <Link href="/dashboard/account#delete-account" className="font-semibold text-red-700 underline underline-offset-4">
            Delete my account
          </Link>
        </div>
      </div>
    </div>
  );
}
