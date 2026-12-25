"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { MenuIcon } from "./icons";
import { currentPage } from "./site-nav";
import { ThemePicker } from "./theme-picker";

/**
 * The phone menu. A <details>, so it opens without JavaScript. With it, it also closes after a tap on a link
 * (links like /#faq stay on the same page, so nothing else would close it), a tap outside and Escape. A link's
 * `className` is for the widths where the header shows the same link beside the menu.
 */
export function MobileMenu({ links }: { links: { href: string; label: string; className?: string }[] }) {
  const pathname = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  const close = () => menu.current?.removeAttribute("open");

  useEffect(() => {
    const onPointer = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    // The button is bigger than its icon: the margin puts the icon, not the empty space around it, on the page's edge.
    <details ref={menu} className="relative -mr-2.5 lg:hidden">
      <summary
        aria-label="Menu"
        className="grid size-9 cursor-pointer list-none place-items-center rounded-full [&::-webkit-details-marker]:hidden"
      >
        <MenuIcon />
      </summary>
      <div className="absolute right-2.5 top-11 z-20 w-56 rounded-2xl border border-line bg-raised p-2 shadow-xl shadow-black/5">
        {links.map((link) => (
          <Link
            key={link.href + link.label}
            href={link.href}
            onClick={close}
            aria-current={currentPage(pathname, link.href)}
            className={`block rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-tile aria-[current=page]:bg-lilac-soft ${link.className ?? ""}`}
          >
            {link.label}
          </Link>
        ))}
        <div className="mx-1.5 my-1 h-px bg-line" />
        <div className="flex items-center justify-between py-1 pl-3 pr-1.5 text-sm font-medium">
          Theme <ThemePicker />
        </div>
      </div>
    </details>
  );
}
