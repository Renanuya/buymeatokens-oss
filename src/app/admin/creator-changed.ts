import { revalidatePath } from "next/cache";

/** Everything that shows creators: the lists are cached per page, and so is the creator's own page. */
export function creatorChanged() {
  for (const path of ["/", "/directory", "/leaderboard", "/sitemap.xml"]) revalidatePath(path);
  revalidatePath("/[username]", "page");
  revalidatePath("/admin", "layout");
}
