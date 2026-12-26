"use server";

import { redirect } from "next/navigation";
import { parseRepo, receiptPath } from "@/lib/commit-receipt";
import { INVALID_REPO } from "@/lib/commit-receipt-cache";

/** `error` is about the name in the field, `notice` about anything else. */
export type RepoFormState = { error?: string; notice?: string; repo?: string };

/** Only reads the name and goes to the receipt's own page, which does the counting. Works before the page's script has loaded. */
export async function printReceipt(_previous: RepoFormState, form: FormData): Promise<RepoFormState> {
  const typed = String(form.get("repo") ?? "").slice(0, 300);
  const repo = parseRepo(typed);
  if (!repo) return { error: INVALID_REPO, repo: typed };
  redirect(receiptPath(repo));
}
