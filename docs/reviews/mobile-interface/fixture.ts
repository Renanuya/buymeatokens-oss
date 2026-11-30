import type { CreatorPageModel } from "../../../src/components/creator-page";

// Synthetic, credential-free review data. The preview must always disable payments.
const now = 1_796_016_000_000;
export const mobileReviewPage: CreatorPageModel = {
  username: "mobile-review", name: "Ada Morgan", avatarUrl: null,
  bio: "I'm building **OpenWorkbench**, open-source tools that make everyday development a little easier.\n\nYour support helps me spend more time fixing bugs, writing documentation and shipping the next release.",
  tokenUse: "AI-assisted code review and testing\nDocumentation and practical examples\nExploring the next open-source feature",
  thankYou: "Thank you for helping me keep these tools open and available to everyone. Every bit of support makes a difference.",
  projectUrl: "https://github.com/example/open-workbench", projectName: "OpenWorkbench",
  socials: { github: "https://github.com/example", website: "https://example.com/open-workbench" },
  unitPriceCents: 300, goal: { units: 50, reached: 24, period: "monthly" },
  lifetimeFreeAt: now, contributor: true, stats: { units: 24, supporters: 8 },
  repo: { fullName: "example/open-workbench", url: "https://github.com/example/open-workbench", description: "Small, thoughtful tools for people who build things.", stars: 248, forks: 32, openIssues: 14, openPulls: 3, language: "TypeScript", pushedAt: now },
  supporters: [
    { id: "review-1", name: "Sam", units: 3, message: "This saved me hours this week.\nKeep building!", at: now, reply: "Thanks, Sam! I'm glad it helped. The next release is on its way.", repliedAt: now, likedAt: now },
    { id: "review-2", name: "Alexandra Chen", units: 5, message: "A little fuel for the next feature. Really appreciate the care you put into the documentation.", at: now, reply: null, repliedAt: null, likedAt: now },
    { id: "review-3", name: "", units: 1, message: "", at: now, reply: null, repliedAt: null, likedAt: null },
  ],
  payments: { cardEnabled: true, paypalEnabled: true, usdcAddress: "0x1111111111111111111111111111111111111111", disabledReason: null },
};
