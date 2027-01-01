"use client";

import { usePathname } from "next/navigation";
import { useTransition } from "react";
import { useT } from "#language";
import { pickLanguageAction } from "@/app/language-action";
import { HOME_PATHS, LANGUAGES, type Language } from "@/lib/i18n/languages";
import { Select } from "./ui/select";

/** The site's language, by hand. It is remembered, and what is typed on the page stays. */
export function LanguagePicker() {
  const t = useT();
  const home = HOME_PATHS.includes(usePathname() ?? "");
  const [pending, startTransition] = useTransition();
  return (
    <Select
      aria-label={t("Language")}
      value={t.language}
      disabled={pending}
      onChange={(event) => {
        const language = event.target.value;
        startTransition(() => pickLanguageAction(language, home));
      }}
    >
      {(Object.keys(LANGUAGES) as Language[]).map((language) => (
        <option key={language} value={language} lang={language}>
          {LANGUAGES[language]}
        </option>
      ))}
    </Select>
  );
}
