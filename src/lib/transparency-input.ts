// Parsing for the values the transparency forms send. Server actions can be called with anything, so nothing
// here assumes the browser's own validation ran.

export type Parsed<T> = { value: T } | { error: string };

export function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

/** "12" or "12.50" to cents. Parsed from the digits so that no float rounding gets near money. */
export function parseCents(input: string): number | null {
  const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(input);
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return cents > 0 ? cents : null;
}

/** "2026-12-25" to that UTC midnight. Impossible dates such as 31 February are refused, not rolled over. */
export function parseDay(input: string): number | null {
  if (!/^20\d\d-\d\d-\d\d$/.test(input)) return null;
  const at = Date.parse(`${input}T00:00:00Z`);
  return Number.isFinite(at) && new Date(at).toISOString().startsWith(input) ? at : null;
}

/** "2026-12" to the first UTC midnight of that month. */
export function parseMonth(input: string): number | null {
  return /^20\d\d-\d\d$/.test(input) ? parseDay(`${input}-01`) : null;
}

export function monthStart(at: number): number {
  const d = new Date(at);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
}

export function nextMonth(start: number): number {
  const d = new Date(start);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
}

/** The value an <input type="date"> or type="month" expects. */
export const dayValue = (at: number | null) => (at === null ? "" : new Date(at).toISOString().slice(0, 10));
export const monthValue = (at: number) => new Date(at).toISOString().slice(0, 7);

// Formatted in UTC because that is how they are stored; a local format would show the day before west of Greenwich.
export const dayLabel = (at: number) =>
  new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(at);
export const monthLabel = (at: number) =>
  new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(at);

export const money = (cents: number, currency = "usd") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(cents / 100);
