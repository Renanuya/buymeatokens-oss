// Public GitHub data: application review, repo cards and AI drafts. Best effort: any failure returns null.
import { PROJECT_REPOS_ERROR, type RepoSearchResult } from "./repo-search";

const HEADERS = { Accept: "application/vnd.github+json", "User-Agent": "buymeatokens" };

async function ghFetch(path: string, revalidate = 0, accept = HEADERS.Accept, onFailure?: (reason: string) => void): Promise<Response | null> {
  const headers = { ...HEADERS, Accept: accept };
  const signal = AbortSignal.timeout(4000);
  try {
    return await fetch(`https://api.github.com${path}`, {
      headers: process.env.GITHUB_TOKEN ? { ...headers, Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : headers,
      signal,
      ...(revalidate ? { next: { revalidate } } : { cache: "no-store" as const }),
    });
  } catch {
    onFailure?.(signal.aborted ? "request timed out after 4000ms" : "network request failed");
    return null;
  }
}

async function gh<T>(path: string, revalidate = 0): Promise<T | null> {
  const res = await ghFetch(path, revalidate);
  if (!res?.ok) return null;
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/** "@Octo-Cat", "github.com/octo-cat/" or "https://github.com/octo-cat" -> "octo-cat"; null if it can't be a login. */
export function normalizeLogin(input: string): string | null {
  const login = input
    .trim()
    .replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i, "")
    .replace(/^@/, "")
    .replace(/\/.*$/, "")
    .toLowerCase();
  return /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/.test(login) ? login : null;
}

/** "https://github.com/owner/repo(/...)" -> "owner/repo" */
export function repoFromUrl(url: string): string | null {
  const m = /^https?:\/\/(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[/?#].*)?$/i.exec(url.trim());
  // "." and ".." are never names on GitHub, and in a request they would lead to another address of its API.
  return m && !m.slice(1).some((part) => /^\.+$/.test(part)) ? `${m[1]}/${m[2]}` : null;
}

export async function repoStars(repo: string): Promise<number | null> {
  const data = await gh<{ stargazers_count?: number }>(`/repos/${repo}`);
  return typeof data?.stargazers_count === "number" ? data.stargazers_count : null;
}

export async function followers(login: string): Promise<number | null> {
  return (await githubAccount(login)).followers;
}

/** Whether a GitHub account exists (null when GitHub couldn't be asked, e.g. rate limits) and its follower count. */
export async function githubAccount(login: string): Promise<{ exists: boolean | null; followers: number | null }> {
  const res = await ghFetch(`/users/${encodeURIComponent(login)}`);
  if (res?.status === 404) return { exists: false, followers: null };
  if (!res?.ok) return { exists: null, followers: null };
  try {
    const data = (await res.json()) as { followers?: number };
    return { exists: true, followers: typeof data.followers === "number" ? data.followers : null };
  } catch {
    return { exists: true, followers: null };
  }
}

export type RepoSuggestion = { name: string; url: string; stars: number; description: string };

/** Three public repositories, the account's own forks included, ranked across the account, optionally searched by name. */
export async function searchProjectRepos(login: string, input = ""): Promise<RepoSearchResult> {
  const owner = normalizeLogin(login);
  if (!owner) return { repos: [], error: PROJECT_REPOS_ERROR };
  // Treat user input as name text, never as GitHub search qualifiers or operators.
  const words = input.slice(0, 80).match(/[a-z\d_.-]+/gi) ?? [];
  const keyword = words.map((word) => `"${word}"`).join(" ");
  const query = encodeURIComponent(`user:${owner} fork:true is:public${keyword ? ` ${keyword} in:name` : ""}`);
  const data = await gh<{
    incomplete_results?: boolean;
    items?: { name: string; html_url: string; stargazers_count: number; description: string | null; fork?: boolean; private?: boolean }[];
  }>(`/search/repositories?q=${query}&sort=stars&order=desc&per_page=3`, 300);
  if (!data || data.incomplete_results || !Array.isArray(data.items)) return { repos: [], error: PROJECT_REPOS_ERROR };
  const valid = data.items.filter((repo) => repo && !repo.private && typeof repo.name === "string" && typeof repo.html_url === "string" && Number.isFinite(repo.stargazers_count));
  if (data.items.length && !valid.length) return { repos: [], error: PROJECT_REPOS_ERROR };
  return { repos: valid.sort((a, b) => b.stargazers_count - a.stargazers_count).slice(0, 3).map((repo) => ({
    name: repo.name, url: repo.html_url, stars: repo.stargazers_count, description: typeof repo.description === "string" ? repo.description : "",
  })) };
}

/** Search by stars so an older repo outside the first 100 recently pushed repos can still be suggested. */
export async function mostStarredRepoName(login: string): Promise<string | null> {
  const owner = normalizeLogin(login);
  if (!owner) return null;
  const query = encodeURIComponent(`user:${owner} fork:false is:public`);
  const data = await gh<{ items?: { name?: string }[]; incomplete_results?: boolean }>(
    `/search/repositories?q=${query}&sort=stars&order=desc&per_page=1`,
    3600,
  );
  const name = data?.incomplete_results ? null : data?.items?.[0]?.name;
  return typeof name === "string" ? name : null;
}

/** The user's most-starred public repos (their forks included), for quick picking in the application form and setup. */
export async function topRepos(login: string): Promise<RepoSuggestion[]> {
  const data = await gh<
    { name: string; html_url: string; stargazers_count: number; description: string | null }[]
  >(`/users/${encodeURIComponent(login)}/repos?per_page=100&sort=pushed`, 3600);
  return (Array.isArray(data) ? data : [])
    .sort((a, b) => b.stargazers_count - a.stargazers_count)
    .slice(0, 6)
    .map((r) => ({ name: r.name, url: r.html_url, stars: r.stargazers_count, description: r.description ?? "" }));
}

export type RepoStats = {
  fullName: string;
  url: string;
  description: string;
  stars: number;
  forks: number;
  /** Open issues, not counting pull requests. */
  openIssues: number;
  /** Open pull requests; null when GitHub didn't say. */
  openPulls: number | null;
  language: string | null;
  pushedAt: number | null;
};

/** Open pull requests, read from the page count GitHub reports when listing them one per page. */
async function openPullCount(repo: string): Promise<number | null> {
  const res = await ghFetch(`/repos/${repo}/pulls?state=open&per_page=1`, 3600);
  if (!res?.ok) return null;
  const last = /[?&]page=(\d+)>;\s*rel="last"/.exec(res.headers.get("link") ?? "");
  if (last) return Number(last[1]);
  try {
    const list = await res.json();
    return Array.isArray(list) ? list.length : null;
  } catch {
    return null;
  }
}

/** Stars, forks, open issues and pull requests for the repo on a creator's page. Cached for an hour. */
export async function repoStats(repo: string): Promise<RepoStats | null> {
  const [data, pulls] = await Promise.all([
    gh<{
      full_name?: string;
      html_url?: string;
      description?: string | null;
      stargazers_count?: number;
      forks_count?: number;
      open_issues_count?: number;
      language?: string | null;
      pushed_at?: string | null;
    }>(`/repos/${repo}`, 3600),
    openPullCount(repo),
  ]);
  if (!data || typeof data.stargazers_count !== "number") return null;
  const openAll = data.open_issues_count ?? 0;
  const pushed = data.pushed_at ? Date.parse(data.pushed_at) : NaN;
  return {
    fullName: data.full_name ?? repo,
    url: data.html_url ?? `https://github.com/${repo}`,
    description: data.description?.trim() ?? "",
    stars: data.stargazers_count,
    forks: data.forks_count ?? 0,
    openIssues: Math.max(0, openAll - (pulls ?? 0)),
    openPulls: pulls,
    language: data.language ?? null,
    pushedAt: Number.isFinite(pushed) ? pushed : null,
  };
}

/** GitHub logins (lowercase) of everyone who has committed to `repo`, bots left out. Null if GitHub can't be asked. */
export async function repoContributors(repo: string): Promise<string[] | null> {
  const data = await gh<{ login?: string; type?: string }[]>(`/repos/${repo}/contributors?per_page=100`, 3600);
  if (!Array.isArray(data)) return null;
  return data
    .filter((c) => c.login && c.type !== "Bot" && !c.login.endsWith("[bot]"))
    .map((c) => c.login!.toLowerCase());
}

/** What an AI draft of a creator's page text reads about their repo. */
export type RepoBrief = {
  fullName: string;
  description: string;
  topics: string[];
  language: string | null;
  homepage: string | null;
  /** The README as written (Markdown or plain text); "" when the repo has none. */
  readme: string;
};

const README_MAX_BYTES = 200_000;

/** The start of an answer as text, up to about `max` bytes. Null when the connection breaks. */
async function textUpTo(res: Response, max: number): Promise<string | null> {
  try {
    if (!res.body) return "";
    // Read only as much as is used: GitHub serves files of up to 100 MB.
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    for (let length = 0; length < max; ) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      length += value.length;
    }
    await reader.cancel();
    return Buffer.concat(chunks).toString("utf8").slice(0, max);
  } catch {
    return null;
  }
}

const readmeText = (res: Response) => textUpTo(res, README_MAX_BYTES);

/**
 * A repo's README: "" when it has none, null when GitHub can't be asked. The API finds any README name in any
 * folder GitHub shows it from; when the API is rate limited (no token on prod), the raw file host is tried instead.
 */
async function repoReadme(repo: string): Promise<string | null> {
  const res = await ghFetch(`/repos/${repo}/readme`, 3600, "application/vnd.github.raw+json");
  if (res?.ok) return readmeText(res);
  if (res?.status === 404) return "";
  for (const name of ["README.md", "readme.md", "Readme.md", "README", "README.rst", "README.txt"]) {
    try {
      const raw = await fetch(`https://raw.githubusercontent.com/${repo}/HEAD/${name}`, {
        headers: { "User-Agent": HEADERS["User-Agent"] },
        signal: AbortSignal.timeout(4000),
        next: { revalidate: 3600 },
      });
      if (raw.ok) return readmeText(raw);
      if (raw.status !== 404) return null;
    } catch {
      return null;
    }
  }
  return "";
}

/** The repo's GitHub details and README, or null when it can't be read (missing, private, or GitHub is down). */
export async function repoBrief(repo: string): Promise<RepoBrief | null> {
  const [meta, readme] = await Promise.all([
    gh<{
      full_name?: string;
      description?: string | null;
      topics?: string[];
      language?: string | null;
      homepage?: string | null;
      private?: boolean;
    }>(`/repos/${repo}`, 3600),
    repoReadme(repo),
  ]);
  if (meta?.private) return null;
  // Without the details (rate limited) the README alone is enough; without either there is nothing to read.
  if (!meta && !readme) return null;
  return {
    fullName: meta?.full_name ?? repo,
    description: meta?.description?.trim() ?? "",
    topics: Array.isArray(meta?.topics) ? meta.topics.filter((t) => typeof t === "string").slice(0, 12) : [],
    language: meta?.language ?? null,
    homepage: meta?.homepage?.trim() || null,
    readme: readme ?? "",
  };
}

export type GithubIssue = {
  number: number;
  title: string;
  body: string;
  state: "open" | "closed";
  /** "completed", "not_planned" or "duplicate" for closed issues. */
  stateReason: string | null;
  createdAt: number;
  closedAt: number | null;
  labels: string[];
  /** Written by the owner, a member or a collaborator. Anyone else's text is a stranger's. */
  byTeam: boolean;
  /** Only people with triage rights can assign someone. */
  assigned: boolean;
};

/** A pull request that is open or merged, with the issues it closes ("Fixes #12"). */
export type GithubPull = { number: number; state: "open" | "merged"; closes: number[] };

export type RepoIssues = {
  issues: GithubIssue[];
  pulls: GithubPull[];
  /** Whether GitHub has more than the pages that were read. */
  moreOpen: boolean;
  moreClosed: boolean;
};

type RawIssue = {
  number: number;
  title: string;
  body: string | null;
  state: string;
  state_reason?: string | null;
  created_at: string;
  closed_at: string | null;
  labels: ({ name?: string } | string)[];
  assignees?: unknown[] | null;
  author_association?: string;
  user?: { type?: string } | null;
  pull_request?: { merged_at?: string | null };
};

const TEAM = new Set(["OWNER", "MEMBER", "COLLABORATOR"]);

/** GitHub links at most ten issues to a pull request. */
const CLOSES_MAX = 10;

/**
 * The issues of `repo` a pull request closes when it's merged, read from its text the way GitHub does: "Fixes #12",
 * "closes: owner/repo#12" or the issue's full address, one keyword per issue. Comments and code don't count.
 */
export function closedByText(text: string, repo: string): number[] {
  const plain = text.replace(/<!--[\s\S]*?(?:-->|$)/g, " ").replace(/```[\s\S]*?(?:```|$)/g, " ").replace(/`[^`\n]*`/g, " ");
  const found = new Set<number>();
  const pattern = /(?<![\w-])(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):?\s+(?:https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/issues\/|([\w.-]+\/[\w.-]+)?#)(\d{1,9})\b/gi;
  for (const match of plain.matchAll(pattern)) {
    const named = match[1] ?? match[2];
    if (!named || named.toLowerCase() === repo.toLowerCase()) found.add(Number(match[3]));
  }
  return [...found].slice(0, CLOSES_MAX);
}

/** Pages of 100, issues and pull requests together. All open ones up to 400, then what is left for the closed ones. */
const PAGES_MAX = 5;
const OPEN_PAGES_MAX = 4;
const CLOSED_PAGES_MAX = 2;

/**
 * Every open issue in `repo` and the ones that changed last among the closed. GitHub lists pull requests with the
 * issues, so the same answers say which pull request closes what: at most five requests, usually three. Null when
 * GitHub didn't answer (any page), so callers can tell "none" from "couldn't ask". Cached for five minutes.
 * Optional failure details contain only status and numeric rate-limit headers, never credentials or response bodies.
 */
export async function repoIssues(repo: string, onFailure?: (reason: string) => void): Promise<RepoIssues | null> {
  const page = async (state: "open" | "closed", number: number): Promise<{ rows: RawIssue[]; more: boolean } | null> => {
    const fail = (reason: string) => onFailure?.(`${state} issues, page ${number}, ${process.env.GITHUB_TOKEN ? "token" : "anonymous"} authentication: ${reason}`);
    const sort = state === "closed" ? "&sort=updated" : "";
    const res = await ghFetch(`/repos/${repo}/issues?state=${state}${sort}&per_page=100&page=${number}`, 300, HEADERS.Accept, fail);
    if (!res) return null;
    if (!res.ok) {
      const limits = ["x-ratelimit-remaining", "x-ratelimit-reset", "retry-after"].flatMap((name) => {
        const value = res.headers.get(name);
        return value && /^\d+$/.test(value) ? [`${name}=${value}`] : [];
      });
      fail([`HTTP ${res.status}`, ...limits].join(", "));
      return null;
    }
    let data: unknown;
    try {
      data = await res.json();
    } catch (error) {
      fail(error instanceof SyntaxError ? "invalid JSON response"
        : error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError") ? "response body timed out after 4000ms"
        : "response body could not be read");
      return null;
    }
    if (!Array.isArray(data)) {
      fail("expected an issue list");
      return null;
    }
    return { rows: data as RawIssue[], more: /rel="next"/.test(res.headers.get("link") ?? "") };
  };

  // By number: something can move to the next page, or be closed, between two requests. The later answer wins.
  const raw = new Map<number, RawIssue>();
  const read = async (state: "open" | "closed", max: number) => {
    let more = true;
    let pages = 0;
    while (more && pages < max) {
      const answer = await page(state, ++pages);
      if (!answer) return null;
      for (const row of answer.rows) raw.set(row.number, row);
      more = answer.more;
    }
    return { more, pages };
  };
  const open = await read("open", OPEN_PAGES_MAX);
  if (!open) return null;
  const closed = await read("closed", Math.min(CLOSED_PAGES_MAX, PAGES_MAX - open.pages));
  if (!closed) return null;

  const issues: GithubIssue[] = [];
  const pulls: GithubPull[] = [];
  for (const row of raw.values()) {
    if (row.pull_request) {
      const state = row.state === "open" ? "open" : row.pull_request.merged_at ? "merged" : null;
      // Release notes quoted by dependency bots mention other projects' issues.
      if (state && row.user?.type !== "Bot") pulls.push({ number: row.number, state, closes: closedByText(`${row.title}\n${row.body ?? ""}`, repo) });
      continue;
    }
    issues.push({
      number: row.number,
      title: row.title,
      body: row.body ?? "",
      state: row.state === "closed" ? "closed" : "open",
      stateReason: row.state_reason ?? null,
      createdAt: Date.parse(row.created_at),
      closedAt: row.closed_at ? Date.parse(row.closed_at) : null,
      labels: row.labels.map((l) => (typeof l === "string" ? l : l.name ?? "")).filter(Boolean),
      byTeam: TEAM.has(row.author_association ?? ""),
      assigned: (row.assignees?.length ?? 0) > 0,
    });
  }
  return { issues, pulls, moreOpen: open.more, moreClosed: closed.more };
}

export type RecentCommits =
  /** Newest first. `repo` is "owner/name" as GitHub writes it, also after a rename. */
  | { state: "ok"; repo: string; messages: string[] }
  /** No such public repository (a private one looks the same), or one GitHub has taken down. */
  | { state: "missing" }
  | { state: "empty" }
  /** Our GitHub allowance is needed elsewhere until `retryAt`. */
  | { state: "busy"; retryAt: number }
  | { state: "unavailable" };

/** Anyone can ask for any repository, so these requests may use only the first half of GitHub's hourly allowance. */
const QUOTA_KEPT = 0.5;
/** Sixty commits are usually under 400 KB; a repository with enormous messages isn't worth more than this. */
const COMMITS_MAX_BYTES = 4_000_000;

/**
 * Messages of the newest commits on `repo`'s default branch, and nothing about the people who wrote them. Never cached
 * here, because the answer has their names and addresses: callers keep what they work out from it.
 */
export async function recentCommits(repo: string, count: number): Promise<RecentCommits> {
  // Asking for the limits is free, and the answer covers every server that shares our token or address.
  const limits = await gh<{ resources?: { core?: { limit?: number; remaining?: number; reset?: number } } }>("/rate_limit");
  const core = limits?.resources?.core;
  if (typeof core?.limit !== "number" || typeof core.remaining !== "number") return { state: "unavailable" };
  if (core.remaining <= core.limit * QUOTA_KEPT) return { state: "busy", retryAt: (core.reset ?? 0) * 1000 };

  // A token may be able to read private repositories; without one GitHub only shows public ones.
  const [res, meta] = await Promise.all([
    ghFetch(`/repos/${repo}/commits?per_page=${count}`),
    process.env.GITHUB_TOKEN ? gh<{ private?: boolean }>(`/repos/${repo}`) : { private: false },
  ]);
  if (!res) return { state: "unavailable" };
  if (res.status === 409) return { state: "empty" };
  if (res.status === 429 || (res.status === 403 && (res.headers.get("x-ratelimit-remaining") === "0" || res.headers.has("retry-after")))) {
    const wait = Number(res.headers.get("retry-after")) || 0;
    return { state: "busy", retryAt: wait ? Date.now() + wait * 1000 : Number(res.headers.get("x-ratelimit-reset")) * 1000 };
  }
  // Not 403: that can also be GitHub slowing us down, which nobody should remember as a missing repository.
  if (res.status === 404 || res.status === 451) return { state: "missing" };
  if (!res.ok || !meta) return { state: "unavailable" };
  if (meta.private !== false) return { state: "missing" };

  const text = await textUpTo(res, COMMITS_MAX_BYTES);
  let rows: unknown;
  try {
    rows = JSON.parse(text ?? "");
  } catch {
    return { state: "unavailable" };
  }
  if (!Array.isArray(rows)) return { state: "unavailable" };
  if (rows.length === 0) return { state: "empty" };
  const list = rows as { html_url?: string; commit?: { message?: string } }[];
  return {
    state: "ok",
    repo: repoFromUrl(list[0].html_url ?? "") ?? repo,
    messages: list.map((row) => row.commit?.message ?? ""),
  };
}
