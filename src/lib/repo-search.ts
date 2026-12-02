import type { RepoSuggestion } from "./github";

export type RepoSearchResult = { repos: RepoSuggestion[]; error?: string };
export const PROJECT_REPOS_ERROR = "We couldn't load your repos. Try again or paste a link.";
