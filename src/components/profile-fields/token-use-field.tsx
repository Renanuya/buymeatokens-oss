"use client";

import { useEffect, useId, useRef, useState } from "react";
import { SolidGlyph } from "@/components/glyph";
import { Message } from "@/components/form-message";
import { TokenUseIconPicker, TokenUseMark, tokenUseIconLabel } from "@/components/token-use-icon";
import { InputGroup } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import {
  type TokenUseIcon,
  TOKEN_USE_ITEM_MAX_LENGTH,
  TOKEN_USE_MAX_ITEMS,
  joinTokenUse,
  tokenUseEntries,
  tokenUseItems,
  tokenUseLineProblem,
  tokenUseText,
} from "@/lib/profile";

const TOKEN_IDEAS = [
  "Claude Code for refactors",
  "Cursor for new features",
  "Running evals and benchmarks",
  "Reviewing pull requests",
  "Writing docs and examples",
  "Answering issues faster",
];

type TokenRow = { key: number; text: string; icon: TokenUseIcon | null };

/**
 * "Where the tokens go" as a short list: one box per line, up to 6, each up to 100 characters. Enter starts the next
 * line, the icon in front opens a small set to pick another from, Backspace in an empty box removes it, and pasted lines fill boxes of their own. A page saved before the list
 * can hold more or longer lines; they're all shown, flagged, and nothing is cut: the creator decides what goes.
 */
export function TokenUseField({
  defaultValue,
  onValueChange,
}: {
  defaultValue: string;
  onValueChange?: (text: string) => void;
}) {
  const id = useId();
  const [rows, setRows] = useState<TokenRow[]>(() => {
    const items = tokenUseEntries(defaultValue);
    return (items.length ? items : [{ text: "", icon: null }]).map((item, key) => ({ key, ...item }));
  });
  // The line whose icons are open, one at a time.
  const [picking, setPicking] = useState<number | null>(null);
  const iconButtons = useRef(new Map<number, HTMLButtonElement>());
  const nextKey = useRef(rows.length);
  const inputs = useRef(new Map<number, HTMLInputElement>());
  // Where the cursor goes once the rows have changed: the row's key, at the end of its text or at a given spot.
  const focusNext = useRef<{ key: number; at?: number } | null>(null);

  const lines = rows.map((row) => row.text.trim()).filter(Boolean);
  const value = joinTokenUse(rows);
  const over = Math.max(0, rows.length - TOKEN_USE_MAX_ITEMS);
  const full = rows.length >= TOKEN_USE_MAX_ITEMS && rows.every((row) => row.text.trim());

  useEffect(() => {
    rows.forEach((row, i) => {
      const input = inputs.current.get(row.key);
      if (!input) return;
      const problem = tokenUseLineProblem(row.text) ?? (i >= TOKEN_USE_MAX_ITEMS ? `Your page shows up to ${TOKEN_USE_MAX_ITEMS} lines here.` : "");
      input.setCustomValidity(problem);
    });
    const target = focusNext.current;
    focusNext.current = null;
    if (!target) return;
    const input = inputs.current.get(target.key);
    if (!input) return;
    input.focus();
    const at = target.at ?? input.value.length;
    input.setSelectionRange(at, at);
  }, [rows]);

  const commit = (next: TokenRow[]) => {
    setRows(next);
    onValueChange?.(joinTokenUse(next));
  };
  const row = (text: string): TokenRow => ({ key: nextKey.current++, text, icon: null });
  const edit = (key: number, text: string) => commit(rows.map((r) => (r.key === key ? { ...r, text } : r)));
  const pickIcon = (key: number, icon: TokenUseIcon | null) => commit(rows.map((r) => (r.key === key ? { ...r, icon } : r)));
  const insertAfter = (index: number, texts: string[]) => {
    const added = texts.map(row);
    commit([...rows.slice(0, index + 1), ...added, ...rows.slice(index + 1)]);
    focusNext.current = { key: added[added.length - 1].key };
  };
  const remove = (index: number) => {
    const gone = rows[index];
    if (rows.length === 1) {
      commit([{ ...gone, text: "", icon: null }]);
      focusNext.current = { key: gone.key };
      return;
    }
    const next = rows.filter((_, i) => i !== index);
    commit(next);
    focusNext.current = { key: next[Math.max(0, index - 1)].key };
  };
  const addIdea = (idea: string) => {
    const empty = rows.find((r) => !r.text.trim());
    if (empty) {
      edit(empty.key, idea);
      return;
    }
    if (rows.length < TOKEN_USE_MAX_ITEMS) commit([...rows, row(idea)]);
  };
  const has = (idea: string) => lines.some((line) => line.toLowerCase() === idea.toLowerCase());

  return (
    <div className="space-y-5">
      <div>
        <div className="mb-2 flex items-baseline justify-between gap-4">
          <p id={`${id}-label`} className="label mb-0">
            What will the tokens pay for?
          </p>
          <p className="shrink-0 text-xs tabular-nums text-muted">
            {lines.length} of {TOKEN_USE_MAX_ITEMS}
          </p>
        </div>
        <ol aria-labelledby={`${id}-label`} className="space-y-2">
          {rows.map((r, i) => {
            const length = Array.from(r.text.trim()).length;
            const problem = tokenUseLineProblem(r.text) ?? (i >= TOKEN_USE_MAX_ITEMS ? `Your page shows up to ${TOKEN_USE_MAX_ITEMS} lines here. Remove this one or another.` : null);
            const errorId = `${id}-${r.key}-error`;
            return (
              <li key={r.key} className="rise-in">
                <InputGroup invalid={Boolean(problem)} className="overflow-hidden">
                  <span
                    className={`grid w-11 shrink-0 place-items-center self-stretch border-r transition ${
                      r.text.trim() && !problem ? "border-iris/25 bg-lilac-soft text-ink" : "border-line bg-paper/70"
                    }`}
                  >
                    <IconButton
                      ref={(node) => {
                        if (node) iconButtons.current.set(r.key, node);
                        else iconButtons.current.delete(r.key);
                      }}
                      label={`Icon for line ${i + 1}: ${tokenUseIconLabel(r.icon)}`}
                      title="Change the icon"
                      size="sm"
                      aria-expanded={picking === r.key}
                      aria-controls={picking === r.key ? `${id}-${r.key}-icons` : undefined}
                      onClick={() => setPicking((current) => (current === r.key ? null : r.key))}
                    >
                      <TokenUseMark key={r.icon ?? "default"} icon={r.icon} className="fade-in size-4" />
                    </IconButton>
                  </span>
                  <input
                    ref={(node) => {
                      if (node) inputs.current.set(r.key, node);
                      else inputs.current.delete(r.key);
                    }}
                    value={r.text}
                    // A line saved before the limit can be longer; it can be shortened, not lengthened.
                    maxLength={Math.max(TOKEN_USE_ITEM_MAX_LENGTH, r.text.length)}
                    aria-label={`Line ${i + 1}`}
                    aria-invalid={problem ? true : undefined}
                    aria-describedby={problem ? errorId : undefined}
                    placeholder={i === 0 ? "Claude Code for the v2 refactor" : "Something else the tokens pay for"}
                    onChange={(e) => {
                      const text = tokenUseText(e.target.value);
                      // Typing past the limit stops at it; a longer line from before only shrinks.
                      if (Array.from(text).length > TOKEN_USE_ITEM_MAX_LENGTH && text.length > r.text.length) return;
                      edit(r.key, text);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.nativeEvent.isComposing && r.text.trim() && rows.length < TOKEN_USE_MAX_ITEMS) {
                        e.preventDefault();
                        insertAfter(i, [""]);
                      }
                      if (e.key === "Backspace" && !r.text && rows.length > 1) {
                        e.preventDefault();
                        remove(i);
                      }
                    }}
                    onPaste={(e) => {
                      const pasted = tokenUseItems(e.clipboardData.getData("text"));
                      if (pasted.length < 2) return;
                      // Several lines pasted: the first goes here, the rest get boxes of their own below it.
                      e.preventDefault();
                      const input = e.currentTarget;
                      const start = input.selectionStart ?? r.text.length;
                      const end = input.selectionEnd ?? r.text.length;
                      const here = `${r.text.slice(0, start)}${pasted[0]}${r.text.slice(end)}`;
                      const added = pasted.slice(1).map(row);
                      const next = rows.map((x) => (x.key === r.key ? { ...x, text: here } : x));
                      commit([...next.slice(0, i + 1), ...added, ...next.slice(i + 1)]);
                      focusNext.current = { key: added[added.length - 1].key };
                    }}
                    onInvalid={(e) => {
                      // The message under the box says what's wrong; no browser bubble on top of it.
                      e.preventDefault();
                    }}
                    className="w-full min-w-0 bg-transparent py-2.5 pl-3 pr-2 text-sm text-ink outline-none placeholder:text-placeholder"
                  />
                  {length >= TOKEN_USE_ITEM_MAX_LENGTH - 20 && (
                    <span
                      aria-hidden
                      className={`shrink-0 pr-1 text-xs tabular-nums ${length > TOKEN_USE_ITEM_MAX_LENGTH ? "font-semibold text-danger-icon" : "text-muted"}`}
                    >
                      {length}/{TOKEN_USE_ITEM_MAX_LENGTH}
                    </span>
                  )}
                  {(r.text || rows.length > 1) && (
                    <button
                      type="button"
                      onClick={() => remove(i)}
                      aria-label={`Remove line ${i + 1}`}
                      title="Remove"
                      className="mr-1.5 grid size-8 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-tile hover:text-ink focus-visible:outline-2 focus-visible:outline-focus"
                    >
                      <SolidGlyph name="x" className="size-3" />
                    </button>
                  )}
                </InputGroup>
                {picking === r.key && (
                  <TokenUseIconPicker
                    id={`${id}-${r.key}-icons`}
                    label={`Icon for line ${i + 1}`}
                    value={r.icon}
                    onChange={(icon) => pickIcon(r.key, icon)}
                    onClose={() => {
                      setPicking(null);
                      iconButtons.current.get(r.key)?.focus();
                    }}
                  />
                )}
                {problem && (
                  <Message id={errorId} className="mt-2">
                    {problem}
                  </Message>
                )}
              </li>
            );
          })}
        </ol>
        {rows.length < TOKEN_USE_MAX_ITEMS && (
          <button
            type="button"
            onClick={() => insertAfter(rows.length - 1, [""])}
            className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-iris/30 dark-theme:border-focus/45 text-sm font-semibold text-ink/70 transition hover:border-selected-edge hover:bg-lilac-soft/50 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <SolidGlyph name="plus" className="size-3 text-accent-text" />
            Add a line
          </button>
        )}
        {over > 0 && (
          <Message className="mt-2">
            Your page shows up to {TOKEN_USE_MAX_ITEMS} lines here. Remove {over === 1 ? "one line" : `${over} lines`} to save.
          </Message>
        )}
        <input type="hidden" name="tokenUse" value={value} />
      </div>
      <div>
        <p className="mb-2.5 text-xs font-medium text-muted">Need ideas? Tap to add one.</p>
        <div className="flex flex-wrap gap-2">
          {TOKEN_IDEAS.map((idea) => {
            const added = has(idea);
            return (
              <button
                key={idea}
                type="button"
                disabled={added || full}
                onClick={() => addIdea(idea)}
                className={`inline-flex items-center gap-1.5 rounded-full border py-1.5 pl-2 pr-3 text-xs font-medium transition duration-200 ${
                  added
                    ? "cursor-default choice-selected text-ink"
                    : "border-button-edge bg-surface text-ink/70 hover:border-button-hover-edge hover:text-ink disabled:cursor-default disabled:opacity-45 disabled:hover:border-button-edge disabled:hover:text-ink/70"
                }`}
              >
                <span className={`grid size-4 place-items-center rounded-full ${added ? "bg-primary text-on-primary" : "bg-tile text-ink"}`}>
                  <SolidGlyph name={added ? "check" : "plus"} className="size-2.5" />
                </span>
                {idea}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
