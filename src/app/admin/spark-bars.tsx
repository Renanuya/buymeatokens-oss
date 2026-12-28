/** Small bars of one series beside a number, without axes. Decorative: the number says it in words. */
export function SparkBars({ values, className = "h-6 w-20" }: { values: number[]; className?: string }) {
  const max = Math.max(1, ...values);
  return (
    <span aria-hidden className={`flex items-end ${values.length > 14 ? "gap-px" : "gap-0.5"} ${className}`}>
      {values.map((value, i) => (
        <span
          key={i}
          className={`min-w-0 flex-1 rounded-t-xs ${value > 0 ? "bg-chart-fill" : "bg-line"}`}
          style={{ height: value > 0 ? `${Math.max(12, (value / max) * 100)}%` : "2px" }}
        />
      ))}
    </span>
  );
}
