import { NextResponse, type NextRequest } from "next/server";
import { badgeMarkdown, parseBadgeStyle, parseBadgeTheme } from "@/lib/badge-options";
import { appUrl } from "@/lib/config";
import { safeEqual } from "@/lib/crypto";
import { reportError } from "@/lib/ops";
import { githubRepo } from "@/lib/profile";
import {
  README_RETURN_PATHS,
  README_STATE_COOKIE,
  addBadgeToReadme,
  readmeOutcomeQuery,
  revokeGithubToken,
} from "@/lib/readme-badge";
import { getCurrentUser } from "@/lib/session";

type Saved = { state: string; user: string; style: string; theme: string; back: string };

function readSaved(raw: string | undefined): Saved | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<Saved>;
    return [value.state, value.user, value.style, value.theme, value.back].every((v) => typeof v === "string") ? (value as Saved) : null;
  } catch {
    return null;
  }
}

/**
 * GitHub's answer to "Add to README" (started by startReadmeBadgeAction). The token it gives is used for this one
 * change: it must belong to the signed-in creator's GitHub account and may only touch the repo on their page. It's
 * never stored or logged, and it's revoked before the creator is sent back.
 */
export async function GET(req: NextRequest) {
  const saved = readSaved(req.cookies.get(README_STATE_COOKIE)?.value);
  const back = saved && (README_RETURN_PATHS as readonly string[]).includes(saved.back) ? saved.back : "/dashboard";
  const done = (query: Record<string, string>) => {
    const url = new URL(`${appUrl()}${back}`);
    for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
    url.hash = "readme-badge";
    const res = NextResponse.redirect(url);
    res.cookies.delete(README_STATE_COOKIE);
    return res;
  };

  if (req.nextUrl.searchParams.get("error") === "access_denied") return done({ readme: "denied" });
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  if (!saved || !code || !state || !safeEqual(state, saved.state)) return done({ readme: "github" });

  const user = await getCurrentUser();
  if (!user?.username || user.id !== saved.user) return done({ readme: "github" });
  const repo = githubRepo(user.projectUrl);
  if (!repo) return done({ readme: "no_project" });

  let token: string | undefined;
  try {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: `${appUrl()}/api/auth/github/callback/readme`,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    token = ((await tokenRes.json()) as { access_token?: string }).access_token;
    if (!token) return done({ readme: "github" });

    const me = (await (
      await fetch("https://api.github.com/user", {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "User-Agent": "buymeatokens" },
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      })
    ).json()) as { id?: unknown };
    if (typeof me.id !== "number" || user.authId !== `github:${me.id}`) return done({ readme: "wrong_account" });

    const markdown = badgeMarkdown({
      base: appUrl(),
      username: user.username,
      style: parseBadgeStyle(saved.style),
      theme: parseBadgeTheme(saved.theme),
    });
    return done(readmeOutcomeQuery(await addBadgeToReadme({ token, repo, username: user.username, markdown })));
  } catch (error) {
    // Only the error itself: no token, no README text.
    await reportError("[readme badge]", error);
    return done({ readme: "github" });
  } finally {
    if (token) await revokeGithubToken(token);
  }
}
