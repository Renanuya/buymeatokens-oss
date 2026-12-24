"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import styles from "@/components/payment-feedback.module.css";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextButton } from "@/components/ui/text-link";

/** A small heading and its settings, as rows of one card. */
export function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2.5 px-1 text-sm font-semibold text-muted">{title}</h2>
      <Card inset="none" className="divide-y divide-line">
        {children}
      </Card>
    </section>
  );
}

/**
 * One setting: its name and state, a short line, and its control on the right. A message the control renders after
 * itself wraps under the whole row when it is `basis-full`. `children` is what opens under the row.
 */
export function SettingRow({
  id,
  title,
  heading: Heading = "h3",
  status,
  line,
  control,
  notice,
  children,
}: {
  id?: string;
  title: string;
  /** "h2" for a row that stands alone, without a group's heading above it. */
  heading?: "h2" | "h3";
  /** The state beside the name, such as "Connected". */
  status?: ReactNode;
  line: ReactNode;
  control: ReactNode;
  /** A message that shows whether the row is open or not, under it. */
  notice?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div id={id} className="scroll-mt-24">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-4 sm:gap-x-8 sm:px-5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <Heading className="text-sm font-semibold text-ink">{title}</Heading>
            {status && <span className="inline-flex items-center gap-1.5 text-note text-muted">{status}</span>}
          </div>
          <div className="mt-0.5 text-note leading-snug text-muted wrap-anywhere">{line}</div>
        </div>
        {control}
        {notice && <div className="basis-full">{notice}</div>}
      </div>
      {children}
    </div>
  );
}

/** Calls `open` when the page is opened at, or moves to, `#id`. */
export function useOpenFromHash(id: string | undefined, open: () => void) {
  useEffect(() => {
    if (!id) return;
    const check = () => {
      if (window.location.hash === `#${id}`) open();
    };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
    // `open` only sets state, so the first one is as good as any later one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
}

/**
 * A setting with more under it, opened in place. With `action` ("Connect") a button on the right opens it, and so does
 * the row's #id. Without it, `control` keeps the right side and "Details" at the end of the line opens it.
 *
 * What opens stays mounted while closed: a signing secret is shown once, and closing the row must not lose it.
 */
export function OpeningRow({
  id,
  title,
  status,
  line,
  action,
  control,
  notice,
  children,
}: {
  id?: string;
  title: string;
  status?: ReactNode;
  line: ReactNode;
  notice?: ReactNode;
  children: ReactNode;
} & ({ action: string; control?: undefined } | { action?: undefined; control: ReactNode })) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  useOpenFromHash(action ? id : undefined, () => setOpen(true));
  const toggle = { type: "button", "aria-expanded": open, "aria-controls": panel, onClick: () => setOpen(!open) } as const;

  return (
    <SettingRow
      id={id}
      title={title}
      status={status}
      notice={notice}
      line={
        action ? (
          line
        ) : (
          <>
            {line}{" "}
            <TextButton {...toggle} look="inline" aria-label={`${open ? "Hide details" : "Details"}: ${title}`}>
              {open ? "Hide details" : "Details"}
            </TextButton>
          </>
        )
      }
      control={
        action ? (
          <Button {...toggle} look="secondary" size="xs" aria-label={`${open ? "Close" : action}: ${title}`}>
            {open ? "Close" : action}
          </Button>
        ) : (
          control
        )
      }
    >
      <div id={panel} role="region" aria-label={title} className={`expand ${styles.panel}`} data-open={open ? "" : undefined} inert={!open}>
        <div>
          <div className="px-4 pb-5 pt-1 text-note leading-relaxed text-muted sm:px-5">{children}</div>
        </div>
      </div>
    </SettingRow>
  );
}
