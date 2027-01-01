"use server";

import { cookies } from "next/headers";
import { isProduction } from "@/lib/config";
import { isLanguage, LANGUAGE_COOKIE } from "@/lib/i18n/languages";

const YEAR_SEC = 60 * 60 * 24 * 365;

/** Remembers the language picked by hand. Setting a cookie in an action also draws the page again, in that language. */
export async function pickLanguageAction(language: string): Promise<void> {
  if (typeof language !== "string" || !isLanguage(language)) return;
  (await cookies()).set(LANGUAGE_COOKIE, language, { path: "/", maxAge: YEAR_SEC, sameSite: "lax", httpOnly: true, secure: isProduction() });
}
