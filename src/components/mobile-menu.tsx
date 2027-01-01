"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { useT } from "#language";
import { MenuIcon } from "./icons";
import { currentPage } from "./site-nav";
import { ThemePicker } from "./theme-picker";
import { MENU, MenuControl, MenuLine, MenuLink } from "./ui/menu";

/**
 * The phone menu. A <details>, so it opens without JavaScript. With it, it also closes after a tap on a link
 * (links like /#faq stay on the same page), a tap or focus outside and Escape. A link's
 * `className` is for the widths where the header shows the same link beside the menu.
 */
export function MobileMenu({ links }: { links: { href: string; label: string; className?: string }[] }) {
  const t = useT();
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
        aria-label={t("Menu")}
        className="grid size-11 cursor-pointer list-none place-items-center rounded-full big-text:size-9 [&::-webkit-details-marker]:hidden"
      >
        <MenuIcon />
      </summary>
      {/* The header is the containing block. Leave room below it even with large text or a landscape phone. */}
      <div className={`absolute right-6 top-full z-20 mt-1 max-h-[calc(100dvh-100%-1rem)] w-56 max-w-[calc(100%-3rem)] overflow-y-auto overscroll-contain sm:right-10 wide-short:grid wide-short:w-80 wide-short:grid-cols-2 big-text:right-2 big-text:max-w-[calc(100%-1rem)] ${MENU}`}>
        {links.map((link) => (
          <MenuLink key={link.href + link.label} href={link.href} onClick={close} aria-current={currentPage(pathname, link.href)} className={link.className}>
            {link.label}
          </MenuLink>
        ))}
        <MenuLine />
        <MenuControl label={t("Theme")}><ThemePicker /></MenuControl>
      </div>
    </details>
  );
}
