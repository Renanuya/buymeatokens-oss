"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { reportError } from "@/lib/ops";
import { SESSION_COOKIE, endSession } from "@/lib/session";
import { SIGNED_IN_HINT } from "@/lib/signed-in-hint";

export async function logout() {
  const jar = await cookies();
  try {
    await endSession(jar.get(SESSION_COOKIE)?.value);
  } catch (error) {
    // This browser is logged out either way.
    await reportError("[logout]", error).catch(() => undefined);
  }
  jar.delete(SESSION_COOKIE);
  jar.delete(SIGNED_IN_HINT);
  redirect("/");
}
