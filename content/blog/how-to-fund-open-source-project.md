---
title: "How to Fund an Open Source Project: Grants and 6 Other Ways"
description: "Four open source grants with amounts and who can apply, plus sponsors, one-off support, paid help and free tools. Pick what fits your project, with text to copy."
answer: "Start with a support link in your README and one sentence on what the money pays for. Then apply for programs that give maintainers free tools. If other software depends on your project, look at grants: NLnet starts at €5,000, FLOSS/fund and GitHub's security fund at $10,000. If companies run it, offer paid support."
date: 2026-12-25
updated: 2026-12-31
category: open-source
keywords: how to fund an open source project, open source funding, open source grants, funding for open source projects, fund open source, get paid for open source, open source maintainer income, support open source developers
---

Most open source projects are paid for by the person who maintains them: their evenings, their hosting and, more and more often, their AI subscription. There is no single fix for that. There are seven common ways to bring money or tools in, and they differ mainly in how much work they need before the first dollar arrives. This guide covers all seven, names the grants you can apply for, and has two short texts you can copy: one for your README and one for a company.

We build [buymeatokens](/), which is one form of the second option below, so read that part knowing where we stand.

## The seven ways at a glance

| Way | Setup | Works best when |
| --- | --- | --- |
| Recurring sponsorship | An hour | People rely on your project every week |
| One-off support | Minutes | You have users, but no company behind them |
| Free tools for maintainers | An application | Your costs are mostly AI, hosting or CI |
| Grants | Days of writing | The project serves the public or key infrastructure |
| Paid support or consulting | Ongoing work | Companies run your project in production |
| A hosted or paid version | A product | Users would rather pay than run it themselves |
| Company backing | Relationships | A business depends on you staying active |

## Which way fits your project

Find the line that sounds most like your project and start there:

- **It's new, or only a few people use it.** Add a support link and apply for free tools. FLOSS/fund and the Sovereign Tech Fund both say they don't fund very new projects. NLnet is worth a look even now, because it pays for research and new development.
- **People use it, but you don't know who they are.** One-off support works without a relationship. Ask in the README and in release notes.
- **Other packages depend on it.** This is what grants are for. Collect the proof first: dependent repositories, downloads, and the names of projects that would break without yours.
- **Companies run it in production.** Offer paid support before you ask for donations. A company can usually pay an invoice more easily than it can give a gift.
- **People keep asking you to run it for them.** Consider a hosted version.

## 1. Recurring sponsorship

People or companies pay a fixed amount every month. It is the most predictable kind of support, and the hardest to get, because you're asking for a commitment. It suits projects that are part of someone's daily work.

Keep the tiers few and don't promise rewards that turn into a second job. "You keep this project maintained" is an honest offer.

## 2. One-off support

A supporter pays once, when they feel like it: after you fix their bug, or when a release saves them an afternoon. The amounts are smaller, but the decision is easy, and it suits projects whose users drop by now and then.

It works better with a concrete reason. "Support my work" is vague; "this month's AI bill is $40 and you've covered $15 of it" is something a person can finish. That is the idea behind a goal on a support page: a visible, modest number tied to a real cost. We wrote more about the wording in [How to get your users to cover your AI bill](/blog/fund-your-ai-tokens).

## 3. Free tools for maintainers

Lowering your costs is worth as much as raising money, and it often takes one form. Several AI companies run programs for open source maintainers. We keep guides to [Claude for Open Source](/blog/claude-for-open-source) and [Codex for Open Source](/blog/codex-for-open-source), with who qualifies and how to apply. Many hosting, CI and monitoring services have a free open source plan too; look for "open source" on their pricing page.

These programs usually have conditions, such as a minimum of activity or users, and many run for a limited time. Treat them as a discount, not as an income.

## 4. Grants

Foundations and public funds pay for work with a clear public benefit: security, accessibility, protocols, or a library that many others depend on. A grant can fund months of work at once.

These four fund open source work directly. We took the details from each program's own page, GitHub's in November and the others in December 2026. Amounts and rules change, so read the page before you write anything.

| Grant | Amount | Who it suits |
| --- | --- | --- |
| [NLnet](https://nlnet.nl/funding/) | €5,000 to €50,000, more if the work proves itself | Individuals and organizations working on an open internet |
| [FLOSS/fund](https://floss.fund/faq/) | $10,000 to $100,000 a year | Existing projects that are already widely used |
| [GitHub Secure Open Source Fund](https://github.com/open-source/github-secure-open-source-fund) | $10,000 per project, plus Azure credits | Maintainers who can give about 20 hours to security work |
| [Sovereign Tech Fund](https://sovereign.tech/programs/fund) | Work worth more than €50,000 | Established components that other software depends on |

What the table doesn't show:

- **NLnet** has a deadline on the 3rd of every odd month, so there is always a next one. Its calls have themes, and several leave out most projects about generative AI.
- **FLOSS/fund** asks you to publish a `funding.json` file that describes your project and what you need, then submit its address. Decisions come at the end of each quarter.
- **GitHub's fund** accepts applications all year. The money arrives in parts: $6,000 during the three-week program, then $2,000 after six months and $2,000 after twelve.
- **Sovereign Tech Fund** says it takes six months on average from first contact to starting the work. It doesn't pay for prototypes.

Not every fund you'll see on older lists still takes applications. The Open Technology Fund's sustainability fund for free and open source software, for example, was [closed to applications](https://www.opentech.fund/funds/free-and-open-source-software-sustainability-fund/) when we checked.

The price is paperwork. You describe the work, the budget and the result before you start, and you may wait months for an answer. Apply with one well-defined piece of work, not with "maintenance in general", unless the program is made for that. A reviewer wants to find four things quickly:

1. **Who depends on the project**, with links they can check.
2. **What you will do**, split into parts that are clearly finished or not.
3. **What each part costs**, as hours times a rate.
4. **What happens afterwards**, so the result doesn't fade when the money ends.

## 5. Paid support and consulting

If companies run your project in production, some of them will pay for help: a faster answer, a feature built sooner, an upgrade done with them. One such customer can bring in more than hundreds of small donations.

It is a job, though. Set a price, say what's included, and keep the public issue tracker fair: paying customers can get your time sooner, but nobody should have to pay for a bug fix everyone needs.

## 6. A hosted or paid version

Some users would happily pay you to run it for them. A hosted version, or paid features on top of a free core, can grow into real income. It also means billing, support, uptime and legal pages, so it only makes sense when people already ask for it.

Decide early which parts stay free, write it down and keep to it. Moving a free feature behind a payment is the quickest way to lose the trust you built.

## 7. Company backing

Sometimes one company depends on your project enough to pay for its upkeep, by hiring you part-time, sponsoring a release or giving an employee time to contribute. This tends to come from a relationship, not a form. Look at who files detailed issues from a work address, and talk to them.

An engineer who likes your project usually can't approve a payment, so give them something to forward:

> Hi [name],
>
> I maintain [project]. I saw that [company] uses it for [what they use it for].
>
> I'm looking for companies to fund its upkeep this year. [Amount] a month pays for [for example: security fixes within a week and support for the two latest versions].
>
> I can send an invoice. Who would be the right person to ask?

Ask for one amount and say what it pays for. "Any help is welcome" leaves them to work out both.

## Where to start this week

1. **Write down what the project costs you.** AI tools, hosting, domains, services. If you don't know the AI part, [this guide helps you estimate it](/blog/ai-costs-open-source-maintainers).
2. **Put one support link near the top of your README**, with a sentence on what it pays for. [Here is how to add the badge and the Sponsor button](/blog/add-support-button-github-readme), and there is a text to copy below.
3. **Apply for the free tools** you already use or pay for.
4. **Mention support in your release notes**, once, after a release people were waiting for.
5. **If other projects depend on yours, pick one grant** and note its next deadline.

For the README, a few honest lines are enough. Replace the parts in brackets:

```markdown
## Support this project

I maintain [project] in my spare time. Running it costs about [amount] a month,
mostly for [AI tools, hosting, CI]. If it saves you time, you can
[help cover that](https://example.com/your-support-page).
Bug reports and pull requests help just as much.
```

Then leave it for a month or two. Most projects get little or nothing at first, and a small project may never cover its costs from donations alone. A link nobody can see, though, never brings in anything.

## What to avoid

- **Making fixes depend on payment.** It turns contributors into customers and users into critics.
- **Five different donation buttons.** Pick one or two; more only makes people choose, and then leave.
- **Hiding where the money goes.** Say what it paid for, even when the amount is small.
- **Promising time you don't have.** Support is a thank-you for the work you already do.

## Frequently asked questions

### How do open source developers get paid?

Mostly through a mix: a job that allows open source work, recurring sponsors, one-off support from users, grants, and paid help or hosting for companies. Many maintainers earn nothing from their project directly.

### Can a small project get funding?

Yes, but expect small amounts. One-off support and free tool programs suit small projects best, because they don't need a large audience or a long application.

### Are there grants for open source projects?

Yes. NLnet, FLOSS/fund, the GitHub Secure Open Source Fund and the Sovereign Tech Fund all pay for open source work. NLnet's grants start at €5,000 and individuals can apply. The other three look for projects that people already rely on.

### How do I get companies to sponsor my open source project?

Start with companies that already use it. Find people who file issues or send pull requests from work, ask who decides about paying for software, and offer one amount for one clear result, with an invoice.

### Do I need a company to accept support for my project?

Often not, but the rules and taxes depend on your country and on the payment provider. Check what your provider accepts, and ask a tax adviser where you live if the amounts start to matter.

## The short version

- Start with a README link and a stated cost; both take minutes.
- Cut costs with programs for maintainers before you chase income.
- Apply for a grant when other software depends on yours, with one well-defined piece of work.
- Paid help and a hosted version can bring in more, and they ask for more.
- Be clear about what stays free and where the money goes.

If AI tools are your biggest cost, you can [create a buymeatokens page](/apply) and show your users exactly that.
