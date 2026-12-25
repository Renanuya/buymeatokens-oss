"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { logout } from "@/app/actions/auth";
import { Avatar } from "@/components/avatar";
import { Glyph, SolidGlyph, type SolidGlyphName } from "@/components/glyph";
import { SocialIcon } from "@/components/social-icons";
import { forgetSignedIn } from "@/components/signed-in";
import { ThemePicker } from "@/components/theme-picker";
import { DISCORD_URL } from "@/lib/config";

function Item({ href, icon, children, onPick }: { href: string; icon: SolidGlyphName; children: ReactNode; onPick: () => void }) {
  return (
    <Link
      href={href}
      onClick={onPick}
      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink transition hover:bg-tile"
    >
      <SolidGlyph name={icon} className="size-4 text-ink/60" />
      {children}
    </Link>
  );
}

/**
 * The creator's avatar; discloses a small panel with their page, settings, the community Discord, the theme and log
 * out. `admin` adds the way into /admin; pass it only for admins (isAdmin).
 */
export function AccountMenu({
  name,
  username,
  avatarUrl,
  admin = false,
}: {
  name: string;
  username: string;
  avatarUrl: string | null;
  admin?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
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

  const close = () => setOpen(false);
  return (
    // Tabbing out of the panel closes it; a null relatedTarget (outside click, window blur) is left to the pointer handler.
    <div
      ref={root}
      onBlur={(e) => e.relatedTarget instanceof Node && !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
      className="relative"
    >
      <button
        ref={trigger}
        type="button"
        aria-label={`Account menu, ${name}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className={`flex items-center gap-2 rounded-full border bg-surface py-1 pl-1 pr-2.5 transition ${
          open ? "border-button-hover-edge" : "border-button-edge hover:border-button-hover-edge"
        }`}
      >
        <Avatar name={name} url={avatarUrl} className="size-8 rounded-full! text-[11px]" />
        <span className="hidden max-w-[9rem] truncate text-[13px] font-semibold sm:block lg:hidden xl:block">{name}</span>
        <Glyph name="chevron-down" strokeWidth={2} className={`size-3.5 text-muted transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>
      <div
        id={panelId}
        inert={!open}
        className={`absolute right-0 top-[calc(100%+8px)] z-30 w-64 origin-top-right rounded-2xl border border-line bg-raised p-1.5 shadow-[0_24px_50px_-20px_rgba(28,28,30,0.35)] transition duration-150 ${
          open ? "scale-100 opacity-100" : "pointer-events-none scale-95 opacity-0"
        }`}
      >
        <div className="flex items-center gap-3 px-3 pb-3 pt-2.5">
          <Avatar name={name} url={avatarUrl} className="size-9 text-xs" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{name}</p>
            <p className="truncate text-xs text-muted">/{username}</p>
          </div>
        </div>
        <div className="mx-1.5 h-px bg-line" />
        <div className="py-1">
          <Item href={`/${username}`} icon="arrow-up-right" onPick={close}>
            View my page
          </Item>
          <Item href="/dashboard/settings" icon="pencil" onPick={close}>
            Edit page
          </Item>
          <Item href="/dashboard/account" icon="user" onPick={close}>
            Account &amp; data
          </Item>
          <a
            href={DISCORD_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={close}
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink transition hover:bg-tile"
          >
            <SocialIcon network="discord" className="size-4 text-ink/60" />
            Community on Discord
          </a>
          {admin && (
            <Item href="/admin" icon="lock" onPick={close}>
              Admin
            </Item>
          )}
        </div>
        <div className="mx-1.5 h-px bg-line" />
        <div className="flex items-center justify-between py-1.5 pl-3 pr-1.5 text-sm font-medium">
          Theme <ThemePicker />
        </div>
        <div className="mx-1.5 h-px bg-line" />
        <form action={logout} onSubmit={forgetSignedIn} className="pt-1">
          <button
            type="submit"
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink transition hover:bg-tile"
          >
            <SolidGlyph name="log-out" className="size-4 text-ink/60" />
            Log out
          </button>
        </form>
      </div>
    </div>
  );
}
