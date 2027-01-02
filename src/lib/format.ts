import { ENGLISH, type T } from "./i18n/text";

export function formatUsd(cents: number): string {
  const whole = cents % 100 === 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(cents / 100);
}

/** 1.5 -> "1.5", 60.04 -> "60": at most one decimal, and never ".0". */
const oneDecimal = (n: number) => n.toFixed(1).replace(/\.0$/, "");

/** One unit = 1M tokens: 950 -> "950M", 1500 -> "1.5B", 60001 -> "60B", 5024000 -> "5T". */
export function formatTokens(units: number): string {
  if (units < 1000) return `${units}M`;
  const billions = units / 1000;
  // A total that rounds to a thousand billions is a trillion: "1T", never "1000B".
  return Number(billions.toFixed(1)) < 1000 ? `${oneDecimal(billions)}B` : `${oneDecimal(billions / 1000)}T`;
}

export function formatDate(ms: number, language = "en-US"): string {
  return new Date(ms).toLocaleDateString(language, { month: "short", day: "numeric", year: "numeric" });
}

export function timeAgo(ms: number, now = Date.now(), t: T = ENGLISH): string {
  const seconds = Math.max(1, Math.round((now - ms) / 1000));
  if (seconds < 60) return t("just now");
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return t("{n}m ago", { n: minutes });
  const hours = Math.round(minutes / 60);
  if (hours < 24) return t("{n}h ago", { n: hours });
  const days = Math.round(hours / 24);
  if (days < 30) return t("{n}d ago", { n: days });
  return formatDate(ms, t.language);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  // By code point: cutting an emoji in half leaves a broken character, and React then fails to hydrate.
  const letters =
    parts.length > 1 ? [Array.from(parts[0])[0], Array.from(parts[1])[0]] : Array.from(parts[0] ?? "?").slice(0, 2);
  return letters.join("").toUpperCase();
}

/** Text with a NUL character: only a malformed address has one, and Postgres refuses a query that carries it. */
export function hasNul(text: string): boolean {
  return text.includes("\0");
}

/** A query parameter's first value. A malformed one (see hasNul) counts as missing. */
export function first(value: string | string[] | undefined): string | undefined {
  const text = Array.isArray(value) ? value[0] : value;
  return text === undefined || hasNul(text) ? undefined : text;
}

/** The message for a code from the address. Only the list's own codes count, not names every object inherits. */
export function messageFor<M extends string>(messages: Record<string, M>, code: string | undefined): M | undefined {
  return code !== undefined && Object.hasOwn(messages, code) ? messages[code] : undefined;
}

/** "Ada Lovelace" -> "Ada", but "The Octocat" stays whole (no "Buy The some AI tokens"). */
export function shortName(displayName: string): string {
  const name = displayName.trim();
  const [first = "", second] = name.split(/\s+/, 2);
  if (/^(the|a|an)$/i.test(first)) return name;
  const word = second && /^(dr|prof|mr|mrs|ms)\.?$/i.test(first) ? second : first;
  return word.replace(/,$/, "");
}

/** Whether text already ends like a sentence does: "Ali U.", "Yahoo!", "Who?", "To be…". */
export const endsSentence = (text: string): boolean => /[.!?…]\s*$/.test(text);

/** A name as a heading ends it: "Ada" -> "Ada.", but "Ali U." and "Yahoo!" stay as they are. */
export const withPeriod = (name: string): string => (endsSentence(name) ? name : `${name}.`);

/** 950 -> "950", 14235 -> "14.2k", 1200000 -> "1.2m". */
export function compactNumber(n: number): string {
  if (n < 1000) return String(n);
  if (n < 10_000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  const thousands = Math.round(n / 1000);
  if (thousands < 1000) return `${thousands}k`;
  return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}m`;
}

const CONTROL_RE = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\ufffe\uffff]|\p{Cs}/gu;

/** Text someone typed, as one tidy line: no control characters or line breaks, spaces collapsed, at most `max` characters (by code point, with "…"). */
export function oneLine(text: string, max = 40): string {
  const line = text.replace(CONTROL_RE, " ").replace(/\s+/g, " ").trim();
  const chars = Array.from(line);
  return chars.length > max ? `${chars.slice(0, max - 1).join("").trimEnd()}…` : line;
}
