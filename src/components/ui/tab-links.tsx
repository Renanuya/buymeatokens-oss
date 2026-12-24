import Link from "next/link";

/** The box and its options, shared with Segmented: the picked one is a raised white pill on a gray track. */
export const TRACK = "bg-track p-1";
export const trackOption = (picked: boolean) =>
  `inline-flex min-h-8 items-center justify-center whitespace-nowrap rounded-full px-3.5 text-note font-semibold transition ${
    picked ? "bg-tile-active text-ink shadow-raised" : "text-muted hover:text-ink"
  }`;

/**
 * Tabs that are links: a period, a filter, a view with its own address. For a choice that stays on the page, use
 * Segmented. On a narrow phone the row scrolls. `className` is for layout only.
 */
export function TabLinks({
  label,
  items,
  scroll,
  className,
}: {
  label: string;
  items: { href: string; label: string; current: boolean }[];
  /** False keeps the page where it is when a tab is opened. */
  scroll?: boolean;
  className?: string;
}) {
  return (
    <nav aria-label={label} className={`flex w-fit max-w-full overflow-x-auto rounded-full ${TRACK}${className ? ` ${className}` : ""}`}>
      {items.map((item) => (
        <Link key={item.href} href={item.href} scroll={scroll} aria-current={item.current ? "page" : undefined} className={trackOption(item.current)}>
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
