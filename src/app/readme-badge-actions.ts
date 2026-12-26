"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { parseBadgeStyle, parseBadgeTheme } from "@/lib/badge-options";
import { appUrl, githubConfigured, isProduction } from "@/lib/config";
import { randomToken } from "@/lib/crypto";
import { githubRepo } from "@/lib/profile";
import { signReadmeAnswer } from "@/lib/readme-answer";
import { README_RETURN_PATHS, README_STATE_COOKIE, README_STATE_PREFIX, readmeReturnPath } from "@/lib/readme-badge";
import { requireCreator } from "@/lib/session";

/**
 * "Add to README": ask GitHub for one-time write access to the creator's public repos, then the callback
 * (src/lib/readme-badge-callback.ts, through the login callback) adds the badge and revokes the token. A server action (a POST
 * with an Origin check) starts it, never a link: once someone has granted the scope GitHub skips its consent screen,
 * so a cross-site GET could otherwise change their README without a click here.
 */
export async function startReadmeBadgeAction(formData: FormData): Promise<void> {
  const user = await requireCreator();
  const requested = String(formData.get("back") ?? "");
  const back = (README_RETURN_PATHS as readonly string[]).includes(requested) ? requested : "/dashboard";
  const answer = (code: string): never => redirect(readmeReturnPath(back, signReadmeAnswer(user.id, { readme: code })));

  if (!githubConfigured()) answer("unavailable");
  if (!user.authId.startsWith("github:")) answer("github_login");
  const repo = githubRepo(user.projectUrl);
  if (!repo) answer("no_project");
  // The badge only ever goes to the saved project. The form says which one the creator was looking at, so a project
  // changed in another tab stops here instead of getting a badge nobody asked for.
  const expected = String(formData.get("repo") ?? "");
  if (expected && expected.toLowerCase() !== repo!.toLowerCase()) answer("changed");

  const state = README_STATE_PREFIX + randomToken();
  (await cookies()).set(
    README_STATE_COOKIE,
    JSON.stringify({
      state,
      user: user.id,
      style: parseBadgeStyle(String(formData.get("style") ?? "")),
      theme: parseBadgeTheme(String(formData.get("theme") ?? "")),
      back,
      repo,
    }),
    { httpOnly: true, secure: isProduction(), sameSite: "lax", path: "/", maxAge: 600 },
  );

  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", process.env.GITHUB_CLIENT_ID!);
  // The login callback: the only address registered for the app. It hands README states to finishReadmeBadge.
  url.searchParams.set("redirect_uri", `${appUrl()}/api/auth/github/callback`);
  url.searchParams.set("scope", "public_repo");
  url.searchParams.set("state", state);
  url.searchParams.set("allow_signup", "false");
  redirect(url.toString());
}
