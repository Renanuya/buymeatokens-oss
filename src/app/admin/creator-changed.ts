import { revalidatePath } from "next/cache";
import { HOME_PATHS } from "@/lib/i18n/languages";

/** Everything that shows creators: the lists are cached per page, and so is the creator's own page. */
export function creatorChanged() {
  for (const path of [...HOME_PATHS, "/directory", "/leaderboard", "/sitemap.xml"]) revalidatePath(path);
  revalidatePath("/[username]", "page");
  revalidatePath("/admin", "layout");
}
