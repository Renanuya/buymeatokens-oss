"use client";

import { useEffect, useState } from "react";
import { Message } from "@/components/form-message";
import { TextLink } from "@/components/ui/text-link";
import { waitingForEditor } from "@/lib/waiting-fill";

/** On the summary: the rest of the agent's answer still has to be checked and saved, on the Page tab. */
export function WaitingNote() {
  const [waiting, setWaiting] = useState(false);
  // Read after the first render: the server can't see this tab's storage.
  useEffect(() => setWaiting(waitingForEditor() !== null), []);
  if (!waiting) return null;
  return (
    <Message tone="success" className="mt-6">
      The rest of your agent&apos;s answer is ready.{" "}
      <TextLink look="inline" href="/dashboard/settings">
        Check it and save
      </TextLink>
    </Message>
  );
}
