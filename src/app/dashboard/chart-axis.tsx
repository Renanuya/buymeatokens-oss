/**
 * The labels under a chart's bars, one per bar and null where a bar has none. Put it in a row with the same flex gap
 * as the bars: every slot is then as wide as its bar, and a longer label hangs over both sides evenly. With `edges`
 * the first and last labels stay inside the chart. With `sparse` phones show every second label, counted back from the
 * last: twelve months side by side would read as one line there.
 */
export function ChartAxis({ labels, edges = false, sparse = false }: { labels: (string | null)[]; edges?: boolean; sparse?: boolean }) {
  return labels.map((text, i) => {
    const side = !edges || (i > 0 && i < labels.length - 1) ? "justify-center" : i === 0 ? "justify-start" : "justify-end";
    return (
      <span key={i} className={`flex min-w-0 flex-1 whitespace-nowrap ${side}`}>
        {text !== null && <span className={sparse && (labels.length - 1 - i) % 2 === 1 ? "shrink-0 max-sm:hidden" : "shrink-0"}>{text}</span>}
      </span>
    );
  });
}

/** The days that get a label under 30 daily bars. */
export const isLabelledDay = (i: number) => i % 10 === 0 || i === 29;
