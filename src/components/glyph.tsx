import * as fa from "@/lib/font-awesome";

// Keep the app's names stable, including the choices saved in creators' token-use lines.
const icons = {
  alert: fa.circleExclamation,
  "arrow-left": fa.arrowLeft,
  "arrow-right": fa.arrowRight,
  "arrow-up-right": fa.arrowRight,
  "at-sign": fa.at,
  award: fa.award,
  "badge-check": fa.circleCheck,
  bold: fa.bold,
  camera: fa.camera,
  card: fa.creditCard,
  chart: fa.chartColumn,
  check: fa.check,
  "chevron-down": fa.chevronDown,
  clock: fa.clock,
  code: fa.code,
  commit: fa.codeCommit,
  copy: fa.copy,
  cursor: fa.arrowPointer,
  "external-link": fa.arrowUpRightFromSquare,
  flag: fa.flag,
  folder: fa.folder,
  fork: fa.codeFork,
  goal: fa.bullseye,
  grid: fa.tableCellsLarge,
  heading: fa.heading,
  heart: fa.heart,
  home: fa.house,
  info: fa.circleInfo,
  issue: fa.circleDot,
  italic: fa.italic,
  link: fa.link,
  list: fa.listUl,
  "list-ordered": fa.listOl,
  lock: fa.lock,
  "log-out": fa.arrowRightFromBracket,
  menu: fa.bars,
  minus: fa.minus,
  moon: fa.moon,
  pencil: fa.pencil,
  pin: fa.thumbtack,
  plus: fa.plus,
  "pull-request": fa.codePullRequest,
  reply: fa.reply,
  search: fa.magnifyingGlass,
  sparkles: fa.wandMagicSparkles,
  spinner: fa.circleNotch,
  star: fa.star,
  sun: fa.sun,
  tag: fa.tag,
  text: fa.fileLines,
  token: fa.coins,
  trending: fa.arrowTrendUp,
  usdc: fa.dollarSign,
  user: fa.user,
  users: fa.userGroup,
  wallet: fa.wallet,
  website: fa.globe,
  x: fa.xmark,

  bluesky: fa.bluesky,
  discord: fa.discord,
  github: fa.github,
  hackernews: fa.hackerNews,
  linkedin: fa.linkedin,
  paypal: fa.paypal,
  reddit: fa.reddit,
  stripe: fa.stripeS,
  threads: fa.threads,
  "x-twitter": fa.xTwitter,
  youtube: fa.youtube,
};

export type SolidGlyphName = keyof typeof icons;

// These Free 7 paths extend beyond their nominal viewBox. Keep the full artwork inside the control.
const frames: Partial<Record<SolidGlyphName, string>> = {
  award: "0 -32 448 576",
  lock: "0 -32 384 544",
  pin: "0 0 384 544",
  discord: "-6 0 588 512",
};

/** Font Awesome Free. Fit the original aspect ratio inside the caller's square, in the surrounding text color. */
export function SolidGlyph({ name, className = "size-4" }: { name: SolidGlyphName; className?: string }) {
  const icon = icons[name];
  return (
    <svg
      viewBox={frames[name] ?? `0 0 ${icon.width} 512`}
      fill="currentColor"
      aria-hidden
      data-prefix={icon.prefix}
      data-icon={icon.name}
      className={className}
    >
      <path d={icon.path} transform={name === "arrow-up-right" ? fa.diagonal : undefined} />
    </svg>
  );
}

export function Spinner({ className = "size-4" }: { className?: string }) {
  return <SolidGlyph name="spinner" className={`inline-block ${className} shrink-0 motion-safe:animate-spin opacity-80`} />;
}

/** Font Awesome Free has no USDC logo. Its dollar sign is always paired with the payment method's name. */
export function PaymentMark({ method, className = "size-5" }: { method: "paypal" | "stripe" | "usdc"; className?: string }) {
  return <SolidGlyph name={method} className={className} />;
}
