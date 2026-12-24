/** What a person reads in rendered markup: the parts outside the tags, with React's entities turned back. Only for assertions. */
export function visibleText(html: string): string {
  const parts = html.split("<").map((part, i) => (i === 0 ? part : part.slice(part.indexOf(">") + 1)));
  const entities: Record<string, string> = { "&amp;": "&", "&#x27;": "'", "&apos;": "'", "&quot;": '"' };
  return parts.join("").replace(/&(?:amp|#x27|apos|quot);/g, (entity) => entities[entity]).replace(/\s+/g, " ").trim();
}
