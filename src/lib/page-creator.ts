import { cache } from "react";
import { getUserByUsername } from "./users";

/** The creator in a page's address. The layout, the metadata and the page of one request share one database read. */
export const pageCreator = cache((username: string) => getUserByUsername(username));
