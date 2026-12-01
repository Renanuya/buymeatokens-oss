"use client";

import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { logout } from "@/app/actions/auth";
import { Avatar } from "@/components/avatar";
import { SolidGlyph, type SolidGlyphName } from "@/components/glyph";
import { NavigationLink } from "@/components/navigation-link";
import { SocialIcon } from "@/components/social-icons";
import { forgetSignedIn } from "@/components/signed-in";
import { DISCORD_URL } from "@/lib/config";

function Item({ href, icon, children, onPick }: { href: string; icon: SolidGlyphName; children: ReactNode; onPick: () => void }) {
  return (
    <NavigationLink
      href={href}
      onClick={onPick}
      className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink transition hover:bg-paper"
      activeClassName="bg-lilac-soft"
    >
      <SolidGlyph name={icon} className="size-4 text-ink/60" />
      {children}
    </NavigationLink>
  );
}

/** The creator's avatar; opens a small menu with their page, settings, the community Discord and log out. */
export function AccountMenu({ name, username, avatarUrl, showAdmin = false }: { name: string; username: string; avatarUrl: string | null; showAdmin?: boolean }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };
  return (
    <div ref={root} className="relative" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <button
        ref={trigger}
        type="button"
        aria-label={`Account options for ${name}`}
        aria-controls={id}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`flex min-h-11 items-center gap-2 rounded-full border bg-white py-1 pl-1 pr-2.5 transition ${
          open ? "border-ink/30" : "border-line hover:border-ink/30"
        }`}
      >
        <Avatar name={name} url={avatarUrl} className="size-8 rounded-full! text-[11px]" />
        <span className="hidden max-w-[9rem] truncate text-sm font-semibold sm:block">{name}</span>
        <SolidGlyph name="chevron-down" className={`size-3.5 text-muted transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>
      <div
        id={id}
        hidden={!open}
        className="absolute right-0 top-[calc(100%+8px)] z-30 max-h-[calc(100dvh-196px)] w-[min(16rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-white p-1.5 shadow-[0_24px_50px_-20px_rgba(28,28,30,0.35)]"
      >
        <div className="flex items-center gap-3 px-3 pb-3 pt-2.5">
          <Avatar name={name} url={avatarUrl} className="size-9 text-xs" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{name}</p>
            <p className="truncate text-sm text-muted">/{username}</p>
          </div>
        </div>
        <div className="mx-1.5 h-px bg-line" />
        <nav aria-label="Account options" className="py-1">
          <Item href={`/${username}`} icon="arrow-up-right" onPick={close}>
            View my page
          </Item>
          <Item href="/dashboard/settings" icon="code" onPick={close}>
            Edit page
          </Item>
          {showAdmin && <Item href="/admin" icon="lock" onPick={close}>Admin</Item>}
          <Item href="/dashboard/account" icon="user" onPick={close}>
            Account &amp; data
          </Item>
          <a
            href={DISCORD_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={close}
            className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink transition hover:bg-paper"
          >
            <SocialIcon network="discord" className="size-4 text-ink/60" />
            Community on Discord
          </a>
        </nav>
        <div className="mx-1.5 h-px bg-line" />
        <form action={logout} onSubmit={forgetSignedIn} className="pt-1">
          <button
            type="submit"
            className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink transition hover:bg-paper"
          >
            <SolidGlyph name="log-out" className="size-4 text-ink/60" />
            Log out
          </button>
        </form>
      </div>
    </div>
  );
}
