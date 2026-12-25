"use client";

import { useActionState, useEffect, useId, useRef, useState, useTransition, type RefObject } from "react";
import { Message } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { CopyIconButton } from "@/components/ui/copy-button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { Status } from "@/components/ui/status";
import type { EndpointView } from "@/lib/webhooks";
import { addWebhookAction, deleteWebhookAction, rotateWebhookAction, testWebhookAction, type WebhookResult } from "./webhook-actions";

const STATES = {
  active: { dot: "on", text: "Active" },
  failing: { dot: "warning", text: "Failing" },
  disabled: { dot: "off", text: "Disabled" },
} as const;

const QUESTIONS = {
  rotate: { title: "Make a new secret?", body: "The old one keeps working for 24 hours.", yes: "Make a new secret", look: "primary", action: rotateWebhookAction },
  delete: { title: "Delete this endpoint?", body: "Events waiting for it are dropped.", yes: "Delete endpoint", look: "danger", action: deleteWebhookAction },
} as const;

/** Two endpoints on one host look the same, because the rest of the address can hold a token: this tells them apart. */
const addedOn = (endpoint: EndpointView) =>
  `${new Date(endpoint.createdAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC" })} UTC`;

type Question = { kind: keyof typeof QUESTIONS; endpoint: EndpointView };

function Result({ result, box }: { result: WebhookResult; box: RefObject<HTMLDivElement | null> }) {
  if (!result.error && !result.message) return null;
  return (
    <div ref={box} tabIndex={-1} className="mt-3 rounded-lg">
      <Message tone={result.error ? "error" : "success"} role={result.error ? "alert" : "status"}>
        <p>{result.error ?? result.message}</p>
        {result.secret && (
          <div className="mt-2 flex items-center gap-2">
            <code className="min-w-0 flex-1 break-all rounded-lg border border-line bg-paper px-2.5 py-2 font-mono text-xs text-ink">{result.secret}</code>
            <CopyIconButton value={result.secret} label="Copy secret" />
          </div>
        )}
      </Message>
    </div>
  );
}

/** Asks before a new secret or a deletion. Cancel comes first, so Enter on opening changes nothing. */
export function ConfirmDialog({ question, onAnswer }: { question: Question; onAnswer: (yes: boolean) => void }) {
  const id = useId();
  const copy = QUESTIONS[question.kind];
  return (
    <Dialog aria-labelledby={`${id}-title`} aria-describedby={`${id}-body`} onClose={() => onAnswer(false)} className="max-w-sm">
      <div className="p-5 sm:p-6">
        <h2 id={`${id}-title`} className="font-display text-xl font-semibold tracking-heading">{copy.title}</h2>
        <div id={`${id}-body`} className="mt-2 text-sm leading-relaxed text-muted">
          <p className="break-all font-mono text-note text-ink">{question.endpoint.maskedUrl}</p>
          <p>Added {addedOn(question.endpoint)}</p>
          <p className="mt-1">{copy.body}</p>
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button look="ghost" size="sm" type="button" onClick={() => onAnswer(false)}>Cancel</Button>
          <Button look={copy.look} size="sm" type="button" onClick={() => onAnswer(true)}>{copy.yes}</Button>
        </div>
      </div>
    </Dialog>
  );
}

/** Webhook endpoints: list, add, test, new secret, delete. A new secret is shown in the answer to the click that made it. */
export function WebhookEndpoints({ endpoints, max }: { endpoints: EndpointView[]; max: number }) {
  const [added, add] = useActionState<WebhookResult, FormData>(addWebhookAction, {});
  const [other, setOther] = useState<WebhookResult>({});
  const [question, setQuestion] = useState<(Question & { trigger: HTMLElement }) | null>(null);
  const [pending, start] = useTransition();
  const field = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const shown = other.error || other.message ? other : added;

  const run = (from: HTMLElement, job: () => Promise<WebhookResult>) => {
    trigger.current = from;
    start(async () => {
      setOther({});
      setOther(await job());
    });
  };

  // The buttons are disabled while one works, which drops the keyboard's place. Give it back, or move on to the
  // field when the endpoint and its button are gone.
  useEffect(() => {
    const from = trigger.current;
    if (pending || !from) return;
    trigger.current = null;
    if (document.activeElement === document.body) (from.isConnected ? from : field.current)?.focus();
  }, [pending]);

  // The third endpoint takes the form away, and its secret is what matters now.
  useEffect(() => {
    if (added.secret && document.activeElement === document.body) box.current?.focus();
  }, [added]);

  return (
    <div className="space-y-4">
      <p>
        Each event has the supporter&apos;s name (if given), message, amount and method. Never an email or a transaction id.
      </p>
      {endpoints.length > 0 && (
        <ul className="divide-y divide-line border-y border-line">
          {endpoints.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 py-3">
              <div className="min-w-0">
                <p className="break-all font-mono text-note text-ink">{e.maskedUrl}</p>
                <p className="flex items-center gap-1.5">
                  <Status state={STATES[e.status].dot} />
                  {STATES[e.status].text}
                  {e.status === "failing" && ` (${e.failStreak})`}
                  <span id={`${e.id}-added`}>· added {addedOn(e)}</span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  look="secondary"
                  size="xs"
                  type="button"
                  disabled={pending}
                  aria-label={`Send test to ${e.maskedUrl}`}
                  aria-describedby={`${e.id}-added`}
                  onClick={(event) => run(event.currentTarget, () => testWebhookAction(e.id))}
                >
                  Send test
                </Button>
                <Button
                  look="secondary"
                  size="xs"
                  type="button"
                  disabled={pending}
                  aria-label={`New secret for ${e.maskedUrl}`}
                  aria-describedby={`${e.id}-added`}
                  onClick={(event) => setQuestion({ kind: "rotate", endpoint: e, trigger: event.currentTarget })}
                >
                  New secret
                </Button>
                <Button
                  look="secondary"
                  size="xs"
                  type="button"
                  disabled={pending}
                  aria-label={`Delete ${e.maskedUrl}`}
                  aria-describedby={`${e.id}-added`}
                  onClick={(event) => setQuestion({ kind: "delete", endpoint: e, trigger: event.currentTarget })}
                >
                  Delete
                </Button>
              </div>
              {e.status === "disabled" && (
                <p className="basis-full">Turned off after too many failed attempts. It misses new events until you send a test that works.</p>
              )}
            </li>
          ))}
        </ul>
      )}
      <div>
        {endpoints.length < max ? (
          <form action={add} onSubmit={() => setOther({})}>
            <Field
              id="webhook-url"
              label={endpoints.length ? "Add another endpoint" : "Endpoint URL"}
              hint={`HTTPS only, up to ${max} endpoints. You get a signing secret for each, shown once.`}
            >
              {(control) => (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    {...control}
                    ref={field}
                    name="url"
                    type="url"
                    required
                    maxLength={500}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="https://example.com/hooks/buymeatokens"
                    className="field-fixed min-w-0 font-mono sm:flex-1"
                  />
                  <SubmitButton look={endpoints.length ? "secondary" : "primary"} size="md" pendingText="Checking…">
                    Add endpoint
                  </SubmitButton>
                </div>
              )}
            </Field>
          </form>
        ) : (
          <p>{max} HTTPS endpoints is the most you can have. Delete one to add another.</p>
        )}
        <Result result={shown} box={box} />
      </div>
      {question && (
        <ConfirmDialog
          question={question}
          onAnswer={(yes) => {
            setQuestion(null);
            if (yes) run(question.trigger, () => QUESTIONS[question.kind].action(question.endpoint.id));
          }}
        />
      )}
    </div>
  );
}
