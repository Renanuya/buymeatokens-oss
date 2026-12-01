"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import type { MouseEventHandler, ReactNode } from "react";
import { isCurrentRoute } from "@/lib/navigation";
import { Spinner } from "./glyph";

function NavigationFeedback() {
  const { pending } = useLinkStatus();
  return (
    <>
      <span aria-hidden className={`pointer-events-none absolute right-1 top-1 grid size-4 place-items-center text-iris ${pending ? "opacity-100" : "opacity-0"}`}>
        {pending && <Spinner className="size-3" />}
      </span>
      <span role="status" className="sr-only">{pending ? "Loading page" : ""}</span>
    </>
  );
}

/** Normal page links, with a current-page marker and feedback during a slow transition. */
export function NavigationLink({
  href, children, className = "", activeClassName = "", exact = false, onClick,
}: {
  href: string;
  children: ReactNode;
  className?: string;
  activeClassName?: string;
  exact?: boolean;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
}) {
  const active = isCurrentRoute(usePathname() ?? "", href, exact);
  return (
    <Link href={href} aria-current={active ? "page" : undefined} onClick={onClick}
      className={`relative ${className} ${active ? activeClassName : ""}`}>
      {children}
      <NavigationFeedback />
    </Link>
  );
}
