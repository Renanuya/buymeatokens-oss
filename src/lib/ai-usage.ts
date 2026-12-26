// Creator-reported AI spending. None of it comes from a provider, so it is all labelled self-reported.

import { newId } from "./crypto";
import { num, query, str, type Row } from "./db";
import { monthStart, parseCents, parseMonth, text, type Parsed } from "./transparency-input";

export const PROVIDERS = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google AI",
  openrouter: "OpenRouter",
  other: "Other",
} as const;
export const CURRENCIES = ["usd", "eur", "gbp", "try"] as const;
export const VERIFICATION = {
  self_reported: "Self-reported",
  document_supported: "Document-supported",
  api_verified: "API-verified",
} as const;

export type Provider = keyof typeof PROVIDERS;
export type Currency = (typeof CURRENCIES)[number];
export type Verification = keyof typeof VERIFICATION;

export const RECORDS_PER_PAGE = 20;
export const MAX_RECORDS = 500;
// Server actions reject bodies over 1 MB, so this leaves room for the rest of the form.
export const DOCUMENT_MAX_BYTES = 800_000;
const HISTORY_MONTHS = 12;

export type UsageInput = {
  provider: Provider;
  providerName: string;
  description: string;
  amountCents: number;
  currency: Currency;
  month: number;
};

export type UsageRecord = UsageInput & { id: string; verification: Verification; hasDocument: boolean };

/** Reads only the fields a creator may set. `verification` is deliberately not one of them. */
export function parseUsageForm(form: FormData, now = Date.now()): Parsed<UsageInput> {
  const provider = text(form, "provider");
  const currency = text(form, "currency");
  const providerName = provider === "other" ? text(form, "providerName") : "";
  const description = text(form, "description");
  const amountCents = parseCents(text(form, "amount"));
  const month = parseMonth(text(form, "month"));
  if (!Object.hasOwn(PROVIDERS, provider)) return { error: "Choose a provider." };
  if (providerName.length > 60) return { error: "Keep the provider name under 60 characters." };
  if (!CURRENCIES.includes(currency as Currency)) return { error: "Choose a currency." };
  if (amountCents === null) return { error: "Enter an amount such as 12 or 12.50." };
  if (month === null || month > monthStart(now)) return { error: "Choose this month or an earlier one." };
  if (description.length > 200) return { error: "Keep the description under 200 characters." };
  return {
    value: { provider: provider as Provider, providerName, description, amountCents, currency: currency as Currency, month },
  };
}

export function documentType(bytes: Uint8Array): "application/pdf" | "image/png" | "image/jpeg" | null {
  const head = String.fromCharCode(...bytes.subarray(0, 8));
  if (head.startsWith("%PDF-")) return "application/pdf";
  if (head === "\x89PNG\r\n\x1a\n") return "image/png";
  return head.startsWith("\xff\xd8\xff") ? "image/jpeg" : null;
}

function mapRecord(r: Row): UsageRecord {
  return {
    id: String(r.id),
    provider: String(r.provider) as Provider,
    providerName: str(r.provider_name) ?? "",
    description: str(r.description) ?? "",
    amountCents: num(r.amount_cents) ?? 0,
    currency: String(r.currency) as Currency,
    month: num(r.month) ?? 0,
    verification: String(r.verification) as Verification,
    hasDocument: Boolean(r.has_document),
  };
}

export const providerLabel = (provider: Provider, name: string) => (provider === "other" && name ? name : PROVIDERS[provider]);

/** Returns the new id, or null once the creator has reached the record limit. */
export async function addRecord(creatorId: string, input: UsageInput, now = Date.now()): Promise<string | null> {
  const id = newId();
  const rs = await query(
    `INSERT INTO ai_usage_records
       (id, creator_id, provider, provider_name, description, amount_cents, currency, month, created_at, updated_at)
     SELECT ?, ?, ?, ?, ?, ?::bigint, ?, ?::bigint, ?::bigint, ?::bigint
     WHERE (SELECT COUNT(*) FROM ai_usage_records WHERE creator_id = ?) < ?::int`,
    [id, creatorId, input.provider, input.providerName, input.description, input.amountCents, input.currency,
      input.month, now, now, creatorId, MAX_RECORDS],
  );
  return rs.rowsAffected > 0 ? id : null;
}

export async function updateRecord(creatorId: string, id: string, input: UsageInput, now = Date.now()): Promise<boolean> {
  // An edited figure no longer matches whatever was checked before, so it drops back to self-reported.
  const rs = await query(
    `UPDATE ai_usage_records SET provider = ?, provider_name = ?, description = ?, amount_cents = ?, currency = ?,
       month = ?, verification = 'self_reported', updated_at = ?
     WHERE id = ? AND creator_id = ?`,
    [input.provider, input.providerName, input.description, input.amountCents, input.currency, input.month, now, id, creatorId],
  );
  return rs.rowsAffected > 0;
}

export async function deleteRecord(creatorId: string, id: string): Promise<boolean> {
  const rs = await query("DELETE FROM ai_usage_records WHERE id = ? AND creator_id = ?", [id, creatorId]);
  return rs.rowsAffected > 0;
}

export async function listRecords(creatorId: string, page = 1): Promise<{ records: UsageRecord[]; hasMore: boolean }> {
  const rs = await query(
    `SELECT r.*, EXISTS (SELECT 1 FROM ai_usage_documents d WHERE d.record_id = r.id) AS has_document
     FROM ai_usage_records r WHERE r.creator_id = ?
     ORDER BY r.month DESC, r.created_at DESC, r.id LIMIT ? OFFSET ?`,
    // One row more than shown tells us whether there is a next page.
    [creatorId, RECORDS_PER_PAGE + 1, (page - 1) * RECORDS_PER_PAGE],
  );
  return { records: rs.rows.slice(0, RECORDS_PER_PAGE).map(mapRecord), hasMore: rs.rows.length > RECORDS_PER_PAGE };
}

export async function saveDocument(creatorId: string, recordId: string, bytes: Uint8Array, now = Date.now()): Promise<boolean> {
  const type = documentType(bytes);
  if (!type || bytes.length > DOCUMENT_MAX_BYTES) return false;
  // Selecting from the records table ties the upload to the owner. Attaching a file doesn't change the
  // record's status: nobody has looked at it.
  const rs = await query(
    `INSERT INTO ai_usage_documents (record_id, content_type, data, updated_at)
     SELECT id, ?, ?, ?::bigint FROM ai_usage_records WHERE id = ? AND creator_id = ?
     ON CONFLICT (record_id) DO UPDATE SET content_type = excluded.content_type, data = excluded.data, updated_at = excluded.updated_at`,
    [type, Buffer.from(bytes).toString("base64"), now, recordId, creatorId],
  );
  return rs.rowsAffected > 0;
}

export async function readDocument(creatorId: string, recordId: string) {
  const row = (
    await query(
      `SELECT d.content_type, d.data FROM ai_usage_documents d
       JOIN ai_usage_records r ON r.id = d.record_id WHERE r.id = ? AND r.creator_id = ?`,
      [recordId, creatorId],
    )
  ).rows[0];
  return row ? { type: String(row.content_type), bytes: new Uint8Array(Buffer.from(String(row.data), "base64")) } : null;
}

export async function setBudget(creatorId: string, month: number, budgetCents: number | null, goalCents: number | null) {
  if (budgetCents === null && goalCents === null) {
    await query("DELETE FROM ai_budgets WHERE creator_id = ? AND month = ?", [creatorId, month]);
    return;
  }
  await query(
    `INSERT INTO ai_budgets (creator_id, month, budget_cents, goal_cents) VALUES (?, ?, ?, ?)
     ON CONFLICT (creator_id, month) DO UPDATE SET budget_cents = excluded.budget_cents, goal_cents = excluded.goal_cents`,
    [creatorId, month, budgetCents, goalCents],
  );
}

export async function getBudget(creatorId: string, month: number) {
  const row = (await query("SELECT budget_cents, goal_cents FROM ai_budgets WHERE creator_id = ? AND month = ?", [creatorId, month]))
    .rows[0];
  return { budgetCents: num(row?.budget_cents), goalCents: num(row?.goal_cents) };
}

export async function setUsagePublic(creatorId: string, isPublic: boolean) {
  await query(
    `INSERT INTO ai_usage_settings (creator_id, is_public) VALUES (?, ?::int = 1)
     ON CONFLICT (creator_id) DO UPDATE SET is_public = excluded.is_public`,
    [creatorId, Number(isPublic)],
  );
}

export async function isUsagePublic(creatorId: string): Promise<boolean> {
  const rs = await query("SELECT is_public FROM ai_usage_settings WHERE creator_id = ?", [creatorId]);
  return rs.rows[0]?.is_public === true;
}

export type UsageLine = { month: number; provider: string; currency: Currency; verification: Verification; cents: number };

/**
 * What the public page may show, or null while the creator keeps it private. Only totals leave the database:
 * descriptions and documents are never selected.
 */
export async function publicUsage(creatorId: string, now = Date.now()) {
  if (!(await isUsagePublic(creatorId))) return null;
  const month = monthStart(now);
  const since = new Date(month);
  since.setUTCMonth(since.getUTCMonth() - (HISTORY_MONTHS - 1));
  const [budget, rs] = await Promise.all([
    getBudget(creatorId, month),
    query(
      `SELECT month, provider, provider_name, currency, verification, SUM(amount_cents) AS cents
       FROM ai_usage_records WHERE creator_id = ? AND month >= ?
       GROUP BY month, provider, provider_name, currency, verification
       ORDER BY month DESC, cents DESC`,
      [creatorId, since.getTime()],
    ),
  ]);
  const lines: UsageLine[] = rs.rows.map((r) => ({
    month: num(r.month) ?? 0,
    provider: providerLabel(String(r.provider) as Provider, str(r.provider_name) ?? ""),
    currency: String(r.currency) as Currency,
    verification: String(r.verification) as Verification,
    cents: num(r.cents) ?? 0,
  }));
  return { month, ...budget, lines };
}

/** Sums lines per currency. We have no exchange rates, so different currencies are never added together. */
export function totals(lines: UsageLine[]): [Currency, number][] {
  const sums = new Map<Currency, number>();
  for (const line of lines) sums.set(line.currency, (sums.get(line.currency) ?? 0) + line.cents);
  return [...sums];
}
