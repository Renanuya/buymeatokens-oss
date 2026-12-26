// The commit receipt (buymeatokens.com/receipt): how many of a public repository's newest commits have an AI co-author
// line, and which tools they name. Counting and wording only; commit-receipt-cache.ts asks GitHub.
//
// The rule is the one of content/blog/show-hn-ai-co-author-data.md: labelled commits only. It can't see unlabelled use
// and says nothing about how much a tool wrote, so no text here may claim either.

/** How many of the newest commits a receipt covers. */
export const RECEIPT_COMMITS = 60;

export const RECEIPT_PATH = "/receipt";

export type ToolCount = { name: string; commits: number };

export type Receipt = {
  /** "owner/name" as GitHub writes it. */
  repo: string;
  /** Commits read: 60, or fewer in a small repository. */
  total: number;
  /** Commits with at least one AI line. */
  labelled: number;
  /** Most named first. A commit that names two tools is in both, so these can add up to more than `labelled`. */
  tools: ToolCount[];
  /** Commits that name more than one tool. */
  shared: number;
  /** When it was counted, Unix milliseconds. */
  at: number;
};

/**
 * "owner/name" from what people paste: the name itself, a GitHub address (any page of the repository) or a clone
 * address. Null when it can't be a repository on GitHub.
 */
export function parseRepo(input: string): string | null {
  if (input.length > 300) return null;
  const path = input.trim().replace(/^(?:git@github\.com:|(?:(?:https?|ssh|git):\/\/)?(?:git@)?(?:www\.)?github\.com\/)/i, "");
  const fromAddress = path !== input.trim();
  const match = /^([a-z\d][a-z\d-]{0,38})\/([\w.-]{1,100})(\/|[/?#].*)?$/i.exec(path);
  // Only an address can have more after the name.
  if (!match || (match[3] && match[3] !== "/" && !fromAddress)) return null;
  const name = match[2].replace(/\.git$/i, "");
  // "." and ".." are never names on GitHub, and in a request they would lead to another address of its API.
  return !name || /^\.+$/.test(name) ? null : `${match[1]}/${name}`;
}

/** The page of one repository's receipt. */
export const receiptPath = (repo: string) => `${RECEIPT_PATH}/${repo}`;

type Tool = {
  name: string;
  /** Addresses only the tool itself signs with. A company's whole domain won't do: its people write commits too. */
  address?: RegExp;
  /** Names that can only be the tool. */
  named: RegExp;
  /** The bare name is also a person's or an everyday word: it counts only without a personal address. */
  bare?: RegExp;
};

// The first match wins. GitHub's addresses for apps look like 123+name[bot]@users.noreply.github.com.
const TOOLS: Tool[] = [
  { name: "Claude", address: /^(?:noreply|claude)@anthropic\.com$|\+claude\[bot\]@/, named: /^claude[ -](?:code|opus|sonnet|haiku|fable|ai|agent|\d)|^claude\[bot\]/, bare: /^claude$/ },
  { name: "Copilot", address: /\+copilot@users\.noreply\.github\.com$|\+copilot-swe-agent\[bot\]@/, named: /^(?:github |microsoft )?copilot\b/ },
  { name: "Cursor", address: /^cursoragent@cursor\.com$|\+cursor\[bot\]@/, named: /^cursor(?:$|[ -]?(?:agent|ai|bot)\b|\[bot\])/ },
  { name: "Codex", address: /^codex@openai\.com$|\+chatgpt-codex-connector\[bot\]@/, named: /^(?:openai |chatgpt )?codex\b|^(?:openai |chatgpt )?gpt-[\w. -]*\(?codex\b/ },
  { name: "ChatGPT", address: /^noreply@openai\.com$/, named: /^(?:openai )?(?:chatgpt|gpt-\d)/ },
  { name: "Gemini", address: /^gemini-code-assist@google\.com$|\+gemini-code-assist\[bot\]@/, named: /^(?:google )?gemini[ -](?:cli|code|pro|flash|ai|agent|\d)|^google gemini$/, bare: /^gemini\b/ },
  { name: "Jules", address: /\+google-labs-jules\[bot\]@/, named: /^google[ -](?:labs[ -])?jules\b/ },
  { name: "Devin", address: /\+devin-ai-integration\[bot\]@/, named: /^devin[ -]ai\b/, bare: /^devin$/ },
  { name: "Windsurf", address: /@(?:windsurf\.(?:ai|com)|codeium\.com)$/, named: /^windsurf\b/ },
  { name: "Aider", address: /@aider\.chat$/, named: /^aider(?:$| \()/ },
  { name: "Amp", address: /^amp@ampcode\.com$/, named: /^(?:sourcegraph )?amp(?:code| code| agent)\b/, bare: /^amp$/ },
  { name: "OpenCode", address: /^noreply@opencode\.ai$/, named: /^opencode\b/ },
];

/** An address nobody reads: a tool's or a placeholder. GitHub's own private addresses belong to people. */
const IMPERSONAL = /^(?:no-?reply@(?!users\.noreply\.github\.com$)|[^@]*@[^@]*\.invalid$)/;

function toolOf(credit: string): string | null {
  const text = credit.slice(0, 300).toLowerCase();
  const open = text.indexOf("<");
  const address = open < 0 ? "" : text.slice(open + 1).split(">")[0].trim();
  // "Assisted-by: Claude:claude-opus-5 some-linter" is how the Linux kernel writes it.
  const name = (open < 0 ? text.split(":")[0] : text.slice(0, open)).trim();
  const byAddress = TOOLS.find((tool) => tool.address?.test(address));
  const byName = TOOLS.find((tool) => tool.named.test(name) || (tool.bare?.test(name) && (!address || IMPERSONAL.test(address))));
  // One address serves several OpenAI tools, so there the name says more.
  if (byAddress?.name === "ChatGPT" && (byName || name.includes("codex"))) return byName?.name ?? "Codex";
  return (byAddress ?? byName)?.name ?? null;
}

const CREDIT = /^[ \t*-]*(?:co-authored-by|assisted-by):(.*)$/gim;
/** Claude Code's own line, usually after a robot emoji. Only at the start of a line: in a sentence it is about the tool. */
const GENERATED = /^[^\w\n]{0,8}generated with \[?claude\b/im;

/** The AI tools a commit message credits, each once. */
export function creditedTools(message: string): string[] {
  const tools = new Set<string>();
  for (const [, credit] of message.matchAll(CREDIT)) {
    const tool = toolOf(credit.trim());
    if (tool) tools.add(tool);
  }
  if (GENERATED.test(message)) tools.add("Claude");
  return [...tools];
}

export function countReceipt(repo: string, messages: string[], at: number): Receipt {
  const counts = new Map<string, number>();
  let labelled = 0;
  let shared = 0;
  for (const message of messages) {
    const tools = creditedTools(message);
    if (tools.length > 0) labelled++;
    if (tools.length > 1) shared++;
    for (const tool of tools) counts.set(tool, (counts.get(tool) ?? 0) + 1);
  }
  const tools = [...counts].map(([name, commits]) => ({ name, commits }))
    .sort((a, b) => b.commits - a.commits || a.name.localeCompare(b.name));
  return { repo, total: messages.length, labelled, tools, shared, at };
}

/** Whole percent. Only none is 0% and only all of them is 100%. */
export function labelledPercent({ labelled, total }: Receipt): number {
  if (labelled === 0 || labelled === total) return labelled === 0 ? 0 : 100;
  return Math.min(99, Math.max(1, Math.round((labelled / total) * 100)));
}

const commits = (count: number) => `${count} commit${count === 1 ? "" : "s"}`;

/** "of the last 60 commits": what stands beside the big number. */
export const lastCommits = ({ total }: Receipt) => (total === 1 ? "of 1 commit" : `of the last ${commits(total)}`);

/** Explains why the tools can add up to more than the labelled commits. Null when no commit names two. */
export const sharedNote = ({ shared }: Receipt) =>
  shared === 0 ? null : shared === 1 ? "1 commit names more than one tool" : `${shared} commits name more than one tool`;

/** The line at the bottom. Friendly at every number, and true: it is about the labels, never about who did the work. */
export function closingLine({ labelled, total }: Receipt): string {
  if (labelled === 0) return "Nothing on the label. Have a lovely day!";
  if (labelled === total) return total === 1 ? "One commit, credit shared." : "Credit shared on every single one.";
  if (labelled === 1) return "One commit shared the credit.";
  if (labelled * 2 === total) return "Split right down the middle.";
  if (labelled * 2 > total) return "Most of these share the credit.";
  if (labelled * 4 >= total) return "Sharing the credit, now and then.";
  return "A few of these share the credit.";
}

/** One plain sentence for link previews and search results. */
export function receiptSummary(receipt: Receipt): string {
  const { labelled, total, tools } = receipt;
  if (labelled === 0) return total === 1 ? "Its only commit has no AI co-author line." : `None of the last ${commits(total)} have an AI co-author line.`;
  const who = total === 1 ? "Its only commit has" : `${labelled} of the last ${commits(total)} ${labelled === 1 ? "has" : "have"}`;
  return `${who} an AI co-author line: ${tools.map((tool) => `${tool.name} ${tool.commits}`).join(", ")}.`;
}

/** What "Post on X" starts the post with; people can change it there. The same facts as the receipt, and a question. */
export function postText({ repo, labelled, total }: Receipt): string {
  if (total === 1) return `The first commit in ${repo} has ${labelled ? "an" : "no"} AI co-author line. How about yours?`;
  if (labelled === 0) return `None of the last ${total} commits in ${repo} have an AI co-author line. How about yours?`;
  return `${labelled} of the last ${total} commits in ${repo} ${labelled === 1 ? "has" : "have"} an AI co-author line. What's yours?`;
}

/** X's own post window, as a plain link: nothing from X loads on our page. */
export const postOnX = (receipt: Receipt, url: string) =>
  `https://x.com/intent/post?${new URLSearchParams({ text: postText(receipt), url })}`;

/** "26 Dec 2026", in UTC so the page and both pictures agree. */
export const countedOn = ({ at }: Receipt) =>
  new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Decorative bars, always the same for a repository: where each starts and how wide it is, over `BARCODE_WIDTH`. */
export const BARCODE_WIDTH = 200;
export function barcode(seed: string): { x: number; width: number }[] {
  let hash = 2166136261;
  for (const char of seed.toLowerCase()) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  const bars: { x: number; width: number }[] = [];
  for (let x = 0; x < BARCODE_WIDTH; ) {
    hash = (Math.imul(hash, 1664525) + 1013904223) >>> 0;
    const width = Math.min(1 + ((hash >>> 24) % 4), BARCODE_WIDTH - x);
    bars.push({ x, width });
    x += width + 1 + ((hash >>> 16) % 3);
  }
  return bars;
}
