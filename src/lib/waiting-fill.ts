// The part of an agent's answer that the guided setup has no field for yet: it waits in this browser tab, for the
// project step and then for the page editor. It never reaches the server until the creator saves it there.

import type { AgentAnswer } from "./agent-fill";

const KEY = "bmt:agent-fill";

type Waiting = Omit<AgentAnswer, "problems" | "username" | "name">;

/** What only the page editor has fields for; the project step takes the rest. */
const forEditor = ({ bio, tokenUse, thankYou, goal, socials }: Waiting): Waiting => ({ bio, tokenUse, thankYou, goal, socials });

const hasAny = (waiting: Waiting) => Object.values(waiting).some((value) => value !== undefined);

/** Keeps what the first step doesn't use. Says whether anything waits for the page editor. */
export function keepWaitingFill(answer: AgentAnswer): boolean {
  const { projectUrl, projectName, bio, tokenUse, thankYou, goal, socials } = answer;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ projectUrl, projectName, bio, tokenUse, thankYou, goal, socials }));
  } catch {
    // Storage turned off or full: the fields on screen are filled, the rest isn't promised.
    return false;
  }
  return hasAny(forEditor(answer));
}

function read(): Waiting | null {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    return typeof value === "object" ? (value as Waiting | null) : null;
  } catch {
    return null;
  }
}

/** The project for the project step, if the answer had one. */
export function waitingProject(): { url: string; name: string } | null {
  const waiting = read();
  return waiting?.projectUrl ? { url: waiting.projectUrl, name: waiting.projectName ?? "" } : null;
}

/** What waits for the page editor, if anything. */
export function waitingForEditor(): AgentAnswer | null {
  const waiting = read();
  if (!waiting) return null;
  const rest = forEditor(waiting);
  return hasAny(rest) ? { ...rest, problems: [] } : null;
}

export function clearWaitingFill(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing was kept either.
  }
}
