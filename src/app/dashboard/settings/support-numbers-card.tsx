"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Message } from "@/components/form-message";
import { Switch } from "@/components/ui/switch";
import { setSupportNumbersAction } from "../actions";

/** "Show my support numbers": saves at once, like the directory switch. Opens inside its settings row. */
export function SupportNumbersCard({ initial, onChange }: {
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
      const result = await setSupportNumbersAction(next);
      if (result.ok) {
        setSaved(next);
        onChange?.(next);
      } else setFailed(true);
    });
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">Show my support numbers</p>
          <p className="mt-0.5 text-note leading-snug text-muted">
            Turn it off to hide how many supporters you have and every token amount, on your page, link preview, README badge and
            supporter wall. You still see them here.
          </p>
        </div>
        <Switch checked={shown} label="Show my support numbers" disabled={pending} onChange={save} />
      </div>
      {failed && <Message role="alert">Not saved. Try again.</Message>}
      <p className="text-note leading-snug text-muted">
        While they&apos;re hidden, visitors don&apos;t see your token goal and you aren&apos;t on the leaderboard. Supporters&apos;
        names and messages stay on your page. Badges and link previews can take an hour or more to update.
      </p>
    </div>
  );
}
