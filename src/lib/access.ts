import { resumePath } from "./setup";
import type { User } from "./users";

/** The admins' `auth_id`s, or none when the list is missing or has anything but numbers in it. */
export function adminAuthIds(): string[] {
  const ids = (process.env.ADMIN_GITHUB_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return ids.every((id) => /^[1-9]\d*$/.test(id)) ? ids.map((id) => `github:${id}`) : [];
}

/**
 * Who may use /admin: the numeric GitHub account ids in ADMIN_GITHUB_IDS (comma separated). An id stays with its account
 * for good; a login can change. A list that is missing, or has anything but numbers in it, admits nobody. A development
 * login has no GitHub id, so it is never an admin.
 */
export function isAdmin(user: Pick<User, "authId"> | null): boolean {
  return user !== null && adminAuthIds().includes(user.authId);
}

/** Where a signed-in user belongs: their dashboard, or the next setup step. */
export function homePathFor(
  user: Pick<User, "username" | "setupProgress" | "setupDoneAt">,
): string {
  return user.username ? resumePath(user) : "/onboarding";
}
