"use client";

import { useEffect, useId, useRef, useState } from "react";
import { logout } from "@/app/actions/auth";
import { Avatar } from "@/components/avatar";
import { SolidGlyph } from "@/components/glyph";
import { forgetSignedIn } from "@/components/signed-in";
import { ThemePicker } from "@/components/theme-picker";
import { MENU, MenuControl, MenuLine, MenuLink, MenuSubmit } from "@/components/ui/menu";
import { DISCORD_URL } from "@/lib/config";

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
        className={`flex h-10 items-center gap-2 rounded-full border bg-surface pl-1 pr-3 transition ${
          open ? "border-button-hover-edge" : "border-button-edge hover:border-button-hover-edge"
        }`}
      >
        <Avatar name={name} url={avatarUrl} size="xs" round />
        <span className="hidden max-w-[9rem] truncate text-note font-semibold sm:block lg:hidden xl:block">{name}</span>
        <SolidGlyph name="chevron-down" className={`size-3 text-muted transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>
      <div
        id={panelId}
        inert={!open}
        className={`absolute right-0 top-[calc(100%+8px)] z-30 w-64 origin-top-right transition duration-150 ${MENU} ${
          open ? "scale-100 opacity-100" : "pointer-events-none scale-95 opacity-0"
        }`}
      >
        <div className="flex items-center gap-3 px-3 pb-3 pt-2.5">
          <Avatar name={name} url={avatarUrl} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{name}</p>
            <p className="truncate text-xs text-muted">/{username}</p>
          </div>
        </div>
        <MenuLine />
        <MenuLink href={`/${username}`} icon="arrow-up-right" onClick={close}>View my page</MenuLink>
        <MenuLink href="/dashboard/settings" icon="pencil" onClick={close}>Edit page</MenuLink>
        <MenuLink href="/dashboard/account" icon="user" onClick={close}>Account &amp; data</MenuLink>
        <MenuLink href={DISCORD_URL} target="_blank" rel="noopener noreferrer" icon="discord" onClick={close}>Community on Discord</MenuLink>
        {admin && <MenuLink href="/admin" icon="lock" onClick={close}>Admin</MenuLink>}
        <MenuLine />
        <MenuControl label="Theme"><ThemePicker /></MenuControl>
        <MenuLine />
        <form action={logout} onSubmit={forgetSignedIn}><MenuSubmit icon="log-out">Log out</MenuSubmit></form>
      </div>
    </div>
  );
}
