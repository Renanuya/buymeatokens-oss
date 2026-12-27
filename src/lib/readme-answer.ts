import { safeEqual, sign } from "./crypto";
import { first } from "./format";
import { readmeBadgeNotice, type ReadmeBadgeNotice } from "./readme-badge";

// How an "Add to README" went travels to the page in its address, signed for the creator it is meant for. The page shows
// only an answer this site made for them a moment ago.

/** Long enough for the redirect to the page. The page takes the answer out of its address once it is read. */
const ANSWER_TTL_MS = 5 * 60_000;
const VALUES = ["readme", "sha", "pr", "place", "repo"] as const;

type Query = Record<string, string | string[] | undefined>;

function signature(userId: string, until: string, query: Query): string {
  return sign(`readme-answer:${JSON.stringify([userId, until, ...VALUES.map((key) => first(query[key]) ?? "")])}`);
}

/** The answer's query with what the page needs to believe it. */
export function signReadmeAnswer(userId: string, query: Record<string, string>, now = Date.now()): Record<string, string> {
  const until = String(now + ANSWER_TTL_MS);
  return { ...query, until, sig: signature(userId, until, query) };
}

/** What the page says after an attempt, or null for an address without an answer made for this creator. */
export function readmeAnswerNotice(query: Query, userId: string, repo: string | null, now = Date.now()): ReadmeBadgeNotice | null {
  const until = first(query.until) ?? "";
  if (!first(query.readme) || !safeEqual(first(query.sig) ?? "", signature(userId, until, query)) || !(now < Number(until))) return null;
  return readmeBadgeNotice(Object.fromEntries(VALUES.map((key) => [key, first(query[key])])), repo);
}
