import { NextResponse, type NextRequest } from "next/server";
import { appUrl, githubConfigured, isProduction } from "@/lib/config";
import { randomToken } from "@/lib/crypto";
import { readSignupSource, SIGNUP_SOURCE_COOKIE, SIGNUP_SOURCE_PARAM } from "@/lib/signup-source";

const STATE_COOKIE = "bmt_oauth_state";

export async function GET(req: NextRequest) {
  if (!githubConfigured()) {
    return NextResponse.redirect(`${appUrl()}/login?error=github_not_configured`);
  }

  const state = randomToken();
  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", process.env.GITHUB_CLIENT_ID!);
  url.searchParams.set("redirect_uri", `${appUrl()}/api/auth/github/callback`);
  // Read verified email addresses, including a private primary address.
  url.searchParams.set("scope", "user:email");
  url.searchParams.set("state", state);

  const res = NextResponse.redirect(url);
  res.cookies.set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: isProduction(),
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  // The first press wins: someone who cancels on GitHub and tries again would otherwise count as coming from GitHub.
  const source = readSignupSource(req.cookies.get(SIGNUP_SOURCE_COOKIE)?.value) ?? readSignupSource(req.nextUrl.searchParams.get(SIGNUP_SOURCE_PARAM));
  if (source) {
    res.cookies.set(SIGNUP_SOURCE_COOKIE, source, { httpOnly: true, secure: isProduction(), sameSite: "lax", path: "/", maxAge: 600 });
  } else {
    res.cookies.delete(SIGNUP_SOURCE_COOKIE);
  }
  return res;
}
