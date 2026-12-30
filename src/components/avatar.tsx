import Image from "next/image";
import { initials } from "@/lib/format";

const SIZES = {
  /** 32px: a table, the account button. */
  xs: { box: "size-8 text-2xs", corners: "rounded-lg" },
  /** 40px: a row of a list. */
  sm: { box: "size-10 text-note", corners: "rounded-xl" },
  /** 44px: a card about someone. */
  md: { box: "size-11 text-sm", corners: "rounded-xl" },
  /** 56px, 64px from sm: a page about someone. */
  lg: { box: "size-14 text-lg sm:size-16 sm:text-xl", corners: "rounded-panel" },
  /** The creator page: 64px on the narrowest phones, 80px on the others, 128px from sm. */
  hero: { box: "size-20 text-2xl max-xs:size-16 max-xs:text-xl sm:size-32 sm:text-title", corners: "rounded-photo" },
} as const;

export type AvatarSize = keyof typeof SIZES;

/** Size and corners alone, for a tile that shows something else in the avatar's place. */
export const avatarClass = (size: AvatarSize, round = false) => `shrink-0 ${SIZES[size].box} ${round ? "rounded-full" : SIZES[size].corners}`;

/**
 * Someone's picture, or their initials on lilac. A square with soft corners; `round` where it stands for the person
 * using the site. `className` is for layout only.
 */
export function Avatar({
  name,
  url,
  size = "md",
  round = false,
  creator = false,
  imageSize,
  className = "",
}: {
  name: string;
  url: string | null;
  size?: AvatarSize;
  round?: boolean;
  /** The creator on their own page: the corners follow the shape they picked in Look. */
  creator?: boolean;
  /** Loads GitHub pictures at this many pixels; only for sizes that don't change with the window. */
  imageSize?: number;
  className?: string;
}) {
  const classes = `${avatarClass(size, round)}${creator ? " creator-photo" : ""} ${className}`.trimEnd();
  if (url) {
    // Opt in at fixed-size call sites; other avatar sizes and external hosts keep their existing rendering.
    if (imageSize && /^https:\/\/avatars\.githubusercontent\.com\/u\/\d+(?:\?[^#]*)?$/.test(url)) {
      const source = new URL(url);
      source.search = "?v=4";
      return <Image src={source.toString()} alt="" width={imageSize} height={imageSize} className={`object-cover ${classes}`} />;
    }
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" className={`object-cover ${classes}`} />;
  }
  return (
    <span aria-hidden className={`inline-grid place-items-center bg-lilac font-bold tracking-heading text-ink ${classes}`}>
      {initials(name || "?")}
    </span>
  );
}
