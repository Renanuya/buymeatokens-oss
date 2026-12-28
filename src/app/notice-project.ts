import { after } from "next/server";
import { reportError } from "@/lib/ops";
import { checkRepoOwners, recordProject } from "@/lib/repo-notices";
import type { User } from "@/lib/users";

/**
 * After a creator's project was saved: notes one from someone else's GitHub account, and looks its owner up once the
 * answer is sent. `user` is as it was before the save. Never fails the save; the minute worker repeats a missed lookup.
 */
export async function noticeProject(user: User, projectUrl: string | null): Promise<void> {
  try {
    if (!(await recordProject(user, projectUrl))) return;
    after(() => checkRepoOwners({ creatorId: user.id }).catch((error) => reportError("[repo notice]", user.id, error)));
  } catch (error) {
    await reportError("[repo notice]", user.id, error);
  }
}
