"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/components/form-message";
import * as usage from "@/lib/ai-usage";
import { assertConsent } from "@/lib/consent";
import { deleteFundingGoal, parseFundingForm, setFundingGoal } from "@/lib/funding";
import * as milestones from "@/lib/milestones";
import { requireCreator } from "@/lib/session";
import { parseCents, parseMonth, text } from "@/lib/transparency-input";

// The creator id always comes from the session. Ids sent by the form only pick a row, and every write also
// filters on the owner.
async function creator() {
  const user = await requireCreator();
  assertConsent(user);
  return user;
}

function refresh(username: string) {
  revalidatePath("/dashboard", "layout");
  revalidatePath(`/${username}`);
}

/** The chosen file's bytes, null when none was chosen. The size is checked before the file is read into memory. */
async function upload(form: FormData, name: string, maxBytes: number): Promise<Uint8Array | null | "too-big"> {
  const file = form.get(name);
  if (!(file instanceof File) || file.size === 0) return null;
  return file.size > maxBytes ? "too-big" : new Uint8Array(await file.arrayBuffer());
}

export async function saveUsageAction(form: FormData): Promise<ActionState> {
  const user = await creator();
  const parsed = usage.parseUsageForm(form);
  if ("error" in parsed) return { error: parsed.error };

  // The file is checked before anything is written, so a rejected upload doesn't leave a half-saved record.
  const file = await upload(form, "document", usage.DOCUMENT_MAX_BYTES);
  if (file === "too-big") return { error: "Keep the document under 800 KB." };
  if (file && !usage.documentType(file)) return { error: "Attach a PDF, PNG or JPEG." };

  let id: string | null = text(form, "id");
  if (id) {
    if (!(await usage.updateRecord(user.id, id, parsed.value))) return { error: "That record no longer exists." };
  } else {
    id = await usage.addRecord(user.id, parsed.value);
    if (!id) return { error: `You can keep up to ${usage.MAX_RECORDS} records.` };
  }
  if (file) await usage.saveDocument(user.id, id, file);
  refresh(user.username);
  return { message: "Record saved." };
}

export async function deleteUsageAction(form: FormData) {
  const user = await creator();
  await usage.deleteRecord(user.id, text(form, "id"));
  refresh(user.username);
}

export async function saveBudgetAction(form: FormData): Promise<ActionState> {
  const user = await creator();
  const month = parseMonth(text(form, "month"));
  if (month === null) return { error: "Choose a month." };
  const budget = text(form, "budget");
  const goal = text(form, "goal");
  const budgetCents = budget ? parseCents(budget) : null;
  const goalCents = goal ? parseCents(goal) : null;
  if ((budget && budgetCents === null) || (goal && goalCents === null)) return { error: "Enter amounts such as 50 or 49.99." };
  await usage.setBudget(user.id, month, budgetCents, goalCents);
  refresh(user.username);
  return { message: "Saved." };
}

export async function setUsagePublicAction(form: FormData): Promise<ActionState> {
  const user = await creator();
  const isPublic = form.get("isPublic") === "on";
  await usage.setUsagePublic(user.id, isPublic);
  refresh(user.username);
  return { message: isPublic ? "AI usage now shows on your page." : "AI usage is private." };
}

export async function saveMilestoneAction(form: FormData): Promise<ActionState> {
  const user = await creator();
  const parsed = milestones.parseMilestoneForm(form);
  if ("error" in parsed) return { error: parsed.error };

  const cover = await upload(form, "cover", milestones.COVER_MAX_BYTES);
  if (cover === "too-big") return { error: "Keep the cover image under 500 KB." };

  let id: string | null = text(form, "id");
  if (id) {
    if (!(await milestones.updateMilestone(user.id, id, parsed.value))) return { error: "That milestone no longer exists." };
  } else {
    id = await milestones.addMilestone(user.id, parsed.value);
    if (!id) return { error: `You can keep up to ${milestones.MAX_MILESTONES} milestones.` };
  }
  // The milestone is already saved at this point, so report only the image as failed.
  if (cover && !(await milestones.saveCover(user.id, id, cover))) {
    refresh(user.username);
    return { error: "Saved without the cover. Use a PNG, JPEG or WebP image." };
  }
  if (!cover && form.get("removeCover") === "on") await milestones.removeCover(user.id, id);
  refresh(user.username);
  return { message: "Milestone saved." };
}

export async function deleteMilestoneAction(form: FormData) {
  const user = await creator();
  await milestones.deleteMilestone(user.id, text(form, "id"));
  refresh(user.username);
}

export async function moveMilestoneAction(form: FormData) {
  const user = await creator();
  await milestones.moveMilestone(user.id, text(form, "id"), text(form, "direction") === "up" ? "up" : "down");
  refresh(user.username);
}

export async function addUpdateAction(form: FormData): Promise<ActionState> {
  const user = await creator();
  if (!(await milestones.addUpdate(user.id, text(form, "id"), text(form, "body")))) {
    return { error: "Write an update of up to 1,000 characters." };
  }
  refresh(user.username);
  return { message: "Update posted." };
}

export async function deleteUpdateAction(form: FormData) {
  const user = await creator();
  await milestones.deleteUpdate(user.id, text(form, "id"));
  refresh(user.username);
}

export async function saveFundingGoalAction(form: FormData): Promise<ActionState> {
  const user = await creator();
  const parsed = parseFundingForm(form);
  if ("error" in parsed) return { error: parsed.error };
  await setFundingGoal(user.id, parsed.value);
  refresh(user.username);
  return { message: "Funding goal saved." };
}

export async function deleteFundingGoalAction() {
  const user = await creator();
  await deleteFundingGoal(user.id);
  refresh(user.username);
}
