import type { NextRequest } from "next/server";
import { startDiscordVerification } from "@/lib/discord-roles";

/** The link in Discord's private reply: on to GitHub, then back through the login callback. */
export function GET(req: NextRequest) {
  return startDiscordVerification(req);
}
