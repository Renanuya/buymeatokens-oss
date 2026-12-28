"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { FormMessage } from "@/components/form-message";
import { SolidGlyph } from "@/components/glyph";
import { SubmitButton } from "@/components/submit-button";
import { useFreshAnswer } from "@/components/use-fresh-answer";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import type { Registration } from "@/lib/creator-activity";
import { hidePagesAction } from "../actions";
import { scanReadmesAction } from "../readme/actions";
import { SparkBars } from "../spark-bars";
import { CreatorTag, MethodMarks, type CreatorState } from "./creator-rows";

/** A creator as the table shows them, with the texts already made. No email: it isn't on the screen. */
export type CreatorRow = {
  id: string;
  name: string;
  handle: string;
  avatarUrl: string | null;
  project: string | null;
  /** The GitHub repository of the project, when a README check can look at it. */
  repo: string | null;
  state: CreatorState;
  methods: Registration["methods"];
  received: string;
  hasSupport: boolean;
  weekly: number[];
  visitors: number;
  lastSupport: string;
  joined: string;
  canHide: boolean;
  /** The list with this creator open beside it. */
  panelHref: string;
};

type Column = { label: string; href: string; order: "descending" | "ascending" | null };

function SortHead({ column, className = "" }: { column: Column; className?: string }) {
  return (
    <th scope="col" aria-sort={column.order ?? undefined} className={`whitespace-nowrap px-3 py-2.5 font-medium ${className}`}>
      <Link href={column.href} className={`inline-flex items-center gap-1.5 rounded-sm hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${column.order ? "text-ink" : ""}`}>
        {column.label}
        <SolidGlyph name="chevron-down" className={`size-2.5 ${column.order ? "" : "invisible"} ${column.order === "ascending" ? "rotate-180" : ""}`} />
      </Link>
    </th>
  );
}

const BOX = "size-4.5 cursor-pointer accent-primary";
// Only what fits stays: the table is measured by the room it has, which shrinks when a creator is open beside it.
const MEDIUM = "hidden @4xl:table-cell";
const WIDE = "hidden @5xl:table-cell";

/** The creators of one page: a table to sort, pick from and open, and a plain list on phones. */
export function CreatorTable({ rows, openId, columns, reasonMax }: {
  rows: CreatorRow[]; openId?: string; columns: Record<"received" | "visitors" | "support" | "joined", Column>; reasonMax: number;
}) {
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const all = useRef<HTMLInputElement>(null);
  // Rows can leave the page (a filter, a sort): only what is on it counts as picked.
  const chosen = rows.filter((row) => picked.has(row.id));
  const some = chosen.length > 0 && chosen.length < rows.length;
  useEffect(() => { if (all.current) all.current.indeterminate = some; }, [some]);
  const toggle = (id: string) => setPicked((before) => {
    const next = new Set(before);
    if (!next.delete(id)) next.add(id);
    return next;
  });
  return (
    <div className="@container">
      <table className="hidden w-full text-left text-sm md:table">
        <thead className="border-b border-line bg-paper text-muted">
          <tr>
            <th scope="col" className="w-px py-2.5 pl-4 pr-1 lg:pl-8">
              <input ref={all} type="checkbox" aria-label="Pick everyone on this page" checked={chosen.length === rows.length} onChange={() => setPicked(new Set(chosen.length ? [] : rows.map((row) => row.id)))} className={`block ${BOX}`} />
            </th>
            <th scope="col" className="px-3 py-2.5 font-medium">Creator</th>
            <th scope="col" className={`px-3 py-2.5 font-medium ${WIDE}`}>Project</th>
            <th scope="col" className="px-3 py-2.5 font-medium">Status</th>
            <th scope="col" className={`whitespace-nowrap px-3 py-2.5 font-medium ${MEDIUM}`}>Paid with</th>
            <SortHead column={columns.received} className="text-right" />
            <th scope="col" className="hidden whitespace-nowrap px-3 py-2.5 font-medium @3xl:table-cell">Last 12 weeks</th>
            <SortHead column={columns.visitors} className={`text-right ${MEDIUM}`} />
            <SortHead column={columns.support} className="hidden whitespace-nowrap @3xl:table-cell" />
            <SortHead column={columns.joined} className={`lg:pr-8 ${WIDE}`} />
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={row.id} className={`transition-colors ${picked.has(row.id) ? "bg-selected-bg" : row.id === openId ? "bg-tile" : "hover:bg-tile"}`}>
              <td className="py-2.5 pl-4 pr-1 lg:pl-8">
                <input type="checkbox" aria-label={`Pick ${row.name}`} checked={picked.has(row.id)} onChange={() => toggle(row.id)} className={`block ${BOX}`} />
              </td>
              <td className="px-3 py-2.5">
                {/* Beside the list where there is room for it, else on its own page. */}
                {[{ href: row.panelHref, show: "hidden xl:flex", scroll: false }, { href: `/admin/creators/${encodeURIComponent(row.id)}`, show: "flex xl:hidden", scroll: true }].map((link) => (
                  <Link key={link.show} href={link.href} scroll={link.scroll} aria-current={row.id === openId ? "true" : undefined} className={`${link.show} w-fit items-center gap-3 rounded-sm font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus`}>
                    <Avatar name={row.name} url={row.avatarUrl} className="size-8 text-xs" />
                    <span className="line-clamp-2 wrap-anywhere">{row.name}</span>
                  </Link>
                ))}
              </td>
              <td className={`px-3 py-2.5 text-muted ${WIDE}`}><span className="line-clamp-1 wrap-anywhere">{row.project}</span></td>
              <td className="px-3 py-2.5"><CreatorTag value={row.state} /></td>
              <td className={`px-3 py-2.5 ${MEDIUM}`}><MethodMarks methods={row.methods} /></td>
              <td className={`px-3 py-2.5 pr-7 text-right tabular-nums ${row.hasSupport ? "font-semibold" : "text-muted"}`}>{row.received}</td>
              <td className="hidden px-3 py-2.5 @3xl:table-cell"><SparkBars values={row.weekly} /></td>
              <td className={`px-3 py-2.5 pr-7 text-right tabular-nums ${row.visitors ? "" : "text-muted"} ${MEDIUM}`}>{row.visitors.toLocaleString("en-US")}</td>
              <td className="hidden whitespace-nowrap px-3 py-2.5 text-muted @3xl:table-cell">{row.lastSupport}</td>
              <td className={`whitespace-nowrap px-3 py-2.5 text-muted lg:pr-8 ${WIDE}`}>{row.joined}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="divide-y divide-line text-sm md:hidden">
        {rows.map((row) => (
          <li key={row.id}>
            <Link href={`/admin/creators/${encodeURIComponent(row.id)}`} className="flex items-center gap-3 px-4 py-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus">
              <Avatar name={row.name} url={row.avatarUrl} className="size-10 text-xs" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{row.name}</span>
                <span className="block truncate text-muted">{row.handle}</span>
              </span>
              <span className="grid shrink-0 justify-items-end gap-1">
                <span className={`tabular-nums ${row.hasSupport ? "font-semibold" : "text-muted"}`}>{row.received}</span>
                {row.state.state === "good" ? <SparkBars values={row.weekly} className="h-5 w-18" /> : <CreatorTag value={row.state} />}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {chosen.length > 0 && <BulkBar chosen={chosen} reasonMax={reasonMax} onClear={() => setPicked(new Set())} />}
    </div>
  );
}

/** What can be done with the picked creators at once. */
function BulkBar({ chosen, reasonMax, onClear }: { chosen: CreatorRow[]; reasonMax: number; onClear: () => void }) {
  const [hiding, setHiding] = useState(false);
  const [scan, scanAction] = useActionState(scanReadmesAction, {});
  const repos = [...new Set(chosen.flatMap((row) => row.repo ?? []))];
  const pages = chosen.filter((row) => row.canHide);
  return (
    <div role="region" aria-label="Picked creators" className="sticky bottom-5 z-20 mx-auto mt-5 hidden w-fit max-w-[calc(100%-2rem)] rounded-2xl bg-surface p-2.5 pl-5 text-sm shadow-dialog outline-1 outline-button-edge md:block">
      <div className="flex flex-wrap items-center gap-2">
        <p aria-live="polite" className="mr-3 font-semibold tabular-nums">{chosen.length} picked</p>
        {repos.length > 0 && (
          <form action={scanAction}>
            <input type="hidden" name="repositories" value={repos.map((repo) => `https://github.com/${repo}`).join("\n")} />
            <SubmitButton look="secondary" size="sm" pendingText="Checking…">Check README</SubmitButton>
          </form>
        )}
        <Button look="secondary" size="sm" download href={`/admin/creators/export?${new URLSearchParams(chosen.map((row) => ["id", row.id]))}`}>Export</Button>
        {pages.length > 0 && <Button look="danger" size="sm" type="button" onClick={() => setHiding(true)}>Hide {pages.length === 1 ? "page" : `${pages.length} pages`}</Button>}
        <Button look="ghost" size="sm" type="button" onClick={onClear}>Clear</Button>
      </div>
      {(scan.message || scan.error) && <FormMessage state={scan} className="mt-2 pr-3" />}
      {hiding && <HidePages rows={pages} reasonMax={reasonMax} onClose={() => setHiding(false)} onDone={onClear} />}
    </div>
  );
}

function HidePages({ rows, reasonMax, onClose, onDone }: { rows: CreatorRow[]; reasonMax: number; onClose: () => void; onDone: () => void }) {
  const [state, action, pending] = useActionState(hidePagesAction, {});
  const { answer, onInput } = useFreshAnswer(state);
  const title = useId();
  // The rows say "Hidden" now, so there is nothing left to pick.
  useEffect(() => { if (state.message) onDone(); }, [state, onDone]);
  return (
    <Dialog onClose={() => !pending && onClose()} aria-labelledby={title} className="max-w-md">
      <form action={action} onInput={onInput} className="overflow-y-auto p-6">
        <h2 id={title} className="text-lg font-semibold">Hide {rows.length === 1 ? `${rows[0].name}'s page` : `${rows.length} pages`}?</h2>
        {rows.length > 1 && <p className="mt-2 text-sm font-medium wrap-anywhere">{rows.map((row) => row.name).join(", ")}</p>}
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Visitors get &quot;not found&quot; and can&apos;t pay there. Each creator sees in their dashboard that the page is offline. You can put
          each one back at any time.
        </p>
        {rows.map((row) => <input key={row.id} type="hidden" name="userId" value={row.id} />)}
        <div className="mt-4">
          <Field id="hide-pages-reason" label="Reason" hint="Only admins see this. It is kept with every page.">
            {(control) => <Input {...control} name="reason" maxLength={reasonMax} required autoComplete="off" />}
          </Field>
        </div>
        <FormMessage state={answer} className="mt-3" />
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button look="ghost" size="md" type="button" disabled={pending} onClick={onClose}>Cancel</Button>
          <SubmitButton look="danger" size="md" pendingText="Hiding…">Hide {rows.length === 1 ? "page" : "pages"}</SubmitButton>
        </div>
      </form>
    </Dialog>
  );
}
