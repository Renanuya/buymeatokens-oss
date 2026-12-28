// Shared by the report dialog in the browser and the server, so no database imports here.

/** Why a page can be reported, as the visitor reads it. The keys are stored: add to them, never rename one. */
export const REPORT_REASONS = {
  impersonation: "Pretending to be someone else",
  scam: "Scam or fraud",
  link: "Harmful or misleading link",
  content: "Hateful, sexual or illegal content",
  spam: "Spam",
  other: "Something else",
} as const;
export type ReportReason = keyof typeof REPORT_REASONS;

/** The same reasons as short labels, for the admins' list and its filter. */
export const REPORT_LABELS: Record<ReportReason, string> = {
  impersonation: "Impersonation",
  scam: "Scam",
  link: "Harmful link",
  content: "Harmful content",
  spam: "Spam",
  other: "Other",
};

export const REPORT_DETAILS_MAX = 1000;
export const REPORT_EMAIL_MAX = 254;

export function isReportReason(value: string): value is ReportReason {
  return Object.hasOwn(REPORT_REASONS, value);
}
