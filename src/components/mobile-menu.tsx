"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { SolidGlyph } from "./glyph";
import { NavigationLink } from "./navigation-link";

/**
 * The phone menu. A <details>, so it opens without JavaScript. With it, it also closes after a tap on a link
 * (links like /#faq stay on the same page, so nothing else would close it), a tap outside and Escape.
 */
export function MobileMenu({ links }: { links: { href: string; label: string }[] }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const close = () => menu.current?.removeAttribute("open");
  const pathname = usePathname();

  useEffect(() => close(), [pathname]);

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
    window.addEventListener("blur", close);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("blur", close);
    };
  }, []);

  return (
    <details ref={menu} className="relative lg:hidden" onBlur={(event) => {
      // WebKit may blur the summary to no element on link mousedown. Closing then
      // hides the link before mouseup/click, so navigation never happens. Outside
      // pointers/window blur are handled above; Tab to another element still closes.
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close();
    }}>
      <summary
        aria-label="Menu"
        className="grid size-11 cursor-pointer list-none place-items-center rounded-full transition hover:bg-lilac-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-iris [&::-webkit-details-marker]:hidden"
      >
        <SolidGlyph name="menu" className="size-5" />
      </summary>
      <nav aria-label="Site navigation" className="absolute right-0 top-[calc(100%+8px)] z-20 max-h-[calc(100dvh-104px)] w-[min(18rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-white p-2 shadow-xl shadow-black/5">
        {links.map((link) => (
          <NavigationLink key={link.href + link.label} href={link.href} onClick={() => {
            close();
            menu.current?.querySelector("summary")?.focus();
          }} className="flex min-h-11 items-center rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-paper aria-[current=page]:bg-lilac-soft aria-[current=page]:text-iris-ink focus-visible:outline-2 focus-visible:outline-iris">
            {link.label}
          </NavigationLink>
        ))}
      </nav>
    </details>
  );
}
