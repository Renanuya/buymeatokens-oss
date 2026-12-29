"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Message } from "@/components/form-message";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { setDirectoryAction } from "../actions";

type Pick = { listed: boolean; category: string; language: string };

/** "List my project in the directory": saves at once, like the switches on the Account page. Opens inside its settings row. */
export function DirectoryCard({ initial, ready, categories, languages, onChange }: {
  initial: Pick;
  ready: boolean;
  categories: string[];
  languages: string[];
  /** Called with what was saved, so the row can show it. */
  onChange?: (saved: Pick) => void;
}) {
  const [saved, setSaved] = useState(initial);
  const [shown, setShown] = useOptimistic(saved);
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const save = (next: Pick) =>
    start(async () => {
      setFailed(false);
      setShown(next);
      const result = await setDirectoryAction(next);
      if (result.ok) {
        setSaved(next);
        onChange?.(next);
      } else setFailed(true);
    });
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">List my project in the directory</p>
          <p className="mt-0.5 text-note leading-snug text-muted">
            Let people find your project in the public directory. On by default; you can unlist it any time.
          </p>
        </div>
        <Switch
          checked={shown.listed}
          label="List my project in the directory"
          disabled={pending}
          onChange={(listed) => save({ ...shown, listed })}
        />
      </div>
      <div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field id="dir-category" label="Category">
            {(control) => (
              <Select {...control} value={shown.category} disabled={pending} onChange={(e) => save({ ...shown, category: e.target.value })}>
                <option value="">None</option>
                {categories.map((c) => <option key={c}>{c}</option>)}
              </Select>
            )}
          </Field>
          <Field id="dir-language" label="Main language">
            {(control) => (
              <Select {...control} value={shown.language} disabled={pending} onChange={(e) => save({ ...shown, language: e.target.value })}>
                <option value="">None</option>
                {languages.map((l) => <option key={l}>{l}</option>)}
              </Select>
            )}
          </Field>
        </div>
        {failed && <Message role="alert" className="mt-2">Not saved. Try again.</Message>}
      </div>
      {shown.listed && !ready && (
        <Message tone="info">You will show up once your page has a project name or description and a payment method.</Message>
      )}
    </div>
  );
}
