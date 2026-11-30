"use client";

import { useEffect, useRef } from "react";
import { SolidGlyph } from "./glyph";

/**
 * The phone menu. A <details>, so it opens without JavaScript. With it, it also closes after a tap on a link
 * (links like /#faq stay on the same page, so nothing else would close it), a tap outside and Escape.
 */
export function MobileMenu({ links }: { links: { href: string; label: string }[] }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const close = () => menu.current?.removeAttribute("open");

  useEffect(() => {
    const onPointer = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !menu.current?.open) return;
      close();
      menu.current?.querySelector("summary")?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <details ref={menu} className="relative lg:hidden">
      <summary
        aria-label="Menu"
        className="grid size-11 cursor-pointer list-none place-items-center rounded-full transition hover:bg-lilac-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-iris [&::-webkit-details-marker]:hidden"
      >
        <SolidGlyph name="menu" className="size-5" />
      </summary>
      <nav aria-label="Site navigation" className="absolute right-0 top-[calc(100%+8px)] z-20 max-h-[calc(100dvh-104px)] w-[min(18rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-white p-2 shadow-xl shadow-black/5">
        {links.map((link) => (
          <a key={link.href + link.label} href={link.href} onClick={close} className="flex min-h-11 items-center rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-paper focus-visible:outline-2 focus-visible:outline-iris">
            {link.label}
          </a>
        ))}
      </nav>
    </details>
  );
}
