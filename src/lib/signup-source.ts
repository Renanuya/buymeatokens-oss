// Where a new creator came from: the landing page's `?ref=` tag, or else the referring site. It is read only when
// "Continue with GitHub" is pressed, travels through GitHub sign-in in a ten-minute cookie and is saved once,
// on the new account. Nothing is stored while someone only looks around.
import { classifyVisit, decodeSource, encodeSource, referrerHost } from "./visit-source";

export const SIGNUP_SOURCE_COOKIE = "bmt_signup_source";
/** The query name on /api/auth/github. */
export const SIGNUP_SOURCE_PARAM = "source";

/** The value to send with a press of the sign-in button. `landingUrl` is the address this page load started on. */
export function signupSourceFrom(input: { landingUrl: string; referrer: string; ownHost: string }): string {
  return encodeSource(
    classifyVisit({
      ref: new URL(input.landingUrl).searchParams.get("ref") ?? "",
      referrer: referrerHost(input.referrer) ?? "",
      ownHosts: [input.ownHost],
    }),
  );
}

/** What the browser sent, if it is a source we know. Anyone can edit it, so it is only ever a count, never access. */
export function readSignupSource(raw: string | null | undefined): string | null {
  if (!raw || raw.length > 120 || !/^[a-z0-9._:-]+$/.test(raw)) return null;
  return decodeSource(raw).source === "unknown" ? null : raw;
}
