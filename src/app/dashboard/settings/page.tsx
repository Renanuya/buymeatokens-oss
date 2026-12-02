import Link from "next/link";
import { PageTitle } from "@/components/page-title";
import { aiDraftEnabled } from "@/lib/ai-draft";
import { appUrl } from "@/lib/config";
import { CATEGORIES, LANGUAGES, languageFromGitHub } from "@/lib/directory";
import { loadCreatorPage } from "@/lib/creator-page-data";
import { formatDate } from "@/lib/format";
import { topRepos } from "@/lib/github";
import { requireCreator } from "@/lib/session";
import {
  hasPaymentMethod,
  nextUsernameChangeAt,
  oldHandleRedirectsUntil,
  USERNAME_CHANGE_COOLDOWN_DAYS,
  USERNAME_REDIRECT_DAYS,
} from "@/lib/users";
import { DirectoryCard } from "./directory-card";
import { HandleCard } from "./handle-card";
import { ProfileForm } from "./profile-form";

export default async function SettingsPage() {
  const user = await requireCreator();
  const [repos, page] = await Promise.all([user.login ? topRepos(user.login) : Promise.resolve([]), loadCreatorPage(user)]);
  const nextChange = nextUsernameChangeAt(user);
  const redirectsUntil = oldHandleRedirectsUntil(user.usernameChangedAt);

  return (
    <div className="space-y-10">
      <PageTitle eyebrow="Your page" title="Make it yours.">
        What supporters see at /{user.username}.
      </PageTitle>
      <ProfileForm
        repos={repos}
        page={page}
        aiDrafts={aiDraftEnabled()}
        defaults={{
          displayName: user.displayName,
          bio: user.bio,
          priceUsd: Math.round(user.unitPriceCents / 100),
          projectUrl: user.projectUrl ?? "",
          projectName: user.projectName ?? "",
          tokenUse: user.tokenUse,
          thankYou: user.thankYou,
          goalUnits: user.goalUnits,
          goalPeriod: user.goalPeriod,
          socials: user.socials,
        }}
      />
      <DirectoryCard
        categories={CATEGORIES}
        languages={LANGUAGES}
        initial={{
          listed: user.listedAt !== null,
          category: user.projectCategory ?? "",
          // Until the creator saves a pick, the language suggested is the one GitHub reports for the linked repo.
          language: user.projectLanguage ?? languageFromGitHub(page.repo?.language),
        }}
        ready={hasPaymentMethod(user) && Boolean(user.projectName?.trim() || user.bio.trim())}
      />
      <HandleCard
        host={new URL(appUrl()).host}
        current={user.username}
        nextChange={nextChange === null ? null : formatDate(nextChange)}
        redirectsUntil={redirectsUntil === null ? null : formatDate(redirectsUntil)}
        cooldownDays={USERNAME_CHANGE_COOLDOWN_DAYS}
        redirectDays={USERNAME_REDIRECT_DAYS}
      />
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6 text-sm">
        <p className="text-muted">Download your payment history, or delete your account and your page.</p>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <Link href="/dashboard/account" className="font-semibold text-ink underline underline-offset-4">
            Account &amp; data
          </Link>
          <Link href="/dashboard/account#delete-account" className="font-semibold text-danger-text underline underline-offset-4">
            Delete my account
          </Link>
        </div>
      </div>
    </div>
  );
}
