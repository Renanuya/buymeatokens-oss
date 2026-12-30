import type { ReactNode } from "react";
import { Card } from "./ui/card";
import { Heading } from "./ui/heading";
import { IconTile } from "./ui/icon-tile";

type Props = {
  title: string;
  hint: string;
  children?: ReactNode;
} & ({ variant?: "card"; icon?: never } | { variant: "inline"; icon: ReactNode });

/**
 * What a list shows when it has nothing: a title, one muted line and the way out (`children`). "card" stands on the
 * page by itself; "inline" is the dashed box with an icon inside a card, where `children` bring their own top margin. In
 * a flex column it fills the card.
 */
export function EmptyState({ title, hint, children, variant = "card", icon }: Props) {
  if (variant === "inline") {
    return (
      <div className="mt-6 flex grow flex-col items-center justify-center rounded-xl border border-dashed border-line px-3 py-10 text-center sm:px-6">
        <IconTile size="lg" tone="strong">
          {icon}
        </IconTile>
        <p className="mt-4 font-semibold">{title}</p>
        <p className="mt-2 max-w-xs text-sm text-muted">{hint}</p>
        {children}
      </div>
    );
  }
  return (
    <Card inset="none" className="mt-6 p-8 text-center sm:p-12">
      <Heading as="p" size="card">{title}</Heading>
      <p className="mt-2 text-sm text-muted">{hint}</p>
      <div className="mt-5 flex justify-center">{children}</div>
    </Card>
  );
}
