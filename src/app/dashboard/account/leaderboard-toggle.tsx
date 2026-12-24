"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Message } from "@/components/form-message";
import { setLeaderboardAction } from "./actions";

/** The switch for "Show my project on the leaderboard". Saves at once, like the email switch. */
export function LeaderboardToggle({ on }: { on: boolean }) {
  const [shown, setShown] = useOptimistic(on);
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  return (
    // The switch sits at the end of its row; a failure wraps under the whole row (the row is flex-wrap).
    <>
      <button
        type="button"
        role="switch"
        aria-checked={shown}
        aria-label="Show my project on the leaderboard"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setFailed(false);
            setShown(!shown);
            const result = await setLeaderboardAction(!shown);
            if (!result.ok) setFailed(true);
          })
        }
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-wait ${
          shown ? "bg-switch-on" : "bg-switch-off"
        }`}
      >
        <span
          aria-hidden
          className={`inline-block size-5 rounded-full shadow-sm transition-transform duration-200 ease-out ${
            shown ? "translate-x-6 bg-switch-on-thumb" : "translate-x-1 bg-switch-thumb"
          }`}
        />
      </button>
      {failed && <Message role="alert" className="basis-full">Not saved. Try again.</Message>}
    </>
  );
}
