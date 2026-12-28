import { devLoginEnabled } from "./config";
import { query, str } from "./db";

export type RecentCreator = { username: string; displayName: string; avatarUrl: string | null };

/** The four newest registered creators with a page; preview local creators only with development login enabled. */
export async function listRecentCreators(): Promise<RecentCreator[]> {
  const realAccount = devLoginEnabled() ? "" : " AND auth_id NOT LIKE 'dev:%'";
  const rs = await query(
    `SELECT username, display_name, avatar_url FROM users
     WHERE username IS NOT NULL AND hidden_at IS NULL${realAccount}
     ORDER BY created_at DESC, id DESC
     LIMIT 4`,
  );
  return rs.rows.map((r) => ({
    username: String(r.username),
    displayName: str(r.display_name) ?? "",
    avatarUrl: str(r.avatar_url),
  }));
}
