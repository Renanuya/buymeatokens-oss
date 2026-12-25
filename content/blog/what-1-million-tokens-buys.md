---
title: "Is 1 Million Tokens a Lot? Words, Cost and a Calculator"
description: "See what 1 million tokens costs on current Claude models, how many words it is, and why it is a lot for a chat but only one task for a coding agent."
answer: "It is a lot for a chat and not much for a coding agent. One million tokens is about 750,000 English words, enough for a dozen or more long conversations, but roughly one focused agent task. On current Claude models it costs from $0.10 to $40, depending on the model and whether the tokens are read or written."
date: 2026-11-24
updated: 2026-12-25
category: token-basics
keywords: is 1 million tokens a lot, cost of 1 million tokens, 1 million tokens, how much is 1 million tokens, million tokens cost, tokens to words, how many tokens per word
---

"Per million tokens" is how every AI provider prices its models, and it's how [buymeatokens](/) measures support: 1M AI tokens for every dollar a supporter sends. But is a million tokens a lot? That depends on how you use it, so here is the size, the price and what it gets you in a chat, in a coding agent and in an app.

## The raw conversion

For English text, a token is roughly ¾ of a word, so:

| Amount | Roughly equals |
| --- | --- |
| 1,000 tokens | 750 words, 1.5 pages |
| 100,000 tokens | 75,000 words, a short novel |
| 1,000,000 tokens | 750,000 words, about 10 novels |

That is the usual rule of thumb, and it varies by model. Anthropic says Claude 4.7 and later models use a newer tokenizer that makes about 30% more tokens from the same text, which puts a million tokens nearer 575,000 words there. To know exactly, [count the tokens](/blog/how-to-count-tokens) for the model you use.

For code, divide by about 3.5 characters per token instead of 4. A million tokens is around 3.5 MB of source code, a medium-sized codebase. (Why the ratio differs: [Why non-English text and code can use more tokens](/blog/non-english-text-more-tokens).)

## What it costs on the API

These are the prices on [Anthropic's pricing page](https://platform.claude.com/docs/en/about-claude/pricing), checked on December 25, 2026:

| Model | 1M input tokens | 1M cached input tokens | 1M output tokens |
| --- | --- | --- | --- |
| Claude Fable 5.2 | $8 | $0.20 | $40 |
| Claude Opus 5.6 | $4 | $0.20 | $20 |
| Claude Sonnet 5.6 | $2 | $0.10 | $10 |
| Claude Haiku 5.5 | $0.10 | $0.01 | $0.50 |

Haiku's prices are for prompts of up to 100,000 tokens; longer prompts cost five times as much. Cached input is text the model has already read in an earlier request.

So a million new tokens can cost anywhere from ten cents to forty dollars, depending on the model and whether the tokens are read or written. [Prompt caching](/blog/prompt-caching-explained) and [batch processing](/blog/batch-api-half-price) can cut those numbers further.

## A million tokens in a coding agent

Coding agents are the hungriest way to use tokens, because every turn re-sends the whole session: system prompt, tool definitions, files read so far and the conversation.

Picture a typical agent session fixing a bug:

- The session starts with ~20,000 tokens of system prompt, tools and memory files.
- The agent reads five files and runs the tests a few times, growing the context to ~60,000.
- Over 25 turns, the average context is ~45,000 tokens.

That's about **1.1 million input tokens** for one modest bug fix, most of it cached re-reads of the same prefix. Output is much smaller, maybe 30,000 to 60,000 tokens of code, explanations and thinking.

With caching doing its job, a session like that might cost somewhere between a few tens of cents and a couple of dollars, depending on model and cache hit rate. Without caching, or on a top-tier model with lots of reasoning, it can be several times more.

The takeaway: in agents, a million tokens is roughly **one focused task**, not a day's work. That's why habits like clearing between tasks matter so much; see [How to reduce Claude Code token usage](/blog/reduce-claude-code-token-usage).

## A million tokens in a chat app

Chat is lighter. A back-and-forth of 20 messages with a few pasted snippets might reach 30,000 to 80,000 tokens in total, because the history is re-sent each turn. A million tokens covers a dozen or more meaty conversations, or hundreds of quick questions in fresh chats.

## A million tokens in an API app

For apps, the math depends on the request shape:

| Use case | Tokens per request | Requests per 1M tokens |
| --- | --- | --- |
| Classify a support ticket | ~800 | ~1,250 |
| Summarize a 10-page document | ~8,000 | ~125 |
| RAG answer with 5 retrieved chunks | ~4,000 | ~250 |
| Generate a 1,000-word article | ~2,000 (mostly output) | ~500 |

Cheap models make this even more dramatic: at $0.10 per million input tokens, classifying 1,250 tickets costs about a dime. Picking the right model for each job is one of the biggest levers; see [Choosing a model size](/blog/choose-right-model-size).

## Why "tokens" is a fair unit for support

Developers who build with AI often spend real money on it every month: API keys, agent subscriptions, overages. A token bundle makes that recurring cost concrete. It tells a maintainer's users what their support helps pay for.

On buymeatokens, every page uses the same rate, 1M AI tokens = $1, and supporters choose 5M, 10M or 25M or any amount. The money goes straight to the creator's own Stripe or PayPal account, with no platform cut, and the creator spends it on whatever tools they use. We don't sell provider credits; tokens are the unit of thanks.

From the math above, a $5 bundle on a mid-tier model can cover a meaningful amount of real work, and on a small model a great deal more. That's a nice thing to be able to tell your users.

## Is 3 million or 10 million tokens a lot?

The same rules scale up. At Claude Opus 5.6 prices, before any caching or batch discount:

| Tokens | English words | All input | All output |
| --- | --- | --- | --- |
| 3 million | 2.25 million | $12 | $60 |
| 10 million | 7.5 million | $40 | $200 |
| 100 million | 75 million | $400 | $2,000 |

Real use is a mix, and in a coding agent most of it is cached input, which costs a twentieth of the normal input price on this model. That is why 100 million tokens in a month of agent work usually costs far less than the table suggests.

## Frequently asked questions

### Is 1 million tokens a lot?

For reading and chatting, yes: it is about 750,000 English words. For a coding agent, no: every turn sends the whole session again, so one bug fix can use a million tokens, most of them cached.

### How many words is 1 million tokens?

About 750,000 English words, roughly ten novels. Code and non-English text fit fewer words into the same number of tokens.

### How much does 1 million tokens cost?

In December 2026, Anthropic's prices range from $0.10 per million input tokens on Claude Haiku 5.5 to $40 per million output tokens on Claude Fable 5.2. Caching and batch discounts lower the effective price.

### What do supporters buy on buymeatokens?

A thank-you measured in tokens. Supporters choose 5M, 10M or 25M tokens, or any amount, at $1 per million, and the money goes directly to the creator to spend on their own AI tools. buymeatokens does not issue provider credits.

## The short version

- 1M tokens ≈ 750,000 English words, or ~3.5 MB of code.
- On current Claude models it costs from $0.10 to $40 depending on model and direction.
- In a coding agent, 1M tokens is roughly one focused task; in chat, a dozen or more long conversations.
- Your habits matter more than the number: fresh sessions, caching and the right model stretch every million much further.

If you maintain something people use, [create a buymeatokens page](/apply) and let them cover a few million of your tokens.
