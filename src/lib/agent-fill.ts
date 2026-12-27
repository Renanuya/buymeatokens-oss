// "Fill with your AI agent": the creator copies a prompt into the AI agent they already work with (Claude Code,
// Cursor, Codex, a chat assistant), the agent answers with one JSON object, and the creator pastes that answer back.
// This file writes the prompt and reads the answer. Pure: no network, no database, nothing is sent to any model by us.
//
// Which project the answer is about is never guessed. When the page already has a project, the prompt names it. When
// it doesn't, the prompt has the agent use the repository it is opened in, or ask the creator, and the answer says
// which repository it described, so the creator sees it before anything is saved.
//
// The answer is text from outside: every value goes through the same checks as a typed one (src/lib/profile.ts,
// src/lib/socials.ts), and a value that fails is left out with a note instead of failing the whole answer.

import { oneLine } from "./format";
import {
  BIO_MAX_LENGTH,
  PROJECT_NAME_MAX_LENGTH,
  TOKEN_USE_ICONS,
  TOKEN_USE_ITEM_MAX_LENGTH,
  TOKEN_USE_MAX_ITEMS,
  displayUrl,
  githubRepo,
  hasProjectNameText,
  joinTokenUse,
  normalizeProjectUrl,
  resolveProjectName,
  tokenUseEntries,
  tokenUseLineProblem,
} from "./profile";
import { SOCIAL_NETWORKS, isSocialKey, normalizeSocial, socialDetail, socialInputValue, type SocialKey, type Socials } from "./socials";

/** The project a prompt is written for: the one saved for the page, or the one in the form right now. */
export type KnownProject = { url: string; name: string | null };

/** What the page holds now, to tell what an answer would change. */
export type PageDetails = {
  projectUrl: string | null;
  projectName: string | null;
  bio: string;
  tokenUse: string;
  socials: Socials;
};

/** What an answer holds, checked and ready to save. A key is missing when the answer had nothing usable for it. */
export type AgentFill = {
  project?: { url: string; name: string | null };
  bio?: string;
  /** Lines with their icons, as the page saves them. */
  tokenUse?: string;
  socials?: Socials;
};

// ---------- The prompt ----------

const ABOUT_TARGET_LENGTH = 600;

/** The prompt's project, when its link is one the page could save. */
function knownProject(project: KnownProject | null): { url: string; name: string } | null {
  const link = project ? normalizeProjectUrl(project.url) : null;
  if (!link || !("url" in link) || !link.url) return null;
  const name = project?.name && hasProjectNameText(project.name) ? oneLine(project.name, PROJECT_NAME_MAX_LENGTH) : "";
  return { url: link.url, name };
}

/** The repository a prompt for `project` names, as "owner/repo", or null when the agent is left to say which it is. */
export function promptRepo(project: KnownProject | null): string | null {
  return githubRepo(knownProject(project)?.url ?? null);
}

/** The text the creator gives their agent. */
export function agentPrompt(project: KnownProject | null): string {
  const known = knownProject(project);
  const which = known
    ? `The project is ${known.name ? `${known.name}: ` : ""}${known.url}
If you have that repository open, read it there; otherwise open the link. If the repository you have open is a different project, do not describe it: stop and tell me.`
    : `The project is the repository you have open right now. Get its GitHub link with \`git remote get-url origin\`.
If you have no repository open and I have not told you which project I mean, ask me for its GitHub link before you answer. Never guess which project it is.`;

  return `I am setting up my page on buymeatokens, where supporters buy AI tokens to fund work on an open-source project. Write the details of my page from my project, so I can paste your answer into the site.

${which}

Read the README and whatever else you need (package metadata, docs, recent commits, open tasks). Then reply with one JSON object in a code block and nothing else:

\`\`\`json
{
  "project": { "url": "https://github.com/owner/repo", "name": "Project name" },
  "about": "",
  "tokenUse": [{ "text": "", "icon": "code" }],
  "links": { "website": "", "github": "", "x": "", "bluesky": "", "linkedin": "", "youtube": "", "discord": "" }
}
\`\`\`

- project: the GitHub repository you described and the name people know it by (at most ${PROJECT_NAME_MAX_LENGTH} characters).
- about: 2 to 4 short sentences, at most ${ABOUT_TARGET_LENGTH} characters. Say what the project is, what it does and who it is for, with one concrete detail that sets it apart. Third person, starting with the project's name. Plain prose: no headings, lists or links.
- tokenUse: 3 to ${TOKEN_USE_MAX_ITEMS} lines, each at most ${TOKEN_USE_ITEM_MAX_LENGTH} characters, saying what AI tokens will pay for in this project, such as "Reviewing pull requests" or "Writing tests for the parser". Base them on work this project really needs. "icon" is one of: ${TOKEN_USE_ICONS.map((icon) => icon.name).join(", ")}.
- links: only the ones you find in the project (README, package metadata, funding file). "github" is the maintainer's profile, not the repository. Leave the others as "".
- Write in English, in a plain, specific and calm voice. No hype words, no emojis, no exclamation marks.
- Use only facts you find in the project. Never invent numbers, users, sponsors, links or plans. Leave out anything you can't find.`;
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

function readProject(value: unknown, notes: string[]): AgentFill["project"] {
  const url = isRecord(value) ? text(value.url) : text(value);
  if (!url) return undefined;
  const link = normalizeProjectUrl(url);
  if ("error" in link || !link.url) {
    notes.push("The project link wasn't a GitHub repository, so it was left out.");
    return undefined;
  }
  const named = resolveProjectName(isRecord(value) ? oneLine(text(value.name), PROJECT_NAME_MAX_LENGTH) : "", link.url);
  // A name the site won't show falls back to the repository's own.
  const name = "error" in named ? resolveProjectName("", link.url) : named;
  return { url: link.url, name: "name" in name ? name.name : null };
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
  const project = readProject(answer.project, notes);
  if (project) fill.project = project;
  const about = text(answer.about).replace(/\n{3,}/g, "\n\n");
  if (about.length > BIO_MAX_LENGTH) notes.push(`The about text was longer than ${BIO_MAX_LENGTH.toLocaleString("en-US")} characters, so it was shortened.`);
  if (about) fill.bio = clip(about, BIO_MAX_LENGTH);
  const tokenUse = readTokenUse(answer.tokenUse, notes);
  if (tokenUse) fill.tokenUse = tokenUse;
  const socials = readLinks(answer.links, notes);
  if (socials) fill.socials = socials;
  if (Object.keys(fill).length === 0) return { error: "Your agent's answer had nothing to add to your page. Ask it to try again." };
  return { fill, notes };
}

// ---------- What it changes ----------

export const FILL_PARTS = ["project", "about", "token-use", "links"] as const;
export type FillPart = (typeof FILL_PARTS)[number];

/** One part of the page an answer would change: what it is, what it would read, and whether something is there now. */
export type FillChange = { part: FillPart; title: string; lines: string[]; replaces: boolean };

const sameRepo = (a: string | null, b: string | null) => (a ?? "").toLowerCase() === (b ?? "").toLowerCase();

/** The links an answer adds or changes; the page's other links stay as they are. */
function changedLinks(fill: AgentFill, current: PageDetails): SocialKey[] {
  return SOCIAL_NETWORKS.map((network) => network.key).filter((key) => fill.socials?.[key] && fill.socials[key] !== current.socials[key]);
}

/** The parts of the page an answer would change, in the page's order. Parts that already read the same are left out. */
export function fillChanges(fill: AgentFill, current: PageDetails): FillChange[] {
  const changes: FillChange[] = [];
  if (fill.project && (!sameRepo(fill.project.url, current.projectUrl) || (fill.project.name ?? "") !== (current.projectName ?? ""))) {
    changes.push({
      part: "project",
      title: "Project",
      lines: [[fill.project.name, displayUrl(fill.project.url)].filter(Boolean).join(" · ")],
      replaces: Boolean(current.projectUrl) && !sameRepo(fill.project.url, current.projectUrl),
    });
  }
  if (fill.bio && fill.bio !== current.bio.trim()) {
    changes.push({ part: "about", title: "About", lines: [fill.bio], replaces: Boolean(current.bio.trim()) });
  }
  if (fill.tokenUse && fill.tokenUse !== current.tokenUse) {
    changes.push({
      part: "token-use",
      title: "Where the tokens go",
      lines: tokenUseEntries(fill.tokenUse).map((entry) => entry.text),
      replaces: Boolean(current.tokenUse.trim()),
    });
  }
  const links = changedLinks(fill, current);
  if (links.length) {
    changes.push({
      part: "links",
      title: "Links",
      lines: links.map((key) => {
        const url = fill.socials![key]!;
        return `${SOCIAL_NETWORKS.find((network) => network.key === key)!.label}: ${socialDetail(key, url) ?? displayUrl(url)}`;
      }),
      replaces: links.some((key) => current.socials[key]),
    });
  }
  return changes;
}

/**
 * The repository an answer described when it isn't the one the prompt named, as "owner/repo"; null when they match,
 * or when the prompt named none.
 */
export function otherRepo(fill: AgentFill, asked: KnownProject | null): string | null {
  const wanted = promptRepo(asked);
  const got = githubRepo(fill.project?.url ?? null);
  return wanted && got && wanted.toLowerCase() !== got.toLowerCase() ? got : null;
}

/**
 * The picked parts as the form the page's save reads (src/lib/profile-form.ts), so an answer is saved by the same
 * code, with the same checks, as what a creator types. Links the answer doesn't have are sent as they are saved.
 */
export function fillForm(fill: AgentFill, parts: readonly FillPart[], current: PageDetails): FormData {
  const form = new FormData();
  if (parts.includes("project") && fill.project) {
    form.set("projectUrl", fill.project.url);
    form.set("projectName", fill.project.name ?? "");
  }
  if (parts.includes("about") && fill.bio) form.set("bio", fill.bio);
  if (parts.includes("token-use") && fill.tokenUse) form.set("tokenUse", fill.tokenUse);
  if (parts.includes("links") && fill.socials) {
    const merged = { ...current.socials, ...fill.socials };
    for (const network of SOCIAL_NETWORKS) form.set(`social_${network.key}`, socialInputValue(network.key, merged[network.key]));
  }
  return form;
}
