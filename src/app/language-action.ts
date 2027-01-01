"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isProduction } from "@/lib/config";
import { homePath, isLanguage, LANGUAGE_COOKIE } from "@/lib/i18n/languages";

const YEAR_SEC = 60 * 60 * 24 * 365;

/**
 * Remembers the language picked by hand. Setting a cookie in an action also draws the page again, in that language.
 * The homepage has an address per language, so from there (`home`) it leads to the other one.
 */
export async function pickLanguageAction(language: string, home = false): Promise<void> {
  if (typeof language !== "string" || !isLanguage(language)) return;
  (await cookies()).set(LANGUAGE_COOKIE, language, { path: "/", maxAge: YEAR_SEC, sameSite: "lax", httpOnly: true, secure: isProduction() });
  if (home) redirect(homePath(language));
}
