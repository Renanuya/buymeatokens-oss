/** Small bars of one series beside a number, without axes. Decorative: the number says it in words. A month of days has the gaps and stubs of the night cards' charts. */
export function SparkBars({ values, className = "h-6 w-20" }: { values: number[]; className?: string }) {
  const max = Math.max(1, ...values);
  const month = values.length > 14;
  return (
    <span aria-hidden className={`flex items-end ${month ? "gap-1 max-xs:gap-0.5" : "gap-0.5"} ${className}`}>
      {values.map((value, i) => (
        <span
          key={i}
          className={`min-w-0 flex-1 rounded-sm ${value > 0 ? "bg-chart-fill" : "bg-line"}`}
          style={{ height: value > 0 ? `${Math.max(12, (value / max) * 100)}%` : month ? "4px" : "2px" }}
        />
      ))}
    </span>
  );
}
