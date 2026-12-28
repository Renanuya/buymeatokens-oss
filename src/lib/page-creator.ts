import { cache } from "react";
import { getUserByUsername, type User } from "./users";

/**
 * The creator as the public sees them: null while an admin has hidden the page. Everything a visitor can reach by
 * handle (the page, checkout, badges, the wall) asks here. Whether a handle is taken doesn't: a hidden page keeps its own.
 */
export async function getPublicCreator(username: string): Promise<User | null> {
  const creator = await getUserByUsername(username);
  return creator && !creator.hiddenAt ? creator : null;
}

/** The creator in a page's address. The layout, the metadata and the page of one request share one database read. */
export const pageCreator = cache((username: string) => getPublicCreator(username));
