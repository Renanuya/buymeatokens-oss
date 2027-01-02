import type { Metadata } from "next";
import { TextLink } from "@/components/ui/text-link";
import { aiDraftEnabled } from "@/lib/ai-draft";
import { hasPremium } from "@/lib/billing";
import { appUrl } from "@/lib/config";
import { loadCreatorPage } from "@/lib/creator-page-data";
import { CATEGORIES, LANGUAGES, languageFromGitHub } from "@/lib/directory";
import { getStats } from "@/lib/donations";
import { formatDate } from "@/lib/format";
import { topRepos } from "@/lib/github";
import { pageMode } from "@/lib/page-mode";
import { githubRepo } from "@/lib/profile";
import { readmeAnswerNotice } from "@/lib/readme-answer";
import { requireCreator } from "@/lib/session";
import {
  hasPaymentMethod,
  nextUsernameChangeAt,
  oldHandleRedirectsUntil,
  USERNAME_CHANGE_COOLDOWN_DAYS,
  USERNAME_REDIRECT_DAYS,
} from "@/lib/users";
import { PageEditor } from "./page-editor";
import { HiddenWhilePreviewing, PreviewScope } from "./preview-scope";
import { LookSettings, PageSettings } from "./settings-list";

export const metadata: Metadata = { title: "Page" };

/**
 * The Page tab: the creator's real page, edited where each part sits (src/app/dashboard/settings/page-editor.tsx),
 * with its look above it and the settings that aren't on the page (its address, the directory listing, the support amounts and the support numbers) under it. Payments and the account have
 * their own tabs.
 */
export default async function SettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireCreator();
  const [repos, page, stats] = await Promise.all([
    user.login ? topRepos(user.login) : Promise.resolve([]),
    loadCreatorPage(user),
    getStats(user.id, pageMode(user)),
  ]);
  const nextChange = nextUsernameChangeAt(user);
  const redirectsUntil = oldHandleRedirectsUntil(user.usernameChangedAt);
  const host = new URL(appUrl()).host;
  // Back from "Add to README" (src/app/readme-badge-actions.ts), the answer shows under the project.
  const repo = githubRepo(user.projectUrl);
  const readme = { repo, badgeSrc: `/api/badge/${user.username}`, notice: readmeAnswerNotice(await searchParams, user.id, repo) };

  return (
    <PreviewScope look={user.look}>
      <div className="space-y-10">
        <HiddenWhilePreviewing>
          <LookSettings premium={hasPremium(user)} introSeen={user.lookIntroAt !== null} off={user.lookOffAt !== null} />
        </HiddenWhilePreviewing>
        <section id="page-editor" aria-label="Your page" className="scroll-mt-6">
          <h1 className="sr-only">Your page</h1>
          <PageEditor saved={page} repos={repos} aiDrafts={aiDraftEnabled()} readme={readme} address={`${host}/${user.username}`} href={`/${user.username}`} />
        </section>
        {/* What isn't on the page: under it, so the page comes first, and out of sight while the page is previewed. */}
        <HiddenWhilePreviewing className="space-y-10">
          <PageSettings
            address={{
              host,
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
                // Follows the linked repo until the creator picks a language.
                language: user.projectLanguage ?? languageFromGitHub(page.repo?.language),
              },
              // A wallet still counts while USDC is paused, as in indexableSql().
              ready: (hasPaymentMethod(user) || user.usdcAddress !== null) && Boolean(user.projectName?.trim() || user.bio.trim()),
            }}
            amounts={page.amounts}
            supportNumbers={{ shown: !user.hideNumbers, supporters: stats.supporters, units: stats.units }}
          />
          <p className="text-note text-muted">
            Your payment history and deleting your account are under{" "}
            <TextLink look="inline" href="/dashboard/account">
              Account
            </TextLink>
            .
          </p>
        </HiddenWhilePreviewing>
      </div>
    </PreviewScope>
  );
}
