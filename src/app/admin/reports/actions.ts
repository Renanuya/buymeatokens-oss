"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import type { ActionState } from "@/components/form-message";
import { isAdmin } from "@/lib/access";
import { REASON_MAX, setPageHidden } from "@/lib/admin-panel";
import { hasNul } from "@/lib/format";
import { REPORT_REASONS, isReportReason } from "@/lib/report-reasons";
import { REPORT_NOTE_MAX, closeReport, openReport } from "@/lib/reports";
import { getCurrentUser } from "@/lib/session";
import { creatorChanged } from "../creator-changed";

/** Closes a report with the admin's decision. "hide" takes the reported page offline first and records why. */
export async function closeReportAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await getCurrentUser();
  if (!admin || !isAdmin(admin)) notFound();
  const decision = String(formData.get("decision") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  if (decision !== "resolved" && decision !== "dismissed" && decision !== "hide") return { error: "Choose a decision." };
  if (hasNul(note) || note.length > REPORT_NOTE_MAX) return { error: `Keep the note under ${REPORT_NOTE_MAX} characters.` };
  const id = String(formData.get("id") ?? "");
  if (decision === "hide") {
    // The page first: if closing fails, the report is still open and the click can be repeated.
    const report = await openReport(id);
    if (!report) return { error: "This report was already closed. Reload the page." };
    const reason = `Reported: ${isReportReason(report.reason) ? REPORT_REASONS[report.reason] : report.reason}${note ? `. ${note}` : ""}`;
    await setPageHidden(admin.id, report.userId, true, reason.slice(0, REASON_MAX));
    creatorChanged();
  }
  const closed = await closeReport(id, decision === "hide" ? "resolved" : decision, note, admin.id);
  // Every admin page has the number of open reports in its tabs.
  revalidatePath("/admin", "layout");
  return closed ? {} : { error: "This report was already closed. Reload the page." };
}
