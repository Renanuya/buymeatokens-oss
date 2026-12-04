import { handleInteraction } from "@/lib/discord-roles";

/** The Discord app's Interactions Endpoint URL: clicks on the role message's buttons arrive here. */
export async function POST(req: Request) {
  return handleInteraction(req);
}
