import { describe, expect, it } from "vitest";
import { AGENT_ANSWER_MAX_LENGTH, agentPrompt, answerDraft, readAgentAnswer, type AgentAnswer, type AgentPage } from "../src/lib/agent-fill";
import { tokenUseEntries } from "../src/lib/profile";

const EMPTY: AgentPage = { name: "Maker", bio: "", tokenUse: "", thankYou: "", projectUrl: null, projectName: null, socials: {}, goal: null };
const FULL: AgentPage = {
  name: "Maker",
  bio: 'Docs from "code" {fast}.',
  tokenUse: "Drafting docs\u001ftext\nReviews",
  thankYou: "Thanks!",
  projectUrl: "https://github.com/maker/docsmith",
  projectName: "Docsmith",
  socials: { github: "https://github.com/maker" },
  goal: { units: 50, reached: 20, period: "monthly" },
};

const read = (value: unknown): AgentAnswer => {
  const answer = readAgentAnswer(typeof value === "string" ? value : JSON.stringify(value));
  if ("error" in answer) throw new Error(answer.error);
  return answer;
};
const errorOf = (pasted: string) => {
  const answer = readAgentAnswer(pasted);
  return "error" in answer ? answer.error : null;
};

describe("the prompt for the creator's agent", () => {
  it("asks for the page address only in the guided setup, and shows the page only when there is one", () => {
    expect(agentPrompt(null)).toContain('- "username"');
    expect(agentPrompt(null)).not.toContain("<current-page>");
    expect(agentPrompt(FULL)).not.toContain('- "username"');
    expect(agentPrompt(FULL)).toContain('"projectUrl": "https://github.com/maker/docsmith"');
    expect(agentPrompt(FULL)).toContain('"icon": "text"');
    expect(agentPrompt(FULL)).not.toContain("\u001f");
  });

  it("changes nothing when it is pasted back instead of an answer", () => {
    expect(errorOf(agentPrompt(null))).toContain("couldn't find");
    expect(answerDraft(read(agentPrompt(FULL)), FULL)).toEqual({});
  });
});

describe("finding the answer in what was pasted", () => {
  it("reads a bare object, a code block, and an object with prose around it", () => {
    const json = '{ "bio": "A tool for {braces} and \\"quotes\\"." }';
    for (const pasted of [json, `\`\`\`json\n${json}\n\`\`\``, `I read {the repo} and wrote this:\n\n${json}\n\nWant {changes}?`]) {
      expect(read(pasted).bio).toBe('A tool for {braces} and "quotes".');
    }
  });

  it("takes the last answer when the agent corrected itself, and skips other JSON", () => {
    expect(read('{"bio":"First."} then {"bio":"Second."} and {"scripts":{"test":"vitest"}}').bio).toBe("Second.");
  });

  it("says what to do about an empty, broken, unrelated or oversized paste", () => {
    expect(errorOf("  \n")).toContain("Paste your agent's answer");
    for (const pasted of ["Sure, I can help!", '{"bio": "cut off', "[1, 2]", '{"name":"left-pad"}', "{".repeat(20_000)]) {
      expect(errorOf(pasted)).toContain("couldn't find");
    }
    expect(errorOf("x".repeat(AGENT_ANSWER_MAX_LENGTH + 1))).toContain("too long");
  });
});

describe("reading each field", () => {
  it("takes a full answer", () => {
    const answer = read({
      username: " Tiny-LLM ",
      displayName: "Tiny\nLLM",
      projectUrl: "github.com/you/tiny-llm.git",
      projectName: "tiny-llm",
      bio: "One.\r\n\r\nTwo.",
      tokenUse: [{ text: "Fixing open bugs", icon: "alert" }, "Writing docs", { text: "Evals", icon: "rocket" }],
      goal: { millions: 50, period: "monthly" },
      links: { github: "you", x: "@you", myspace: "you" },
      thankYou: "Thank you.\nReally.",
    });
    expect(answer).toMatchObject({
      username: "tiny-llm",
      name: "Tiny LLM",
      projectUrl: "https://github.com/you/tiny-llm",
      projectName: "tiny-llm",
      bio: "One.\n\nTwo.",
      goal: { units: 50, period: "monthly" },
      socials: { github: "https://github.com/you", x: "https://x.com/you" },
      thankYou: "Thank you. Really.",
      problems: [],
    });
    expect(tokenUseEntries(answer.tokenUse!)).toEqual([
      { text: "Fixing open bugs", icon: "alert" },
      { text: "Writing docs", icon: null },
      { text: "Evals", icon: null },
    ]);
  });

  it("leaves out a field over its limit, names it, and still takes the others", () => {
    const answer = read({
      username: "a",
      displayName: "x".repeat(61),
      projectUrl: "https://example.com",
      projectName: "x".repeat(81),
      bio: "x".repeat(1_001),
      tokenUse: Array.from({ length: 7 }, (_, i) => `Line ${i}`),
      goal: { millions: 1.5 },
      links: { linkedin: "https://evil.example/in/you", github: "you" },
      thankYou: "Still here.",
    });
    expect(answer.problems.map((p) => p.field)).toEqual([
      "Your link", "Display name", "Project", "Project name", "About", "Where the tokens go", "Token goal", "LinkedIn",
    ]);
    expect({ ...answer, problems: [] }).toEqual({ thankYou: "Still here.", socials: { github: "https://github.com/you" }, problems: [] });
  });

  it("names fields of the wrong type instead of guessing", () => {
    const answer = read({ bio: 5, tokenUse: "Docs", goal: 50, links: "github.com/you", displayName: ["A"] });
    expect(answer.problems).toHaveLength(5);
    expect(answerDraft(answer, EMPTY)).toEqual({});
  });

  it("never empties a field, and never carries payment details, consent or a photo", () => {
    const answer = read({
      bio: "", thankYou: null, tokenUse: [], links: { github: "" }, goal: { millions: null },
      paypalEmail: "a@example.com", stripeKey: "rk_live_x", usdcAddress: "0x1", terms: true, avatarUrl: "https://example.com/a.png",
    });
    expect(answer).toEqual({ problems: [] });
    expect(answerDraft(answer, FULL)).toEqual({});
  });
});

describe("what an answer changes on the page", () => {
  it("adds links to the ones there and keeps the goal's period when none is given", () => {
    const answer = read({ links: { x: "you" }, goal: { millions: 80 } });
    expect(answerDraft(answer, FULL)).toEqual({
      socials: { github: "https://github.com/maker", x: "https://x.com/you" },
      goal: { units: 80, period: "monthly" },
    });
    expect(answerDraft(answer, EMPTY).goal).toEqual({ units: 80, period: "one-time" });
  });

  it("puts a name alone on the project already there, and takes a new project's name from its link", () => {
    expect(answerDraft(read({ projectName: "Docs" }), FULL)).toEqual({ project: { url: FULL.projectUrl, name: "Docs" } });
    expect(answerDraft(read({ projectName: "Docs" }), EMPTY)).toEqual({});
    expect(answerDraft(read({ projectUrl: "github.com/maker/other" }), FULL)).toEqual({ project: { url: "https://github.com/maker/other", name: "other" } });
    expect(answerDraft(read({ projectUrl: "github.com/Maker/Docsmith" }), FULL)).toEqual({});
  });

  it("leaves out what already reads that way", () => {
    expect(answerDraft(read({ displayName: "Maker", bio: FULL.bio, thankYou: "Better thanks." }), FULL)).toEqual({ thankYou: "Better thanks." });
  });
});
