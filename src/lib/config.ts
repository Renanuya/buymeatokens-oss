/**
 * The public source code (AGPL-3.0). The site links to it in the footer: the license asks anyone who runs a
 * modified copy as a network service to offer its source to the people using it.
 */
export const SOURCE_REPO = "Renanuya/buymeatokens-oss";
export const SOURCE_URL = `https://github.com/${SOURCE_REPO}`;
export const IDEAS_URL = `${SOURCE_URL}/discussions/categories/ideas`;
/**
 * The community Discord: feedback, showing projects, and meeting other open source developers and supporters.
 * A permanent invite; if it ever changes, this is the only place to update on the site.
 */
export const DISCORD_URL = "https://discord.gg/CbaChQphmW";

/**
 * A pull request's test site (docs/maintainers/previews.md). Vercel sets VERCEL_ENV itself, and it is "production" on
 * the live site, so nothing behind this can be switched on there.
 */
export function isPreview(env: Record<string, string | undefined> = process.env): boolean {
  return env.VERCEL_ENV === "preview";
}

export function appUrl(): string {
  // Every deployment of a test site has its own address, which only Vercel knows.
  const preview = isPreview() && process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "";
  return (process.env.APP_URL || preview || "http://localhost:3000").replace(/\/+$/, "");
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

export function githubConfigured(): boolean {
  return Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET);
}

/** Password-less login, for local development and test sites. Never available on the live site. */
export function devLoginEnabled(): boolean {
  return (!isProduction() || isPreview()) && process.env.DEV_LOGIN === "true";
}

/** Lifetime free access is for the first this many creators (docs/adr/0004). Those who have it are early supporters. */
export const EARLY_SUPPORTERS = 1000;

/** New pages earn lifetime free access, up to EARLY_SUPPORTERS, until the operator explicitly closes early access. */
export function earlyAccessOpen(): boolean {
  return process.env.EARLY_ACCESS_OPEN !== "false";
}
