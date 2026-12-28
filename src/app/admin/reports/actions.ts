"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import type { ActionState } from "@/components/form-message";
import { isAdmin } from "@/lib/access";
import { hasNul } from "@/lib/format";
import { REPORT_NOTE_MAX, closeReport } from "@/lib/reports";
import { getCurrentUser } from "@/lib/session";

/** Closes a report with the admin's decision. The page itself isn't changed. */
export async function closeReportAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await getCurrentUser();
  if (!admin || !isAdmin(admin)) notFound();
  const decision = String(formData.get("decision") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  if (decision !== "resolved" && decision !== "dismissed") return { error: "Choose a decision." };
  if (hasNul(note) || note.length > REPORT_NOTE_MAX) return { error: `Keep the note under ${REPORT_NOTE_MAX} characters.` };
  const closed = await closeReport(String(formData.get("id") ?? ""), decision, note, admin.id);
  revalidatePath("/admin/reports");
  return closed ? {} : { error: "This report was already closed. Reload the page." };
}
