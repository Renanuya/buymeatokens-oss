import type { ArticleStatus } from "./article-rules";

// Articles for the demo creators (demo-seed.ts): one of each state its author can see.

const DAY = 86_400_000;

type DemoArticle = { id: string; creator: string; status: ArticleStatus; ageMs: number; slug?: string; note?: string; title: string; summary: string; body: string };

export const DEMO_ARTICLES: DemoArticle[] = [
  {
    id: "demo-full-docs",
    creator: "demo-full",
    status: "published",
    ageMs: 6 * DAY,
    slug: "what-i-learned-rewriting-our-docs-generator-twice",
    title: "What I learned rewriting our docs generator twice",
    summary: "The first rewrite was for me. The second was for the people using it. Only one of them was worth the three months.",
    body: `Docsmith began as a script I ran on Friday afternoons. A year later other teams depended on it, and I was afraid to touch it. So I rewrote it. Then I had to do it again.

## The first rewrite solved my problem

The code was hard to read, so I made it easy to read. I split it into packages, renamed everything and added a plugin system. It took two months, and nobody who used the tool noticed a difference.

That should have worried me more than it did. The open issues were still the same ones:

- Large repositories ran out of memory
- One broken file stopped the whole build
- Nobody could tell which page came from which source file

## The second one began with the issues

Before writing any code I read every issue again and sorted them by how often they came up. Three causes covered most of them. The biggest was that we loaded every file at once:

\`\`\`ts
// Before: everything in memory
const pages = await Promise.all(files.map(render));

// After: one at a time, and a bad file is only a warning
for (const file of files) {
  try {
    await write(await render(file));
  } catch (error) {
    warn(file, error);
  }
}
\`\`\`

It is slower on paper. In practice builds finished that never had before.

## What I would tell myself

1. **Write down who the rewrite is for.** If the answer is "me", keep it to a week.
2. **Keep the old version running beside the new one.** Comparing the output of both on real repositories found more bugs than our tests did.
3. **Ship the boring fix first.** The loop above was twelve lines, and it closed more issues than the plugin system ever did.

The plugin system is still there, by the way. Two people use it, and I am one of them.`,
  },
  {
    id: "demo-full-pricing",
    creator: "demo-full",
    status: "returned",
    ageMs: 2 * DAY,
    note: "Good topic. Could you add what happened after you changed the limit? Right now the article ends just before the interesting part.",
    title: "The free limit I got wrong",
    summary: "I set a limit without looking at how people used the tool. Here is what I would measure first.",
    body: "When we hosted the first version of Docsmith, I picked a limit of ten builds a day because it was a round number.\n\n## Nobody hit it\n\nThen one team did, every single day, before lunch.",
  },
  {
    id: "demo-wallet-alerts",
    creator: "demo-wallet",
    status: "in_review",
    ageMs: DAY,
    title: "An alert nobody reads is worse than no alert",
    summary: "How we went from two hundred alerts a day to four, and why people started to trust them again.",
    body: `Chainwatch used to send an alert for everything. Two hundred a day, to a channel everyone had muted. We only found out when a real problem sat there for six hours.

## Count what people act on

For two weeks we marked every alert that led to someone doing something. There were nine. Everything else was noise we had built ourselves, one reasonable request at a time.

## Three rules that stayed

- **An alert needs an owner.** If nobody would get up for it, it goes in the weekly summary.
- **An alert says what to do.** "Balance low" became "Top up the gas wallet, it runs out in about five hours".
- **An alert can be deleted by anyone.** If it was wrong twice, it goes, and whoever misses it can bring it back with a reason.

## What happened next

We are at about four a day. People answer within minutes, because an alert means something again. The hardest part was not the code. It was telling people that the alert they had asked for was not coming back.`,
  },
];
