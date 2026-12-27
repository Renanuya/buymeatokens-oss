"use client";

// "Fill with AI agent": a prompt to copy into the creator's own AI agent and a box to paste its answer into. The answer
// is read in the browser (src/lib/agent-fill.ts) and shown part by part as the page will show it; what the creator keeps is saved by
// whoever renders this: a step of the guided setup, or the dialog behind the Page tab's button. Offered only once the
// page has a project, which the prompt names. Nothing is sent to a model from here.

import { useId, useMemo, useState, useTransition } from "react";
import { SocialLinks, TokenUse } from "@/components/creator-profile";
import { Message, type ActionState } from "@/components/form-message";
import { SolidGlyph, Spinner } from "@/components/glyph";
import { ProfileMarkdown } from "@/components/profile-markdown";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Textarea } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { TextButton } from "@/components/ui/text-link";
import {
  agentPrompt,
  fillChanges,
  fillForm,
  otherRepo,
  promptRepo,
  readAgentAnswer,
  type FillPart,
  type KnownProject,
  type PageDetails,
} from "@/lib/agent-fill";

/** The answer as pasted and read, and which of its parts stay ticked. */
export function useAgentFill(project: KnownProject, current: PageDetails) {
  // The prompt as it was when this opened: it doesn't change under the creator while they copy it.
  const [asked] = useState(project);
  const prompt = useMemo(() => agentPrompt(asked), [asked]);
  const [pasted, setPasted] = useState("");
  const [unticked, setUnticked] = useState<FillPart[]>([]);
  const answer = useMemo(() => (pasted.trim() ? readAgentAnswer(pasted) : null), [pasted]);
  const read = answer && "fill" in answer ? answer : null;
  const changes = read ? fillChanges(read.fill, current) : [];
  const picked = changes.map((change) => change.part).filter((part) => !unticked.includes(part));
  return {
    prompt,
    repo: promptRepo(asked),
    pasted,
    paste: (value: string) => {
      setPasted(value);
      setUnticked([]);
    },
    changes,
    picked,
    unticked,
    tick: (part: FillPart, on: boolean) => setUnticked((parts) => (on ? parts.filter((p) => p !== part) : [...parts, part])),
    notes: read?.notes ?? [],
    other: read ? otherRepo(read.fill, asked) : null,
    problem: answer && "error" in answer ? answer.error : read && changes.length === 0 ? "Everything in this answer is already on your page." : null,
    /** The ticked parts as the page's own form fields, or null while there is nothing to save. */
    form: () => (read && picked.length > 0 ? fillForm(read.fill, picked, current) : null),
  };
}

export type AgentFillState = ReturnType<typeof useAgentFill>;

/** The prompt with its copy button and the box for the answer; once an answer is read, what it would put on the page. */
export function AgentFillFields({ fill }: { fill: AgentFillState }) {
  const id = useId();
  if (fill.changes.length > 0) return <AgentFillReview fill={fill} />;
  return (
    <div className="space-y-5">
      <div>
        <div className="mb-1.5 flex items-center justify-between gap-3">
          <p id={`${id}-prompt-label`} className="label mb-0">
            Prompt for your agent
          </p>
          <CopyButton value={fill.prompt} label="Copy prompt" />
        </div>
        <pre
          tabIndex={0}
          role="region"
          aria-labelledby={`${id}-prompt-label`}
          className="max-h-36 overflow-auto whitespace-pre-wrap rounded-xl border border-line bg-paper px-3.5 py-3 font-mono text-xs leading-relaxed text-muted wrap-anywhere"
        >
          {fill.prompt}
        </pre>
      </div>
      <Field id={`${id}-answer`} label="Your agent's answer" error={fill.problem}>
        {(control) => (
          <Textarea
            {...control}
            rows={4}
            value={fill.pasted}
            onChange={(event) => fill.paste(event.target.value)}
            spellCheck={false}
            autoComplete="off"
            placeholder="Paste the answer here"
            className="font-mono"
          />
        )}
      </Field>
    </div>
  );
}

/**
 * What a read answer would put on the page: each part under the heading it has there and drawn by the page's own
 * components, with one button to leave it out. It takes the place of the prompt and the pasted answer.
 */
function AgentFillReview({ fill }: { fill: AgentFillState }) {
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="label mb-0">Your agent wrote this for your page</p>
        <TextButton type="button" look="quiet" onClick={() => fill.paste("")}>
          Paste another answer
        </TextButton>
      </div>
      <p className="hint mt-1">This is how it will look. Leave out anything you don&apos;t want. You can edit the rest later.</p>
      <div className="mt-3 space-y-3">
        {fill.changes.map((change) => {
          const out = fill.unticked.includes(change.part);
          return (
            <Card as="section" inset="compact" key={change.part} aria-label={change.title}>
              <div className="flex items-center justify-between gap-3">
                <h3 className="min-w-0 font-display text-base font-semibold">{change.title}</h3>
                <Button
                  look="secondary"
                  size="xs"
                  type="button"
                  aria-label={`${out ? "Put back" : "Leave out"}: ${change.title}`}
                  onClick={() => fill.tick(change.part, out)}
                >
                  {out ? "Put back" : "Leave out"}
                </Button>
              </div>
              {out ? (
                <p className="mt-1 text-sm text-muted">Left out. Your page keeps what it has now.</p>
              ) : (
                <div className="mt-3">
                  {change.part === "about" && (
                    <div className="text-sm">
                      <ProfileMarkdown>{change.value}</ProfileMarkdown>
                    </div>
                  )}
                  {change.part === "token-use" && <TokenUse text={change.value} />}
                  {change.part === "links" && <SocialLinks socials={change.value} narrow />}
                  {change.replaces && <p className="hint">This replaces what your page has now.</p>}
                </div>
              )}
            </Card>
          );
        })}
      </div>
      {fill.other && (
        <Message className="mt-3">
          This answer is about {fill.other}, not {fill.repo}. Check that your agent read the right project.
        </Message>
      )}
      {fill.notes.map((note) => (
        <p key={note} className="hint">
          {note}
        </p>
      ))}
    </div>
  );
}

/** One line on what to do with the prompt, naming the project it is about. */
export function AgentFillIntro({ fill }: { fill: AgentFillState }) {
  return (
    <>
      Give this prompt to the AI agent you code with, such as Claude Code, Cursor or Codex, then paste its answer below.
      {fill.repo && (
        <>
          {" "}
          It is about <span className="font-semibold text-ink wrap-anywhere">{fill.repo}</span>.
        </>
      )}
    </>
  );
}

type Props = {
  /** The page's project, which the prompt names. */
  project: KnownProject;
  /** What the page holds now; parts an answer wouldn't change aren't offered. */
  current: PageDetails;
  /** Saves the picked parts, sent as the page's own form fields. */
  apply: (form: FormData) => Promise<ActionState>;
  /** Why the button can't be used right now, shown as its tooltip. */
  blocked?: string | null;
  onApplied?: () => void;
};

/** The Page tab's button, which opens the prompt and the answer box in a dialog. */
export function AgentFill({ blocked = null, ...props }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button look="secondary" size="sm" type="button" disabled={Boolean(blocked)} title={blocked ?? undefined} onClick={() => setOpen(true)}>
        <SolidGlyph name="sparkles" className="size-3.5" />
        Fill with AI agent
      </Button>
      {open && <AgentFillDialog {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

function AgentFillDialog({ project, current, apply, onApplied, onClose }: Omit<Props, "blocked"> & { onClose: () => void }) {
  const id = useId();
  const fill = useAgentFill(project, current);
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();

  const save = () => {
    const form = fill.form();
    if (!form || saving) return;
    setFailure(null);
    startSaving(async () => {
      try {
        const result = await apply(form);
        if (result?.error) {
          setFailure(result.error);
          return;
        }
        onApplied?.();
        onClose();
      } catch {
        setFailure("We couldn't save just now. Try again.");
      }
    });
  };

  return (
    <Dialog aria-labelledby={`${id}-title`} aria-describedby={fill.changes.length === 0 ? `${id}-intro` : undefined} onClose={onClose} className="max-w-xl">
      <div className="flex min-h-0 flex-col *:px-5 sm:*:px-6">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line py-4">
          <h2 id={`${id}-title`} className="min-w-0 font-display text-xl font-semibold">
            Fill your page with your AI agent
          </h2>
          <IconButton label="Close" size="lg" shape="round" onClick={onClose}>
            <SolidGlyph name="x" />
          </IconButton>
        </div>
        <div className="min-h-0 space-y-5 overflow-y-auto overscroll-contain py-5">
          {fill.changes.length === 0 && (
            <p id={`${id}-intro`} className="text-sm leading-relaxed text-muted">
              <AgentFillIntro fill={fill} />
            </p>
          )}
          <AgentFillFields fill={fill} />
        </div>
        <div className="shrink-0 border-t border-line py-4">
          {failure && (
            <Message role="alert" className="mb-3">
              {failure}
            </Message>
          )}
          <div className="flex items-center justify-end gap-2">
            <Button look="ghost" size="md" type="button" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button look="primary" size="md" type="button" onClick={save} disabled={fill.picked.length === 0 || saving} aria-busy={saving}>
              {saving ? <Spinner className="size-4" /> : "Add to my page"}
            </Button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
