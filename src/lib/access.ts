import { resumePath } from "./setup";
import type { User } from "./users";

// Who can claim a page. Signups are open by default: anyone who signs in with GitHub goes straight to
// onboarding. Set GATED_SIGNUPS=true to bring back the early access gate (apply at /apply; approving needs a screen, there is none now).

export function signupsGated(): boolean {
  return process.env.GATED_SIGNUPS === "true";
}

/**
 * Who may use /admin: the numeric GitHub account ids in ADMIN_GITHUB_IDS (comma separated). An id stays with its account
 * for good; a login can change. A list that is missing, or has anything but numbers in it, admits nobody. A development
 * login has no GitHub id, so it is never an admin.
 */
export function isAdmin(user: Pick<User, "authId"> | null): boolean {
  if (!user) return false;
  const ids = (process.env.ADMIN_GITHUB_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return ids.every((id) => /^[1-9]\d*$/.test(id)) && ids.some((id) => user.authId === `github:${id}`);
}

export function hasAccess(user: Pick<User, "accessStatus" | "authId" | "username">): boolean {
  return !signupsGated() || Boolean(user.username) || user.accessStatus === "approved" || isAdmin(user);
}

/** Where a signed-in user belongs: their dashboard, the next setup step, or the application. */
export function homePathFor(
  user: Pick<User, "accessStatus" | "authId" | "username" | "setupProgress" | "setupDoneAt">,
): string {
  if (user.username) return resumePath(user);
  return hasAccess(user) ? "/onboarding" : "/apply";
}
