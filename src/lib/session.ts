import { createHash } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isProduction } from "./config";
import { safeEqual, sign } from "./crypto";
import { query } from "./db";
import { getSessionUser, type Creator, type User } from "./users";

export const SESSION_COOKIE = "bmt_session";
const MAX_AGE_SEC = 60 * 60 * 24 * 30;

export function sessionCookie(userId: string) {
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp: Date.now() + MAX_AGE_SEC * 1000 })).toString(
    "base64url",
  );
  return {
    name: SESSION_COOKIE,
    value: `${payload}.${sign(payload)}`,
    options: {
      httpOnly: true,
      secure: isProduction(),
      sameSite: "lax" as const,
      path: "/",
      maxAge: MAX_AGE_SEC,
    },
  };
}

type Session = { userId: string; hash: string; expiresAt: number };

function readSession(token: string | undefined): Session | null {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature || !safeEqual(sign(payload), signature)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { uid?: string; exp?: number };
    if (!data.uid || !data.exp || data.exp < Date.now()) return null;
    // Of the signed part only: anything after the signature is ignored above, so a hash of it all could be dodged.
    return { userId: data.uid, hash: createHash("sha256").update(payload).digest("hex"), expiresAt: data.exp };
  } catch {
    return null;
  }
}

export const getCurrentUser = cache(async (): Promise<User | null> => {
  const session = readSession((await cookies()).get(SESSION_COOKIE)?.value);
  return session ? getSessionUser(session.userId, session.hash) : null;
});

/** Logs a session out for good, so a copy of its cookie stops working too. Other devices stay logged in. */
export async function endSession(token: string | undefined) {
  const session = readSession(token);
  if (!session) return;
  await query("INSERT INTO ended_sessions (session_hash, expires_at) VALUES (?, ?) ON CONFLICT (session_hash) DO NOTHING", [
    session.hash,
    session.expiresAt,
  ]);
}

/** Forgets logged-out sessions that have expired by now. Run by the daily cron. */
export async function pruneEndedSessions(now = Date.now()) {
  await query("DELETE FROM ended_sessions WHERE expires_at < ?", [now]);
}

export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** A logged-in user who has claimed a username. */
export async function requireCreator(): Promise<Creator> {
  const user = await requireUser();
  if (!user.username) redirect("/onboarding");
  return user as Creator;
}
