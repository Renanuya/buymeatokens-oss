import { Fragment, createElement, type ReactNode } from "react";
import { DEFAULT_LANGUAGE, type Language } from "./languages";
import type { tr } from "./tr";

/** The English text, which is also its name in every translation. TypeScript refuses one that isn't translated. */
export type Text = keyof typeof tr;
export type Translations = Record<Text, string>;

export type T = {
  /** The text in this language, with each {name} filled in. */
  (text: Text, values?: Record<string, string | number>): string;
  /** The same with elements as values, such as a link in the middle of a sentence. */
  rich(text: Text, values: Record<string, ReactNode>): ReactNode;
  language: Language;
};

const VALUE = /\{([a-z]+)\}/g;

/** The text with each {name} filled in. A value that wasn't given stays visible as {name}. */
export const fill = (text: string, values: Record<string, string | number>): string =>
  text.replace(VALUE, (match, name: string) => (Object.hasOwn(values, name) ? String(values[name]) : match));

/** The same with elements as values. */
export const fillRich = (text: string, values: Record<string, ReactNode>): ReactNode =>
  // Split by a pattern with one group: every second piece is a name.
  text
    .split(VALUE)
    .map((piece, i) => createElement(Fragment, { key: i }, i % 2 === 0 ? piece : Object.hasOwn(values, piece) ? values[piece] : `{${piece}}`));

/** `translations` is null for English. */
export function translator(language: Language, translations: Translations | null): T {
  const find = (text: Text) => translations?.[text] ?? text;
  const t = (text: Text, values: Record<string, string | number> = {}) => fill(find(text), values);
  const rich = (text: Text, values: Record<string, ReactNode>) => fillRich(find(text), values);
  return Object.assign(t, { rich, language });
}

export const ENGLISH = translator(DEFAULT_LANGUAGE, null);
