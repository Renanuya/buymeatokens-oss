import type { CreatorPageModel } from "@/components/creator-page";
import type { RepoStats } from "./github";
import { githubRepo, hasProjectNameText, normalizeProjectUrl, projectNameFromUrl, type GoalPeriod } from "./profile";
import type { Socials } from "./socials";

/** What the page editor's open parts hold, unsaved; a missing key is a part nobody is editing. */
export type PageDraft = {
  /** A photo picked in the editor, shown from the browser while it uploads. */
  avatarUrl?: string;
  name?: string;
  project?: { url: string; name: string };
  bio?: string;
  tokenUse?: string;
  thankYou?: string;
  goal?: { units: number | null; period: GoalPeriod };
  socials?: Socials;
};

/**
 * The saved page with the unsaved parts on top, for the editor to render as the real page. A value that couldn't be
 * saved as typed (an empty name, a link that isn't a GitHub repo) shows what's saved instead. `typedRepoStats` are
 * GitHub's numbers for a project link typed in the editor, when they've been fetched.
 */
export function draftPage(saved: CreatorPageModel, draft: PageDraft, typedRepoStats: RepoStats | null = null): CreatorPageModel {
  const page: CreatorPageModel = { ...saved };
  if (draft.avatarUrl) page.avatarUrl = draft.avatarUrl;
  if (draft.name !== undefined) page.name = draft.name.trim() || saved.name;
  if (draft.project) {
    const link = normalizeProjectUrl(draft.project.url);
    if ("url" in link) {
      if (!link.url) {
        page.projectUrl = null;
        page.projectName = null;
        page.repo = null;
        page.readmeIntegration = null;
      } else {
        const sameRepo = Boolean(saved.projectUrl) && githubRepo(saved.projectUrl)?.toLowerCase() === githubRepo(link.url)?.toLowerCase();
        page.projectUrl = link.url;
        page.projectName = hasProjectNameText(draft.project.name) ? draft.project.name.trim() : projectNameFromUrl(link.url);
        page.repo = sameRepo ? saved.repo : typedRepoStats;
        if (!sameRepo) page.readmeIntegration = null;
      }
    }
  }
  if (draft.bio !== undefined) page.bio = draft.bio;
  if (draft.tokenUse !== undefined) page.tokenUse = draft.tokenUse;
  if (draft.thankYou !== undefined) page.thankYou = draft.thankYou.trim();
  if (draft.goal) {
    page.goal = draft.goal.units ? { units: draft.goal.units, reached: saved.goal?.reached ?? 0, period: draft.goal.period } : null;
  }
  if (draft.socials) page.socials = draft.socials;
  return page;
}
