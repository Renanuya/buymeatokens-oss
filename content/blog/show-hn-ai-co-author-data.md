---
title: "How Many Show HN Projects Have an AI Co-Author? 24 Months of Data"
description: "We checked the commits of 6,477 GitHub projects posted to Show HN in 2025 and 2026 for AI co-author lines. Monthly numbers, method, limits and a CSV."
answer: "In our sample, no project posted to Show HN in January 2025 had an AI co-author line in its recent commits. In October 2026, 45% did. The share was lower after that: 43% in November and 33% in December, counted up to December 26. It shows labelled AI use only."
date: 2026-12-26
category: open-source
keywords: ai co-author commits, show hn data, ai generated code statistics, co-authored-by claude, open source ai usage
---

Some AI coding tools sign their work. When they help with a commit, they add a line to its message, such as `Co-Authored-By: Claude`. Those lines are public, so they can be counted.

We counted them in 6,477 GitHub projects that were posted to Show HN, the part of Hacker News where people present what they made, between January 2025 and December 26, 2026.

## What we found

In January 2025, none of the 269 projects we checked had such a line. In December 2025, 13.0% did. From March to September 2026 the share moved between 27% and 35%, without a steady climb. October 2026 was the highest month, at 45.2%.

Then it was lower: 42.8% in November and 32.6% in December so far. October and November are close enough that chance could explain the gap. December is clearly below October, but back in the range of the spring and summer. We don't know why. December is also incomplete, and October is the highest of 24 months, so a lower number after it is not surprising by itself.

## The monthly numbers

"Projects" is how many we could check for that month. The 95% interval shows how far the share could be off because we looked at a sample. It doesn't cover the other limits below.

| Month | Projects | With an AI line | 95% interval |
| --- | --- | --- | --- |
| Jan 2025 | 269 | 0.0% | 0.0% to 1.4% |
| Feb 2025 | 270 | 0.4% | 0.1% to 2.1% |
| Mar 2025 | 261 | 1.5% | 0.6% to 3.9% |
| Apr 2025 | 267 | 2.2% | 1.0% to 4.8% |
| May 2025 | 261 | 3.4% | 1.8% to 6.4% |
| Jun 2025 | 255 | 7.1% | 4.5% to 10.9% |
| Jul 2025 | 260 | 9.6% | 6.6% to 13.8% |
| Aug 2025 | 266 | 8.3% | 5.5% to 12.2% |
| Sep 2025 | 260 | 7.7% | 5.0% to 11.6% |
| Oct 2025 | 254 | 9.4% | 6.4% to 13.7% |
| Nov 2025 | 265 | 11.3% | 8.0% to 15.7% |
| Dec 2025 | 276 | 13.0% | 9.6% to 17.5% |
| Jan 2026 | 266 | 19.9% | 15.6% to 25.1% |
| Feb 2026 | 262 | 23.7% | 18.9% to 29.2% |
| Mar 2026 | 275 | 33.5% | 28.1% to 39.2% |
| Apr 2026 | 277 | 27.8% | 22.9% to 33.3% |
| May 2026 | 270 | 27.4% | 22.4% to 33.0% |
| Jun 2026 | 267 | 33.0% | 27.6% to 38.8% |
| Jul 2026 | 282 | 32.3% | 27.1% to 37.9% |
| Aug 2026 | 278 | 31.3% | 26.1% to 37.0% |
| Sep 2026 | 283 | 34.6% | 29.3% to 40.3% |
| Oct 2026 | 279 | 45.2% | 39.4% to 51.0% |
| Nov 2026 | 283 | 42.8% | 37.1% to 48.6% |
| Dec 2026 (to the 26th) | 291 | 32.6% | 27.5% to 38.2% |

## How we drew the sample

1. We searched Hacker News through its public search service for Show HN posts that match "github", and kept those that link to a GitHub repository.
2. Each repository counts once, in the first month it appeared in our two-year period.
3. We drew 300 repositories at random from each month, 7,200 in total. Every month had more than 400 to draw from.
4. We removed 723: forks, repositories that are no longer public, and those with no commits in the period we looked at. That leaves 6,477.

For each project we read up to 40 of the newest commits on the default branch, from 60 days before the post until one day after it. We did this on December 26, 2026.

## What counts as an AI co-author line

A project counts if at least one of those commits has one of these:

- a `Co-authored-by` or `Assisted-by` line that names an AI tool, such as Claude, Codex, Copilot, Cursor or Gemini
- the text "Generated with Claude", or Anthropic's no-reply address

This is a text match, so it can be wrong. When we looked at the matches again, a few were people whose name or address resembles a tool's.

The extra day after the post matters a little too. We ran the count again with only the commits made before the post, and without the wrong matches we had found. That gives 43.3% for October, 40.8% for November and 32.9% for December. The table keeps the original count.

## What this doesn't show

- **Unlabelled use is invisible.** Some tools add no line, and people can turn it off or remove it. The real share of projects made with AI help may be higher.
- **It mostly follows one tool.** About nine in ten matched projects name Claude. A change in one tool's default setting, or in who uses it, could move the whole line.
- **It says nothing about how much AI wrote.** One labelled commit is enough to count, whether the tool fixed a typo or wrote the whole project.
- **Show HN isn't all of open source.** It is one site with its own audience. Some projects were years old when they were posted, and for about 15% GitHub shows no license.
- **We read today's history.** Commits may have been rewritten since the post, and deleted projects are missing.
- **It gives no causes.** We counted lines. We didn't test why the share rose or fell, or whether the projects are better or worse.

## Sponsor buttons: no real difference

We also checked whether each project shows GitHub's Sponsor button. Among the projects from 2026 with an AI line, 91.7% (976 of 1,064) have none. Among the rest, it is 91.3% (2,053 of 2,249).

That is a gap of 0.4 percentage points, and its 95% interval runs from 1.6 points lower to 2.5 points higher. In this sample, there is no real difference. We read the buttons on December 26, so some may have been added or removed since the post.

## Frequently asked questions

### Does this mean 45% of open source is written by AI?

No. It means that 45% of the projects we sampled from October 2026 had at least one recent commit with an AI line. It doesn't measure how much of the code came from a tool.

### Why did the share fall after October 2026?

We don't know. The data shows that it was lower, not why. December also covers only the first 26 days.

### Can I use these numbers?

Yes. Please link to this page and mention that they count labelled commits in a sample of Show HN projects. The CSV under the chart has the monthly totals, without project names or people.

## Why we looked

We make [buymeatokens](/), where people can help pay for the AI tokens behind a project they use, so we have an interest in this topic. We wanted to know how common AI tools are in new launches, and whether those projects ask for support more often. For the practical side, see [what AI costs open source maintainers](/blog/ai-costs-open-source-maintainers) and [seven ways to fund an open source project](/blog/how-to-fund-open-source-project).
