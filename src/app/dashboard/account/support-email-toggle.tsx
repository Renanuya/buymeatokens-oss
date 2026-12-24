"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Message } from "@/components/form-message";
import { Switch } from "@/components/ui/switch";
import { setSupportEmailsAction } from "./actions";

/** The switch for "Email me when someone supports me". Saves at once; the switch moves before the server answers. */
export function SupportEmailToggle({ on }: { on: boolean }) {
  const [shown, setShown] = useOptimistic(on);
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  return (
    // The switch sits at the end of its row; a failure wraps under the whole row (the row is flex-wrap).
    <>
      <Switch
        checked={shown}
        label="Email me when someone supports me"
        disabled={pending}
        onChange={(next) =>
          start(async () => {
            setFailed(false);
            setShown(next);
            const result = await setSupportEmailsAction(next);
            if (!result.ok) setFailed(true);
          })
        }
      />
      {failed && <Message role="alert" className="basis-full">Not saved. Try again.</Message>}
    </>
  );
}
