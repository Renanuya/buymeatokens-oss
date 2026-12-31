// "Fill with AI agent": the creator copies a prompt into the AI agent they already work with (Claude Code, Cursor,
// Codex, a chat assistant), the agent answers with one JSON object, and the creator pastes that answer back.
// This file writes the prompt and reads the answer. Pure: no network, no database, nothing is sent to any model by us.
//
// Which project the answer is about is never guessed and never asked: the feature is only offered once the page has a
// project, and the prompt names it. The answer says which repository it described, so an answer about another one is
// flagged before anything is saved. The project itself is never changed from an answer.
//
// The answer is text from outside: every value goes through the same checks as a typed one (src/lib/profile.ts,
// src/lib/socials.ts), and a value that fails is left out with a note instead of failing the whole answer.

import { oneLine } from "./format";
import {
  BIO_MAX_LENGTH,
  SAVED_PROJECT_NAME_MAX_LENGTH,
  TOKEN_USE_ICONS,
  TOKEN_USE_ITEM_MAX_LENGTH,
  TOKEN_USE_MAX_ITEMS,
  displayUrl,
  githubRepo,
  hasProjectNameText,
  joinTokenUse,
  normalizeProjectUrl,
  tokenUseEntries,
  tokenUseLineProblem,
} from "./profile";
import { SOCIAL_NETWORKS, isSocialKey, normalizeSocial, socialDetail, socialInputValue, type SocialKey, type Socials } from "./socials";

/** The project a prompt is written for: the one saved for the page. */
export type KnownProject = { url: string; name: string | null };

/** What the page holds now, to tell what an answer would change. */
export type PageDetails = {
  bio: string;
  tokenUse: string;
  socials: Socials;
};

/** What an answer holds, checked and ready to save. A key is missing when the answer had nothing usable for it. */
export type AgentFill = {
  /** The repository the answer says it described, as "owner/repo". Only compared with the prompt's; never saved. */
  repo?: string;
  bio?: string;
  /** Lines with their icons, as the page saves them. */
  tokenUse?: string;
  socials?: Socials;
};

// ---------- The prompt ----------

const ABOUT_MIN_LENGTH = 700;
const ABOUT_TARGET_LENGTH = 950;

/** The project as the prompt names it: its link as the page saves it, and its name on one line. */
function named(project: KnownProject): { url: string; name: string } {
  const link = normalizeProjectUrl(project.url);
  const url = "url" in link && link.url ? link.url : oneLine(project.url, 300);
  return { url, name: project.name && hasProjectNameText(project.name) ? oneLine(project.name, SAVED_PROJECT_NAME_MAX_LENGTH) : "" };
}

/** The repository a prompt for `project` names, as "owner/repo", or null when its link isn't a GitHub repository. */
export function promptRepo(project: KnownProject): string | null {
  return githubRepo(named(project).url);
}

/** The text the creator gives their agent. */
export function agentPrompt(project: KnownProject): string {
  const known = named(project);
  return `I am setting up my page on buymeatokens, where supporters buy AI tokens to fund work on an open-source project. Write the details of my page from my project, so I can paste your answer into the site.

The project is ${known.name ? `${known.name}: ` : ""}${known.url}
If you have that repository open, read it there; otherwise open the link. If the repository you have open is a different project, do not describe it: stop and tell me.

Study the project before you write. Read the whole README, the package metadata, the docs, the layout of the source and its main files, recent commits and open issues. You are ready when you can say what the project is for, who uses it, what they do with it and what they get, and how it differs from similar tools. The README's first paragraph reworded is not enough.

Then reply with one JSON object in a code block and nothing else:

\`\`\`json
{
  "project": "${known.url}",
  "about": "",
  "tokenUse": [{ "text": "", "icon": "code" }],
  "links": { "website": "", "github": "", "x": "", "bluesky": "", "linkedin": "", "youtube": "", "discord": "" }
}
\`\`\`

- project: the link of the repository you described, as above.
- about: three short paragraphs with a blank line between them, ${ABOUT_MIN_LENGTH} to ${ABOUT_TARGET_LENGTH} characters in all. The reader sees the project for the first time and is deciding whether to support it. Introduce the project and nothing else. First, what it is, and whose problem it solves. Second, what a person does with it and what they get, with a concrete example of use from the README or docs. Third, what sets it apart from similar tools, in facts the repository states. Third person, starting with the project's name. Plain prose: no headings, lists, bold or links.
- about is not a status update. Everything in it should still be true in six months. Leave out commits, issues, versions, recent changes, bugs, plans, install and setup commands, file names, and internals a user never sees, such as database tables or function names. You read those to understand the project, not to repeat them. A technical fact belongs only when it matters to the people who use the project, such as the language of a library. Not wanted: "Recent commits added CSV export, and an open issue asks for dark mode." Wanted: "A teacher uploads a class list and gets a seating chart to print."
- tokenUse: 4 to ${TOKEN_USE_MAX_ITEMS} lines, each at most ${TOKEN_USE_ITEM_MAX_LENGTH} characters, each one a kind of work an AI agent would do in this project. Find them in open issues, TODOs, recent commits and the roadmap, then write each in words a supporter who has never read the code understands: name the feature as a user knows it, not files, functions or issue numbers, and make it a line that is still true in a few months. Not wanted: "Fixing bugs" (fits any project) or "Refactoring parse_args in core.py" (only a contributor follows it). Wanted: "Making shell completion work in PowerShell". "icon" is one of: ${TOKEN_USE_ICONS.map((icon) => icon.name).join(", ")}.
- links: only the ones you find in the project (README, package metadata, funding file). "github" is the maintainer's profile, not the repository. Leave the others as "".

How to write "about" and "tokenUse":
- Each sentence states a fact a reader could check in the repository. If a sentence would be just as true of another project, put a detail of this one in its place or delete it.
- Use only what you find in the project. Never invent numbers, users, sponsors, links or plans. Leave out what you can't find.
- Say "is" and "has", not "serves as", "stands as", "boasts", "features" or "offers".
- No praise and no claims of importance: nothing is powerful, robust, seamless, modern, comprehensive, cutting-edge, innovative, key, crucial, pivotal, vibrant, rich or a game changer.
- Do not end a sentence with a comment that starts with an "-ing" word, such as ", making it easy to..." or ", ensuring that...". End it at the fact.
- No "not just X but Y", no "X rather than Y", no "whether you are X or Y", no "from X to Y". Do not list things in threes for rhythm.
- Do not use these words: additionally, moreover, furthermore, delve, leverage, enhance, foster, streamline, empower, showcase, highlight, underscore, landscape, ecosystem, journey, testament, tapestry, align with, aims to, designed to, commitment.
- No closing sentence that sums up, no sentence about challenges or the future, and no "experts", "many users" or "the community" without a source in the repository.
- Write in English. No em dashes, emojis, exclamation marks or curly quotes.`;
}

// ---------- The answer ----------

const KNOWN_KEYS = ["project", "about", "tokenUse", "links"] as const;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** The answer's JSON object, wherever it sits in what was pasted: in a code block, or between the first and last brace. */
function findObject(text: string): Record<string, unknown> | null {
  const fenced = [...text.matchAll(/```[a-z]*[ \t]*\n([\s\S]*?)```/gi)].map((match) => match[1]);
  const first = text.indexOf("{");
  const last = text.lastIndexOf("}");
  const candidates = [...fenced, text, first >= 0 && last > first ? text.slice(first, last + 1) : ""];
  for (const candidate of candidates) {
    try {
      const value: unknown = JSON.parse(candidate.trim());
      if (isRecord(value) && KNOWN_KEYS.some((key) => key in value)) return value;
    } catch {
      // Not this one.
    }
  }
  return null;
}

/** Cuts text to `max` characters at the last sentence end, or else the last word, that fits. */
function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const head = text.slice(0, max);
  const sentence = Math.max(head.lastIndexOf(". "), head.lastIndexOf(".\n"));
  if (sentence > max * 0.5) return head.slice(0, sentence + 1).trim();
  const space = head.lastIndexOf(" ");
  return (space > 0 ? head.slice(0, space) : head).trim();
}

const text = (value: unknown): string => (typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim() : "");

/** The repository an answer names, given as a link or as { url }. */
function readRepo(value: unknown): string | undefined {
  const link = normalizeProjectUrl(isRecord(value) ? text(value.url) : text(value));
  return ("url" in link && githubRepo(link.url)) || undefined;
}

function readTokenUse(value: unknown, notes: string[]): string | undefined {
  if (!Array.isArray(value)) return undefined;
  const lines = value.flatMap((item) => {
    const line = oneLine(isRecord(item) ? text(item.text) : text(item), Infinity).replace(/^[-*•]\s+/, "");
    const icon = isRecord(item) ? TOKEN_USE_ICONS.find((known) => known.name === item.icon)?.name ?? null : null;
    return line ? [{ text: line, icon }] : [];
  });
  const fitting = lines.filter((line) => !tokenUseLineProblem(line.text));
  if (fitting.length < lines.length) {
    const long = lines.length - fitting.length;
    notes.push(`${long === 1 ? "One token line was" : `${long} token lines were`} longer than ${TOKEN_USE_ITEM_MAX_LENGTH} characters and left out.`);
  }
  if (fitting.length > TOKEN_USE_MAX_ITEMS) notes.push(`Your page shows up to ${TOKEN_USE_MAX_ITEMS} token lines, so the first ${TOKEN_USE_MAX_ITEMS} were kept.`);
  return joinTokenUse(fitting.slice(0, TOKEN_USE_MAX_ITEMS)) || undefined;
}

function readLinks(value: unknown, notes: string[]): Socials | undefined {
  if (!isRecord(value)) return undefined;
  const socials: Socials = {};
  for (const [name, raw] of Object.entries(value)) {
    const key = name === "twitter" ? "x" : name;
    if (!isSocialKey(key) || !text(raw)) continue;
    const link = normalizeSocial(key, text(raw).slice(0, 300));
    if ("error" in link) notes.push(`The ${SOCIAL_NETWORKS.find((network) => network.key === key)!.label} link didn't look right, so it was left out.`);
    else if (link.url) socials[key] = link.url;
  }
  return Object.keys(socials).length ? socials : undefined;
}

/**
 * Reads what the creator pasted. `notes` say what was left out and why. An error means there was no answer to read,
 * or nothing in it the page can use.
 */
export function readAgentAnswer(pasted: string): { fill: AgentFill; notes: string[] } | { error: string } {
  const answer = findObject(pasted);
  if (!answer) {
    return { error: "That doesn't look like your agent's answer. Paste its whole reply, with the block that starts with {." };
  }
  const notes: string[] = [];
  const fill: AgentFill = {};
  const repo = readRepo(answer.project);
  const about = text(answer.about).replace(/\n{3,}/g, "\n\n");
  if (about.length > BIO_MAX_LENGTH) notes.push(`The about text was longer than ${BIO_MAX_LENGTH.toLocaleString("en-US")} characters, so it was shortened.`);
  if (about) fill.bio = clip(about, BIO_MAX_LENGTH);
  const tokenUse = readTokenUse(answer.tokenUse, notes);
  if (tokenUse) fill.tokenUse = tokenUse;
  const socials = readLinks(answer.links, notes);
  if (socials) fill.socials = socials;
  if (Object.keys(fill).length === 0) return { error: "Your agent's answer had nothing to add to your page. Ask it to try again." };
  if (repo) fill.repo = repo;
  return { fill, notes };
}

// ---------- What it changes ----------

export const FILL_PARTS = ["about", "token-use", "links"] as const;
export type FillPart = (typeof FILL_PARTS)[number];

/** One part of the page an answer would change: what it is, what it would read, and whether something is there now. */
/** One part of the page an answer would change. `value` is what it would hold, in the shape the page shows that part from. */
export type FillChange = { title: string; lines: string[]; replaces: boolean } & (
  | { part: "about" | "token-use"; value: string }
  | { part: "links"; value: Socials }
);

/** The links an answer adds or changes; the page's other links stay as they are. */
function changedLinks(fill: AgentFill, current: PageDetails): SocialKey[] {
  return SOCIAL_NETWORKS.map((network) => network.key).filter((key) => fill.socials?.[key] && fill.socials[key] !== current.socials[key]);
}

/** The parts of the page an answer would change, in the page's order. Parts that already read the same are left out. */
export function fillChanges(fill: AgentFill, current: PageDetails): FillChange[] {
  const changes: FillChange[] = [];
  if (fill.bio && fill.bio !== current.bio.trim()) {
    changes.push({ part: "about", title: "About", value: fill.bio, lines: [fill.bio], replaces: Boolean(current.bio.trim()) });
  }
  if (fill.tokenUse && fill.tokenUse !== current.tokenUse) {
    changes.push({
      part: "token-use",
      title: "Where the tokens go",
      value: fill.tokenUse,
      lines: tokenUseEntries(fill.tokenUse).map((entry) => entry.text),
      replaces: Boolean(current.tokenUse.trim()),
    });
  }
  const links = changedLinks(fill, current);
  if (links.length) {
    changes.push({
      part: "links",
      title: "Links",
      value: Object.fromEntries(links.map((key) => [key, fill.socials![key]!])),
      lines: links.map((key) => {
        const url = fill.socials![key]!;
        return `${SOCIAL_NETWORKS.find((network) => network.key === key)!.label}: ${socialDetail(key, url) ?? displayUrl(url)}`;
      }),
      replaces: links.some((key) => current.socials[key]),
    });
  }
  return changes;
}

/** The repository an answer described when it isn't the one the prompt named, as "owner/repo"; otherwise null. */
export function otherRepo(fill: AgentFill, asked: KnownProject): string | null {
  const wanted = promptRepo(asked);
  return wanted && fill.repo && wanted.toLowerCase() !== fill.repo.toLowerCase() ? fill.repo : null;
}

/**
 * The picked parts as the form the page's save reads (src/lib/profile-form.ts), so an answer is saved by the same
 * code, with the same checks, as what a creator types. Links the answer doesn't have are sent as they are saved.
 */
export function fillForm(fill: AgentFill, parts: readonly FillPart[], current: PageDetails): FormData {
  const form = new FormData();
  if (parts.includes("about") && fill.bio) form.set("bio", fill.bio);
  if (parts.includes("token-use") && fill.tokenUse) form.set("tokenUse", fill.tokenUse);
  if (parts.includes("links") && fill.socials) {
    const merged = { ...current.socials, ...fill.socials };
    for (const network of SOCIAL_NETWORKS) form.set(`social_${network.key}`, socialInputValue(network.key, merged[network.key]));
  }
  return form;
}
