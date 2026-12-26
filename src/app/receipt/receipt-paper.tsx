import type { ReactNode } from "react";
import {
  barcode, BARCODE_WIDTH, closingLine, countedOn, labelledPercent, lastCommits, sharedNote, type Receipt,
} from "@/lib/commit-receipt";
import styles from "./receipt.module.css";

/** The one object on the page: a strip of till paper, with the form or the count on it. */
export function ReceiptPaper({ printed = false, children }: { printed?: boolean; children: ReactNode }) {
  return (
    <div className={`${styles.strip} ${printed ? styles.print : ""} mx-auto w-full max-w-sm`}>
      <div className={styles.paper}>
        <div className="px-6 py-8 sm:px-8">{children}</div>
      </div>
    </div>
  );
}

export function Rule() {
  return <div aria-hidden className={`${styles.rule} my-6`} />;
}

function Line({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline">
      <dt>{label}</dt>
      <span aria-hidden className={styles.leader} />
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}

/** The count, as printed. The pictures in receipt-image.tsx say the same. */
export function ReceiptCount({ receipt }: { receipt: Receipt }) {
  const note = sharedNote(receipt);
  return (
    <div className="font-mono text-sm">
      <h1 className="text-center">
        <span className="block text-title font-bold tracking-heading">Commit receipt</span>{" "}
        <span className="mt-2 block text-muted [overflow-wrap:anywhere]">{receipt.repo}</span>
      </h1>
      <Rule />
      <p className="flex items-center justify-between gap-4">
        <span className="text-7xl font-bold leading-none tracking-heading">{receipt.labelled}</span>{" "}
        <span className="text-right leading-relaxed">
          {lastCommits(receipt)}
          <br />
          {receipt.labelled === 1 ? "has" : "have"} an AI co-author line
        </span>
      </p>
      <Rule />
      <dl className="space-y-2">
        {receipt.tools.map((tool) => <Line key={tool.name} label={tool.name} value={tool.commits} />)}
        <Line label="No AI line" value={receipt.total - receipt.labelled} />
      </dl>
      {note && <p className="mt-3 text-xs text-muted">{note}</p>}
      <Rule />
      <dl className="text-lg">
        <Line label="Labelled" value={`${labelledPercent(receipt)}%`} />
      </dl>
      <p className="mt-6 text-center font-semibold text-balance">{closingLine(receipt)}</p>
      <svg viewBox={`0 0 ${BARCODE_WIDTH} 28`} preserveAspectRatio="none" aria-hidden className="mt-6 h-12 w-full fill-current">
        {barcode(receipt.repo).map((bar) => <rect key={bar.x} x={bar.x} width={bar.width} height="28" />)}
      </svg>
      <p className="mt-3 text-center text-xs text-muted">Counted {countedOn(receipt)}</p>
    </div>
  );
}
