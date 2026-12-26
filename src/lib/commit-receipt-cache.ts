import { unstable_cache } from "next/cache";
import { cache } from "react";
import { countReceipt, parseRepo, type Receipt, RECEIPT_COMMITS } from "./commit-receipt";
import { recentCommits, type RecentCommits } from "./github";

export type ReceiptAnswer =
  | { state: "ok"; receipt: Receipt }
  /** "busy" has a time to try again; the others are described in receiptProblem(). */
  | Exclude<RecentCommits, { state: "ok" }>
  | { state: "invalid" };

type Settled = Extract<ReceiptAnswer, { state: "ok" | "missing" | "empty" }>;

/** Thrown, not returned, so "GitHub didn't answer" is never kept in the cache. */
class Unsettled extends Error {
  constructor(readonly answer: Extract<ReceiptAnswer, { state: "busy" | "unavailable" }>) {
    super(`No commit receipt: ${answer.state}`);
  }
}

/** At once, in one server process. More than this and the quota check in recentCommits() would run behind. */
const COUNTING_MAX = 8;
const counting = new Map<string, Promise<Settled>>();

async function count(repo: string): Promise<Settled> {
  const answer = await recentCommits(repo, RECEIPT_COMMITS);
  if (answer.state === "ok") return { state: "ok", receipt: countReceipt(answer.repo, answer.messages, Date.now()) };
  if (answer.state === "busy" || answer.state === "unavailable") throw new Unsettled(answer);
  return answer;
}

/** The page and its preview picture often ask for a new repository in the same moment; they share one count. */
function countOnce(repo: string): Promise<Settled> {
  const running = counting.get(repo);
  if (running) return running;
  if (counting.size >= COUNTING_MAX) return Promise.reject(new Unsettled({ state: "busy", retryAt: Date.now() + 60_000 }));
  const started = count(repo).finally(() => counting.delete(repo));
  counting.set(repo, started);
  return started;
}

/**
 * Only the finished count is kept, for an hour: GitHub's answer has people's names and addresses in it, which we never
 * store. A repository that is missing or empty is kept too, so asking for it again costs nothing. The day is part of
 * the key because an old entry is served once more while it refreshes, and that should never be last month's.
 */
const cachedCount = unstable_cache((repo: string, _day: string) => countOnce(repo), ["commit-receipt"], { revalidate: 3600 });

/** The receipt for "owner/name". One count per request, however many parts of the page ask. */
export const loadReceipt = cache(async (input: string): Promise<ReceiptAnswer> => {
  const repo = parseRepo(input);
  if (!repo) return { state: "invalid" };
  try {
    return await cachedCount(repo.toLowerCase(), new Date().toISOString().slice(0, 10));
  } catch (error) {
    if (error instanceof Unsettled) return error.answer;
    throw error;
  }
});

export const INVALID_REPO = "Enter a public repository as owner/name, such as vercel/next.js.";

/** What to tell people when there is no receipt. */
export function receiptProblem(answer: Exclude<ReceiptAnswer, { state: "ok" }>, now = Date.now()): string {
  switch (answer.state) {
    case "invalid":
      return INVALID_REPO;
    case "missing":
      return "We can't find a public repository with this name. Check the spelling; private ones can't be counted.";
    case "empty":
      return "This repository has no commits yet. Come back after the first one.";
    case "busy": {
      const minutes = Math.min(60, Math.max(1, Math.ceil((answer.retryAt - now) / 60_000)));
      return `We've reached our GitHub limit for now. Try again in ${minutes === 1 ? "a minute" : `${minutes} minutes`}.`;
    }
    case "unavailable":
      return "GitHub didn't answer just now. Try again in a moment.";
  }
}
