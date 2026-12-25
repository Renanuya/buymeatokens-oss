/**
 * The labels under a chart's bars, one per bar and null where a bar has none. Put it in a row with the same flex gap
 * as the bars: every slot is then as wide as its bar, and a longer label hangs over both sides evenly. With `edges`
 * the first and last labels stay inside the chart.
 */
export function ChartAxis({ labels, edges = false }: { labels: (string | null)[]; edges?: boolean }) {
  return labels.map((text, i) => {
    const side = !edges || (i > 0 && i < labels.length - 1) ? "justify-center" : i === 0 ? "justify-start" : "justify-end";
    return (
      <span key={i} className={`flex min-w-0 flex-1 whitespace-nowrap ${side}`}>
        {text !== null && <span className="shrink-0">{text}</span>}
      </span>
    );
  });
}

/** The days that get a label under 30 daily bars. */
export const isLabelledDay = (i: number) => i % 10 === 0 || i === 29;
