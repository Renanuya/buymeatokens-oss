import { after, NextResponse, type NextRequest } from "next/server";
import { homePathFor } from "@/lib/access";
import { appUrl } from "@/lib/config";
import { safeEqual } from "@/lib/crypto";
import { finishDiscordVerification, isDiscordState } from "@/lib/discord-roles";
import { isReadmeState } from "@/lib/readme-badge";
import { finishReadmeBadge } from "@/lib/readme-badge-callback";
import { sessionCookie } from "@/lib/session";
import { setSignupSource, upsertAuthUser } from "@/lib/users";
import { readSignupSource, SIGNUP_SOURCE_COOKIE } from "@/lib/signup-source";
import { enrollCreatorEmails, sendCreatorWelcome } from "@/lib/creator-emails";
import { reportError } from "@/lib/ops";

const STATE_COOKIE = "bmt_oauth_state";
/** GitHub not answering must end on the login page's error, not hold the person until the function is cut off. */
const GITHUB_TIMEOUT_MS = 10_000;

type GitHubUser = { id?: number; login?: string; name?: string | null; avatar_url?: string };
type GitHubEmail = { email: string; primary: boolean; verified: boolean };

function fail() {
  const res = NextResponse.redirect(`${appUrl()}/login?error=oauth`);
  res.cookies.delete(STATE_COOKIE);
  return res;
}

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  // Discord role verification signs in through the same GitHub app and callback, but never logs anyone in.
  if (isDiscordState(state)) return finishDiscordVerification(req);
  // So does "Add to README" (src/app/readme-badge-actions.ts): it writes one README change and logs no one in.
  if (isReadmeState(state)) return finishReadmeBadge(req);
  const expected = req.cookies.get(STATE_COOKIE)?.value;
  if (!code || !state || !expected || !safeEqual(state, expected)) return fail();

  try {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: `${appUrl()}/api/auth/github/callback`,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
    });
    const { access_token: accessToken } = (await tokenRes.json()) as { access_token?: string };
    if (!accessToken) return fail();

    const headers = {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "buymeatokens",
    };
    const userRes = await fetch("https://api.github.com/user", {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
    });
    const gh = (await userRes.json()) as GitHubUser;
    if (!gh.id) return fail();

    // Always prefer the verified primary address over the optional public profile email.
    // An email lookup outage must not prevent login or overwrite an existing saved address.
    let email: string | null = null;
    try {
      const emailsRes = await fetch("https://api.github.com/user/emails", {
        headers,
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
      const emails = emailsRes.ok ? ((await emailsRes.json()) as GitHubEmail[]) : [];
      email = emails.find((e) => e.primary && e.verified)?.email ?? null;
    } catch {
      console.error("[github oauth] Email lookup failed; continuing login.");
    }

    const user = await upsertAuthUser({
      authId: `github:${gh.id}`,
      login: gh.login ?? null,
      email,
      name: gh.name ?? null,
      avatarUrl: gh.avatar_url ?? null,
    });

    if (user.newlyCreated) {
      const source = readSignupSource(req.cookies.get(SIGNUP_SOURCE_COOKIE)?.value);
      if (source) await setSignupSource(user.id, source).catch((error) => reportError("[signup-source]", user.id, error));
      // Persist the two-email flow first; the minute worker recovers a missed immediate send, but not a missed enrollment.
      await enrollCreatorEmails(user.id).catch((error) => reportError("[creator-email] enroll", user.id, error));
      after(async () => {
        await sendCreatorWelcome(user.id).catch((error) => reportError("[creator-email] welcome", user.id, error));
      });
    }

    const res = NextResponse.redirect(`${appUrl()}${homePathFor(user)}`);
    const cookie = sessionCookie(user.id);
    res.cookies.set(cookie.name, cookie.value, cookie.options);
    res.cookies.delete(STATE_COOKIE);
    res.cookies.delete(SIGNUP_SOURCE_COOKIE);
    return res;
  } catch (error) {
    await reportError("[github oauth]", error);
    return fail();
  }
}
