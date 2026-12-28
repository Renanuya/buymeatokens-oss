"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Message } from "@/components/form-message";
import { Switch } from "@/components/ui/switch";
import { setSupporterCountAction } from "../actions";

/** "Show how many supporters I have": saves at once, like the directory switch. Opens inside its settings row. */
export function SupporterCountCard({ initial, onChange }: {
  initial: boolean;
  /** Called with what was saved, so the row can show it. */
  onChange?: (saved: boolean) => void;
}) {
  const [saved, setSaved] = useState(initial);
  const [shown, setShown] = useOptimistic(saved);
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const save = (next: boolean) =>
    start(async () => {
      setFailed(false);
      setShown(next);
      const result = await setSupporterCountAction(next);
      if (result.ok) {
        setSaved(next);
        onChange?.(next);
      } else setFailed(true);
    });
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">Show how many supporters I have</p>
          <p className="mt-0.5 text-note leading-snug text-muted">
            Turn it off to leave the number out of your page, link preview, README badge, supporter wall and the leaderboard.
            You still see it here.
          </p>
        </div>
        <Switch checked={shown} label="Show how many supporters I have" disabled={pending} onChange={save} />
      </div>
      {failed && <Message role="alert">Not saved. Try again.</Message>}
      <p className="text-note leading-snug text-muted">
        Supporters&apos; names and messages and your token total stay public. Badges and link previews can take an hour or more to
        update.
      </p>
    </div>
  );
}
