/**
 * GitHub projects posted to Show HN, by month, and how many had an AI co-author line in their recent commits.
 * Counted on December 26, 2026, so the last month is incomplete. The method is in the post,
 * content/blog/show-hn-ai-co-author-data.md. The post's table and the CSV in public/blog hold the same numbers.
 */
export const SHOW_HN_MONTHS = [
  { month: "2025-01", projects: 269, withLine: 0 },
  { month: "2025-02", projects: 270, withLine: 1 },
  { month: "2025-03", projects: 261, withLine: 4 },
  { month: "2025-04", projects: 267, withLine: 6 },
  { month: "2025-05", projects: 261, withLine: 9 },
  { month: "2025-06", projects: 255, withLine: 18 },
  { month: "2025-07", projects: 260, withLine: 25 },
  { month: "2025-08", projects: 266, withLine: 22 },
  { month: "2025-09", projects: 260, withLine: 20 },
  { month: "2025-10", projects: 254, withLine: 24 },
  { month: "2025-11", projects: 265, withLine: 30 },
  { month: "2025-12", projects: 276, withLine: 36 },
  { month: "2026-01", projects: 266, withLine: 53 },
  { month: "2026-02", projects: 262, withLine: 62 },
  { month: "2026-03", projects: 275, withLine: 92 },
  { month: "2026-04", projects: 277, withLine: 77 },
  { month: "2026-05", projects: 270, withLine: 74 },
  { month: "2026-06", projects: 267, withLine: 88 },
  { month: "2026-07", projects: 282, withLine: 91 },
  { month: "2026-08", projects: 278, withLine: 87 },
  { month: "2026-09", projects: 283, withLine: 98 },
  { month: "2026-10", projects: 279, withLine: 126 },
  { month: "2026-11", projects: 283, withLine: 121 },
  { month: "2026-12", projects: 291, withLine: 95 },
] as const;

export const SHOW_HN_CSV = "/blog/show-hn-ai-co-author-data.csv";
