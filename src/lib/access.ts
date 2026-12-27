import { resumePath } from "./setup";
import type { User } from "./users";

/**
 * GitHub logins allowed into /admin, from ADMIN_GITHUB_LOGINS (comma separated, case-insensitive). Only accounts that
 * signed in with GitHub count, so a development login that picks the same name never does. A renamed GitHub login
 * can be claimed by someone else, so when an admin renames their account, update the list.
 */
export function isAdmin(user: Pick<User, "login" | "authId"> | null): boolean {
  if (!user?.login || !user.authId.startsWith("github:")) return false;
  const admins = (process.env.ADMIN_GITHUB_LOGINS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return admins.includes(user.login.toLowerCase());
}

/** Where a signed-in user belongs: their dashboard, or the next setup step. */
export function homePathFor(
  user: Pick<User, "username" | "setupProgress" | "setupDoneAt">,
): string {
  return user.username ? resumePath(user) : "/onboarding";
}
