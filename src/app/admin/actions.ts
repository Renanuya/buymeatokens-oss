"use server";

import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/access";
import { getCurrentUser } from "@/lib/session";
import { REASON_MAX, hidePages, removeSupporterText, setLookOff, setPageHidden } from "@/lib/admin-panel";
import { REGISTRATIONS_PAGE_SIZE } from "@/lib/creator-activity";
import { sendCreatorEmailTest, type CreatorEmailKind } from "@/lib/creator-emails";
import type { ActionState } from "@/components/form-message";
import { creatorChanged } from "./creator-changed";

async function requireAdmin() {
  const admin = await getCurrentUser();
  if (!admin || !isAdmin(admin)) notFound();
  return admin;
}

/** Takes a creator's page offline or puts it back. Hiding needs a reason, for the record. */
export async function setPageHiddenAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const hide = form.get("hide") === "1";
  const reason = String(form.get("reason") ?? "").trim();
  if (hide && !reason) return { error: "Write a short reason, so the other admins know why." };
  if (reason.length > REASON_MAX) return { error: `Keep the reason under ${REASON_MAX} characters.` };
  const changed = await setPageHidden(admin.id, String(form.get("userId") ?? ""), hide, reason);
  creatorChanged();
  if (!changed) return { error: hide ? "This page is already hidden, or doesn't exist." : "This page is already online, or doesn't exist." };
  return { message: hide ? "The page is hidden." : "The page is online again." };
}

/** Switches a creator's own look off, with a reason, or back on. The page stays online either way. */
export async function setLookOffAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const off = form.get("off") === "1";
  const reason = String(form.get("reason") ?? "").trim();
  if (off && !reason) return { error: "Write a short reason, so the other admins know why." };
  if (reason.length > REASON_MAX) return { error: `Keep the reason under ${REASON_MAX} characters.` };
  const changed = await setLookOff(admin.id, String(form.get("userId") ?? ""), off, reason);
  creatorChanged();
  if (!changed) return { error: off ? "This page already has the normal look." : "This page's own look is already on." };
  return { message: off ? "The page has the normal look." : "The page has its own look again." };
}

/** Hides the pages picked in the list, for one reason. */
export async function hidePagesAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const ids = form.getAll("userId").map(String);
  const reason = String(form.get("reason") ?? "").trim();
  if (!ids.length || ids.length > REGISTRATIONS_PAGE_SIZE) return { error: `Pick 1 to ${REGISTRATIONS_PAGE_SIZE} creators.` };
  if (!reason) return { error: "Write a short reason, so the other admins know why." };
  if (reason.length > REASON_MAX) return { error: `Keep the reason under ${REASON_MAX} characters.` };
  const hidden = await hidePages(admin.id, ids, reason);
  creatorChanged();
  return hidden ? { message: `${hidden} ${hidden === 1 ? "page is" : "pages are"} hidden.` } : { error: "These pages are already hidden, or don't exist." };
}

/** Removes the name and message a supporter typed, when they asked for it. */
export async function removeSupporterTextAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const done = await removeSupporterText(admin.id, String(form.get("paymentId") ?? ""));
  creatorChanged();
  return done ? { message: "Removed." } : { error: "There is no name or message on this payment any more." };
}

export async function sendCreatorEmailTestAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const userId = String(formData.get("userId") ?? "");
  const kind = String(formData.get("kind") ?? "welcome");
  if (!["welcome", "payment", "badge"].includes(kind)) return { error: "Choose a valid email preview." };
  const result = await sendCreatorEmailTest(userId, kind as CreatorEmailKind);
  revalidatePath("/admin/emails");
  if (result === "sent") return { message: "Sent. Check your test inbox." };
  if (result === "not_configured") return { error: "Complete email setup before sending. The email has not been sent." };
  if (result === "failed") return { error: "The email provider rejected the send. Check the sender domain and API credentials before retrying." };
  if (result === "unknown") return { error: "The delivery outcome is uncertain. Check the provider before any further send; automatic retries are blocked." };
  return { message: "This design was already sent to the test inbox once." };
}
