"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { MenuIcon } from "./icons";
import { currentPage } from "./site-nav";
import { ThemePicker } from "./theme-picker";

/**
 * The phone menu. A <details>, so it opens without JavaScript. With it, it also closes after a tap on a link
 * (links like /#faq stay on the same page), a tap or focus outside and Escape. A link's
 * `className` is for the widths where the header shows the same link beside the menu.
 */
export function MobileMenu({ links }: { links: { href: string; label: string; className?: string }[] }) {
  const pathname = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  const close = () => menu.current?.removeAttribute("open");

  useEffect(() => {
    const onOutside = (e: PointerEvent | FocusEvent) => {
      if (!menu.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !menu.current?.open) return;
      close();
      menu.current.querySelector("summary")?.focus();
    };
    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("focusin", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onOutside);
      document.removeEventListener("focusin", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    // The button is bigger than its icon: the margin puts the icon, not the empty space around it, on the page's edge.
    <details ref={menu} className="-mr-3 lg:hidden big-text:-mr-2">
      <summary
        aria-label="Menu"
        className="grid size-11 cursor-pointer list-none place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-focus big-text:size-9 [&::-webkit-details-marker]:hidden"
      >
        <MenuIcon />
      </summary>
      {/* The header is the containing block. Leave room below it even with large text or a landscape phone. */}
      <div className="absolute right-6 top-full z-20 mt-1 max-h-[calc(100dvh-100%-1rem)] w-56 max-w-[calc(100%-3rem)] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-raised p-2 shadow-xl shadow-black/5 sm:right-10 wide-short:grid wide-short:w-80 wide-short:grid-cols-2 big-text:right-2 big-text:max-w-[calc(100%-1rem)]">
        {links.map((link) => (
          <Link
            key={link.href + link.label}
            href={link.href}
            onClick={close}
            aria-current={currentPage(pathname, link.href)}
            className={`flex min-h-11 items-center rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-tile focus-visible:outline-2 focus-visible:outline-focus aria-[current=page]:bg-lilac-soft big-text:min-h-10 ${link.className ?? ""}`}
          >
            {link.label}
          </Link>
        ))}
        <div className="col-span-full mx-1.5 my-1 h-px bg-line" />
        <div className="col-span-full flex flex-wrap items-center justify-between gap-2 py-1 pl-3 pr-1.5 text-sm font-medium">
          Theme <ThemePicker />
        </div>
      </div>
    </details>
  );
}
