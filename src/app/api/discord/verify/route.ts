import type { NextRequest } from "next/server";
import { openDiscordLink, startDiscordVerification } from "@/lib/discord-roles";

/** Deleting the private reply in Discord runs 10 seconds after the redirect. */
export const maxDuration = 30;

/** The link in Discord's private reply: to the page that names the Discord account and asks to go on. */
export function GET(req: NextRequest) {
  return openDiscordLink(req);
}

/** That page's button: on to GitHub, then back through the login callback. */
export function POST(req: NextRequest) {
  return startDiscordVerification(req);
}
