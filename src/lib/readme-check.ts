import { githubRepo } from "./profile";
import type { ReadmeBadgeNotice } from "./readme-badge";

// What the last "Add to README" said, kept with the repository it was about. Pure: used in the browser.

export type ReadmeCheck = { repo: string; notice: ReadmeBadgeNotice };

/** GitHub names ignore case, and a missing repository is never the same as another. */
export const sameRepo = (a: string | null | undefined, b: string | null | undefined): boolean => Boolean(a && b) && a!.toLowerCase() === b!.toLowerCase();

/** The answer to show beside `repo`: only the one that was given for it. */
export function noticeFor(check: ReadmeCheck | null, repo: string | null): ReadmeBadgeNotice | null {
  return check && sameRepo(check.repo, repo) ? check.notice : null;
}

/** Whether a "Save and add" may go on to GitHub: the save landed, nothing was typed since, and the saved project is the one that was asked for. */
export function mayAddAfterSave(asked: string | null, savedProjectUrl: string | null, settled: { landed: boolean; unsaved: boolean }): boolean {
  return settled.landed && !settled.unsaved && sameRepo(asked, githubRepo(savedProjectUrl));
}

const ANSWER_KEYS = ["readme", "repo", "sha", "pr", "place", "until", "sig"];

/** The page's address without the answer GitHub's round trip left in it, or null when there is none. */
export function withoutReadmeAnswer(href: string): string | null {
  const url = new URL(href);
  if (!url.searchParams.has("readme")) return null;
  for (const key of ANSWER_KEYS) url.searchParams.delete(key);
  return url.pathname + url.search + url.hash;
}
