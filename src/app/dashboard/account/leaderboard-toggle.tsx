"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Message } from "@/components/form-message";
import { Switch } from "@/components/ui/switch";
import { setLeaderboardAction } from "./actions";

/** The switch for "Show my project on the leaderboard". Saves at once, like the email switch. */
export function LeaderboardToggle({ on }: { on: boolean }) {
  const [shown, setShown] = useOptimistic(on);
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  return (
    // The switch sits at the end of its row; a failure wraps under the whole row (the row is flex-wrap).
    <>
      <Switch
        checked={shown}
        label="Show my project on the leaderboard"
        disabled={pending}
        onChange={(next) =>
          start(async () => {
            setFailed(false);
            setShown(next);
            const result = await setLeaderboardAction(next);
            if (!result.ok) setFailed(true);
          })
        }
      />
      {failed && <Message role="alert" className="basis-full">Not saved. Try again.</Message>}
    </>
  );
}
