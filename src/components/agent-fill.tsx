"use client";

// "Fill with AI agent": a button that opens a dialog with a prompt to copy into the creator's own AI agent and a box
// to paste its answer into. The answer is read in the browser (src/lib/agent-fill.ts), shown part by part, and what
// the creator keeps ticked is saved through `apply`. Nothing is sent to a model from here.

import { useId, useMemo, useState, useTransition } from "react";
import { Message, type ActionState } from "@/components/form-message";
import { SolidGlyph, Spinner } from "@/components/glyph";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, Field, Textarea } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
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

type Props = {
  /** The project the prompt names: the page's, or the one in the form right now. Null leaves it to the agent to say. */
  project: KnownProject | null;
  /** What the page holds now; parts an answer wouldn't change aren't offered. */
  current: PageDetails;
  /** Saves the picked parts, sent as the page's own form fields. */
  apply: (form: FormData) => Promise<ActionState>;
  /** What the dialog's main button says. */
  applyLabel?: string;
  /** Why the button can't be used right now, shown as its tooltip. */
  blocked?: string | null;
  onApplied?: () => void;
};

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

function AgentFillDialog({ project, current, apply, applyLabel = "Add to my page", onApplied, onClose }: Omit<Props, "blocked"> & { onClose: () => void }) {
  const id = useId();
  // The prompt as it was when the dialog opened: it doesn't change under the creator while they copy it.
  const [asked] = useState(project);
  const prompt = useMemo(() => agentPrompt(asked), [asked]);
  const repo = promptRepo(asked);
  const [pasted, setPasted] = useState("");
  const [unticked, setUnticked] = useState<FillPart[]>([]);
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();

  const answer = useMemo(() => (pasted.trim() ? readAgentAnswer(pasted) : null), [pasted]);
  const read = answer && "fill" in answer ? answer : null;
  const changes = read ? fillChanges(read.fill, current) : [];
  const picked = changes.map((change) => change.part).filter((part) => !unticked.includes(part));
  const other = read ? otherRepo(read.fill, asked) : null;
  const problem = answer && "error" in answer ? answer.error : read && changes.length === 0 ? "Everything in this answer is already on your page." : null;

  const save = () => {
    if (!read || picked.length === 0 || saving) return;
    setFailure(null);
    startSaving(async () => {
      try {
        const result = await apply(fillForm(read.fill, picked, current));
        if (result?.error) {
          setFailure(result.error);
          return;
        }
        onApplied?.();
        onClose();
      } catch (error) {
        // A redirect after the save is how the setup moves on; anything else is a failed save.
        if (error instanceof Error && error.message === "NEXT_REDIRECT") throw error;
        setFailure("We couldn't save just now. Try again.");
      }
    });
  };

  return (
    <Dialog aria-labelledby={`${id}-title`} aria-describedby={`${id}-intro`} onClose={onClose} className="max-w-xl">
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
          <p id={`${id}-intro`} className="text-sm leading-relaxed text-muted">
            Give this prompt to the AI agent you code with, such as Claude Code, Cursor or Codex, then paste its answer below.{" "}
            {repo ? (
              <>
                The prompt is about <span className="font-semibold text-ink wrap-anywhere">{repo}</span>.
              </>
            ) : (
              <>Run it in your project&apos;s folder: your agent says which project it read, and you see it here before anything is saved.</>
            )}
          </p>
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <p id={`${id}-prompt-label`} className="label mb-0">
                Prompt for your agent
              </p>
              <CopyButton value={prompt} label="Copy prompt" />
            </div>
            <pre
              tabIndex={0}
              role="region"
              aria-labelledby={`${id}-prompt-label`}
              className="max-h-36 overflow-auto whitespace-pre-wrap rounded-xl border border-line bg-paper px-3.5 py-3 font-mono text-xs leading-relaxed text-muted wrap-anywhere"
            >
              {prompt}
            </pre>
          </div>
          <Field id={`${id}-answer`} label="Your agent's answer" error={problem}>
            {(control) => (
              <Textarea
                {...control}
                rows={4}
                value={pasted}
                onChange={(event) => {
                  setPasted(event.target.value);
                  setUnticked([]);
                  setFailure(null);
                }}
                spellCheck={false}
                autoComplete="off"
                placeholder="Paste the answer here"
                className="font-mono"
              />
            )}
          </Field>
          {changes.length > 0 && (
            <div>
              <p className="label">What goes on your page</p>
              <div className="space-y-2">
                {changes.map((change) => (
                  <Checkbox
                    key={change.part}
                    checked={!unticked.includes(change.part)}
                    onChange={(event) =>
                      setUnticked((parts) => (event.target.checked ? parts.filter((part) => part !== change.part) : [...parts, change.part]))
                    }
                  >
                    <span className="block font-semibold text-ink">
                      {change.title}
                      {change.replaces && <span className="font-normal text-muted"> · replaces what&apos;s there now</span>}
                    </span>
                    {change.lines.map((line, i) => (
                      <span key={i} className="mt-0.5 block text-muted wrap-anywhere">
                        {line}
                      </span>
                    ))}
                  </Checkbox>
                ))}
              </div>
              {other && (
                <Message className="mt-2">
                  This answer is about {other}, not {repo}. Check that your agent read the right project.
                </Message>
              )}
              {read?.notes.map((note) => (
                <p key={note} className="hint">
                  {note}
                </p>
              ))}
            </div>
          )}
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
            <Button look="primary" size="md" type="button" onClick={save} disabled={picked.length === 0 || saving} aria-busy={saving}>
              {saving ? <Spinner className="size-4" /> : applyLabel}
            </Button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
