"use client";

import { unstable_rethrow } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { CopyIconButton } from "@/components/ui/copy-button";
import { Message } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { disableAlertsAction, enableAlertsAction } from "./actions";

const QUESTIONS = {
  regenerate: { title: "Make a new URL?", body: "The current one stops working.", yes: "Make a new URL", look: "primary" },
  disable: { title: "Disable stream alerts?", body: "They stop showing on your stream.", yes: "Disable", look: "danger" },
} as const;

/** Asks before the URL stops working. Cancel comes first, so Enter on opening changes nothing. */
export function AlertsQuestion({ kind, onAnswer }: { kind: keyof typeof QUESTIONS; onAnswer: (yes: boolean) => void }) {
  const id = useId();
  const copy = QUESTIONS[kind];
  return (
    <Dialog aria-labelledby={`${id}-title`} aria-describedby={`${id}-body`} onClose={() => onAnswer(false)} className="max-w-sm">
      <div className="p-5 sm:p-6">
        <h2 id={`${id}-title`} className="font-display text-xl font-semibold tracking-heading">{copy.title}</h2>
        <p id={`${id}-body`} className="mt-2 text-sm leading-relaxed text-muted">{copy.body}</p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button look="ghost" size="sm" type="button" onClick={() => onAnswer(false)}>Cancel</Button>
          <Button look={copy.look} size="sm" type="button" onClick={() => onAnswer(true)}>{copy.yes}</Button>
        </div>
      </div>
    </Dialog>
  );
}

/**
 * Stream alerts: a private URL for an OBS or Streamlabs browser source. Only a hash of it is stored, so the URL is
 * shown once, right after it is made.
 */
export function AlertsCard({ enabled }: { enabled: boolean }) {
  const [url, setUrl] = useState<string | null>(null);
  const [question, setQuestion] = useState<keyof typeof QUESTIONS | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const buttons = useRef<HTMLDivElement>(null);
  const asked = useRef(false);

  const run = (job: () => Promise<string | null>) => {
    asked.current = true;
    setFailed(false);
    start(async () => {
      try {
        setUrl(await job());
      } catch (error) {
        unstable_rethrow(error); // a redirect, such as to the login page
        setFailed(true);
      }
    });
  };
  const make = () => run(async () => (await enableAlertsAction()).url);
  const turnOff = () =>
    run(async () => {
      await disableAlertsAction();
      return null;
    });

  // The buttons are disabled while one works, or replaced after it, which drops the keyboard's place. Give it back.
  useEffect(() => {
    if (pending || !asked.current) return;
    asked.current = false;
    if (document.activeElement === document.body) buttons.current?.querySelector("button")?.focus();
  }, [pending]);

  return (
    <div className="mt-2 space-y-4">
      <p className="text-sm text-muted">
        Show new support on your stream. Add the URL as a browser source in OBS or Streamlabs. Anyone with it can see your
        incoming support, so keep it private.
      </p>
      {enabled && url && (
        <div>
          <div className="flex h-12 min-w-0 items-center gap-2.5 rounded-xl border border-line bg-paper pl-3.5 pr-1.5 text-sm">
            <span className="min-w-0 flex-1 truncate font-mono text-xs">{url}</span>
            <CopyIconButton value={url} label="Copy URL" className="size-9 rounded-lg text-ink/60 hover:bg-tile-active hover:text-ink" />
          </div>
          <p className="mt-2 text-xs text-muted">Copy it now: it can&apos;t be shown again.</p>
        </div>
      )}
      {enabled && !url && (
        <p className="text-sm">Alerts are on. The URL can&apos;t be shown again, so regenerate it if you lost it.</p>
      )}
      <div>
        <div ref={buttons} className="flex flex-wrap gap-2">
          {enabled ? (
            <>
              <Button look="secondary" type="button" disabled={pending} onClick={() => setQuestion("regenerate")}>
                Regenerate
              </Button>
              <Button look="secondary" type="button" disabled={pending} onClick={() => setQuestion("disable")}>
                Disable
              </Button>
              {/* No options, like the URL the creator gets, so the preview is what viewers see. */}
              <Button look="secondary" href="/alerts/preview?test=1" target="_blank" rel="noopener noreferrer">
                Preview a test alert
              </Button>
            </>
          ) : (
            <Button look="primary" type="button" disabled={pending} onClick={make}>
              Turn on
            </Button>
          )}
        </div>
        {failed && <Message role="alert" className="mt-2">Not saved. Try again.</Message>}
      </div>
      <p className="text-xs text-muted">
        Options, added to the URL: <code>duration=10</code> seconds, <code>sound=1</code>, <code>amount=1</code>,{" "}
        <code>message=0</code>, <code>theme=light</code>.
      </p>
      {question && (
        <AlertsQuestion
          kind={question}
          onAnswer={(yes) => {
            setQuestion(null);
            if (yes) (question === "disable" ? turnOff : make)();
          }}
        />
      )}
    </div>
  );
}
