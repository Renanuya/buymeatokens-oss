// Prices in US dollars per million tokens, from https://platform.claude.com/docs/en/about-claude/pricing.
// Update PRICES_CHECKED whenever you check them against that page.
export const PRICES_CHECKED = "December 25, 2026";

export const TOKEN_MODELS = [
  { key: "fable", name: "Claude Fable 5.2", input: 8, cached: 0.2, output: 40 },
  { key: "opus", name: "Claude Opus 5.6", input: 4, cached: 0.2, output: 20 },
  { key: "sonnet", name: "Claude Sonnet 5.6", input: 2, cached: 0.1, output: 10 },
  // Prompts of up to 100,000 tokens; longer ones cost more.
  { key: "haiku", name: "Claude Haiku 5.5", input: 0.1, cached: 0.01, output: 0.5 },
] as const;

export type TokenModelKey = (typeof TOKEN_MODELS)[number]["key"];
export type TokenKind = "input" | "cached" | "output";

export const MAX_MILLIONS = 1_000_000;

/** "1", "0.5" or "1,000" as a number of millions; null when it isn't a usable amount. */
export function parseMillions(text: string): number | null {
  const clean = text.trim().replace(/,(?=\d{3}(\D|$))/g, "");
  if (!/^(\d+\.?\d*|\.\d+)$/.test(clean)) return null;
  const value = Number(clean);
  return value > 0 && value <= MAX_MILLIONS ? value : null;
}

export function tokenCost(millions: number, model: TokenModelKey, kind: TokenKind): number {
  return millions * TOKEN_MODELS.find((m) => m.key === model)![kind];
}

export function formatCost(dollars: number): string {
  if (dollars < 0.01) return "under $0.01";
  return dollars.toLocaleString("en-US", { style: "currency", currency: "USD" });
}

/** English words, at the common rule of thumb of 750 words per 1,000 tokens. */
export function wordsFor(millions: number): string {
  return Math.round(millions * 750_000).toLocaleString("en-US");
}
