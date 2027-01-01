"use server";

import { headers } from "next/headers";
import type { ActionState } from "@/components/form-message";
import { hasNul } from "@/lib/format";
import { visitorT } from "@/lib/i18n/server";
import { reportError } from "@/lib/ops";
import { isEmail } from "@/lib/paypal";
import { REPORT_DETAILS_MAX, REPORT_EMAIL_MAX, isReportReason } from "@/lib/report-reasons";
import { createReport, takeReport } from "@/lib/reports";
import { getUserByUsername } from "@/lib/users";

/** Sends a report about a creator's page to the site's admins. Needs no account; the creator isn't told. */
export async function reportPageAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const t = await visitorT();
  const text = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value.trim() : "";
  };
  const reason = text("reason");
  // A browser counts a line break as one character and sends two.
  const details = text("details").replace(/\r\n/g, "\n");
  const email = text("email");
  if (!isReportReason(reason)) return { error: t("Choose what's wrong with this page.") };
  if (hasNul(details)) return { error: t("The details contain a character we can't save.") };
  if (details.length > REPORT_DETAILS_MAX) return { error: t("Keep the details under {max} characters.", { max: REPORT_DETAILS_MAX }) };
  if (reason === "other" && !details) return { error: t("Tell us what's wrong in a few words.") };
  if (email && (email.length > REPORT_EMAIL_MAX || !isEmail(email))) return { error: t("Check your email address, or leave it empty.") };
  try {
    const creator = await getUserByUsername(text("username"));
    if (!creator?.username) return { error: t("This page no longer exists.") };
    if (!(await takeReport(await headers()))) {
      return { error: t("Several reports were sent from your connection. Please try again in an hour.") };
    }
    await createReport({ id: creator.id, username: creator.username }, { reason, details, email: email || null });
  } catch (error) {
    await reportError("[report] not saved", error);
    return { error: t("We couldn't send your report. Please try again in a moment.") };
  }
  return { message: "sent" };
}
