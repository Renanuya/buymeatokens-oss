// Stops new hand-written styles where the site has a shared component or token (docs/design-system.md).
//
//   npm run check:ui                  compare the code with scripts/ui-baseline.json (what CI runs)
//   npm run check:ui -- --update      record fewer uses; refuses if any count went up
//   npm run check:ui -- --update --allow-increase   record more uses too: the first run, a moved file, an agreed exception
//   npm run check:ui -- --summary     totals per rule, as a Markdown table
//
// The baseline holds the uses that were there before the check, per file and per rule. A count may only go down.
// In CSS files it looks at colours, sizes, corners, shadows and letter spacing; src/app/theme.css, where the colours are
// written, is left out. Not checked: layout values such as w-[…] and grid-cols-[…].
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BASELINE = "scripts/ui-baseline.json";
const GUIDE = "docs/design-system.md";
const COMMAND = "npm run check:ui --";
const EXTENSIONS = new Set([".css", ".js", ".jsx", ".ts", ".tsx"]);
/** Where the colours are written. */
const THEME = "src/app/theme.css";
/** The same colours for code that can't read CSS, and the coin's. */
const PALETTES = new Set(["src/lib/palette.ts", "src/lib/coin.ts"]);
/** The shared components are the one place that writes buttons, pills and cards by hand. */
const SHARED = "src/components/ui/";

export const RULES = {
  "button-override": {
    what: "a shared button class with its own height, padding or font size",
    instead: 'use <Button look="…" size="xs | sm | md | lg | xl">, or add btn-xs … btn-xl and drop the h-*, p-* and text-* classes',
  },
  "raw-button": {
    what: `a <button> outside ${SHARED}`,
    instead: "use <Button>, <IconButton>, <CopyButton>, <Switch>, <Segmented>, <SwatchPicker>, <Chip> or <TextButton> from src/components/ui/, or <SubmitButton> in a form",
  },
  "hand-written-pill": {
    what: "a pill button written out by hand",
    instead: 'use <Button look="secondary" size="sm"> (with href for a link); the looks are primary, brand, secondary, ghost and danger. For a small suggestion, use <Chip>; for a choice between a few options, <Segmented>, or <TabLinks> when they are links',
  },
  "hand-written-card": {
    what: "the card recipe (rounded, border, border-line, bg-surface) written out by hand",
    instead: "use <Card> from src/components/ui/card.tsx, or the .card class; .form-card for a form's shell, .dialog-card for a dialog",
  },
  "arbitrary-text-size": {
    what: "a font size written by hand",
    instead: "use text-2xs (11px), text-xs (12), text-note (13), text-sm (14), text-lead (15), text-base (16), text-lg (18) or text-title (28); for a title, <PageTitle>, <CompactTitle> or <Heading>",
  },
  "arbitrary-color": {
    what: "a colour written by hand",
    instead: "use a colour token from src/app/theme.css, such as text-ink, text-muted, bg-surface, border-line or bg-primary; in code that can't read CSS, src/lib/palette.ts",
  },
  "palette-color": {
    what: "a colour from Tailwind's own palette, which doesn't follow the dark theme",
    instead: "use a token from src/app/theme.css: danger-*, success-*, warning-*, or <Status> (bg-dot-on, -warning, -off) for a dot",
  },
  "faded-color": {
    what: "white, black or a token with an opacity of its own",
    instead: "use the token for that role: text-prose or text-muted for softer text, bg-tile for a quiet box, border-line for a hairline. In a card that is dark in both themes (<Card tone=\"night\">) the same tokens take their dark values",
  },
  "off-scale": {
    what: "a Tailwind step that isn't one of the site's",
    instead: "use the steps in docs/design-system.md: text-xl, text-2xl, text-title, text-4xl, text-5xl, text-heading or text-display; rounded-lg, -xl, -panel, -dialog or -full; shadow-raised, -card, -menu or -dialog; tracking-heading",
  },
  "icon-size": {
    what: "an icon that isn't 12, 16 or 20px",
    instead: "use size-3 beside text of up to 14px that it belongs to (a badge, a pill, an arrow after a label), size-4 in buttons, fields and rows, or size-5 in a large <IconTile>",
  },
  "arbitrary-radius": {
    what: "a corner radius written by hand",
    instead: "use rounded-lg (8px), rounded-xl (12), rounded-panel (16, a card), rounded-dialog (20) or rounded-full",
  },
  "arbitrary-shadow": {
    what: "a shadow written by hand",
    instead: "use shadow-raised (a small lifted piece), shadow-card, shadow-menu or shadow-dialog, or leave the shadow out",
  },
  "arbitrary-tracking": {
    what: "letter spacing written by hand",
    instead: "use tracking-heading for headings; body text needs none",
  },
  "arbitrary-z-index": { what: "a z-index in brackets", instead: "use z-10, z-20, z-30, z-40 or z-50" },
  "arbitrary-easing": { what: "an easing curve in brackets", instead: "use ease-out or ease-in-out" },
};

const LOOKS = ["arbitrary-text-size", "arbitrary-color", "palette-color", "faded-color", "off-scale", "icon-size", "arbitrary-radius", "arbitrary-shadow", "arbitrary-tracking"];

/**
 * Uses that are right as they are. `value` limits an entry to one class (without its variants), or one <tag>; `count`
 * to that many per file, so one more still counts.
 */
export const ALLOWED = [
  { file: "src/app/globals.css", rules: ["arbitrary-color"], count: 18, reason: "the shadows' tint, the foil of the two earned badges, and black on white for printing" },
  { file: "src/app/globals.css", rules: ["arbitrary-shadow"], value: /^box-shadow: 0 2px 10px color-mix/, reason: "the foil of the contributor badge" },
  { file: "src/app/globals.css", rules: ["arbitrary-text-size"], value: "font-size: max(16px, 1em)", reason: "phones zoom into a field with smaller text" },
  { file: "src/components/legal-document.module.css", rules: ["arbitrary-color"], value: "color: #000", reason: "black on white for printing" },
  { file: "src/components/flippable-token.module.css", rules: LOOKS, reason: "the coin people flip is a drawing" },
  { file: "src/app/ataturk/tribute.module.css", rules: LOOKS, reason: "that page is an artwork of its own" },
  { file: "src/lib/badge-options.ts", rules: ["arbitrary-color"], value: /^#(66666b|eef0fe)$/, reason: "slate and mist, two colours that only README badges have" },
  { file: "src/components/readme-preview.tsx", rules: ["arbitrary-color"], reason: "shows GitHub's own colours" },
  { file: "src/app/dashboard/analytics/share-links.tsx", rules: ["arbitrary-color"], value: "text-[#5865f2]", reason: "Discord's brand colour" },
  { file: "src/app/dashboard/analytics/share-links.tsx", rules: ["arbitrary-color"], value: "text-[#ff0000]", reason: "YouTube's brand colour" },
  { file: "src/app/[username]/usdc-pay.tsx", rules: ["arbitrary-color"], value: "bg-[#0052ff]", reason: "Base's brand colour" },
  { file: "src/components/icons.tsx", rules: ["arbitrary-radius"], value: "rounded-[0.16em]", reason: "part of an icon that scales with its text" },
  { file: "src/components/icons.tsx", rules: ["icon-size"], value: /size-\[\d+%\]$/, reason: "the icon inside an icon takes its share of it" },
  { file: "src/components/logo.tsx", rules: ["arbitrary-text-size"], value: "text-[17px]", reason: "the name in the logo keeps its proportion to the coin" },
  { file: "src/app/dashboard/night-chart.tsx", rules: ["off-scale"], value: "rounded-sm", reason: "the bars of a chart" },
  { file: "src/app/admin/spark-bars.tsx", rules: ["off-scale"], value: "rounded-sm", reason: "the bars of a chart" },
  { file: "src/components/show-hn-chart.tsx", rules: ["off-scale"], value: /^rounded-(t-)?sm$/, reason: "the bars of a chart, and their key" },
  { file: "src/components/demo-support-card.tsx", rules: ["arbitrary-shadow"], value: /^drop-shadow-\[/, reason: "follows the outline of the drawn cursor and coins" },
  { file: "src/components/demo-support-card.tsx", rules: ["faded-color", "icon-size"], value: /^(bg-focus\/40|<SolidGlyph> with size-6)$/, reason: "the drawn cursor and the ring of its click" },
  { file: "src/components/submit-button.tsx", rules: ["raw-button"], reason: "the shared submit button itself" },
  { file: "src/components/start-cta.tsx", rules: ["hand-written-pill"], reason: "the dashed free spot in the homepage's row of pictures" },
  { file: "src/app/dashboard/account-menu.tsx", rules: ["hand-written-pill"], reason: "the picture and name that open the account menu" },
  { file: "src/components/creator-page.tsx", rules: ["arbitrary-text-size"], value: "text-[clamp(2rem,3vw,3rem)]", reason: "a creator's name can be long" },
  { file: "src/app/dashboard/settings/page-editor.tsx", rules: ["arbitrary-text-size"], value: "text-[clamp(2rem,3vw,3rem)]", reason: "a creator's name can be long" },
  { file: "src/components/flippable-token.tsx", rules: ["raw-button"], reason: "the coin people flip, not a normal button" },
  { file: "src/app/dashboard/analytics/visits-card.tsx", rules: ["raw-button"], reason: "the bars of a chart" },
  { file: "src/app/[username]/support-form.tsx", rules: ["raw-button"], value: "<button>", count: 1, reason: "the amount tiles" },
  { file: "src/components/demo-support-card.tsx", rules: ["raw-button"], value: "<button>", count: 2, reason: "the amount tiles and payment methods" },
  { file: "src/components/profile-fields/goal-field.tsx", rules: ["raw-button"], value: "<button>", count: 2, reason: "the goal tiles" },
  { file: "src/app/dashboard/account-menu.tsx", rules: ["raw-button"], value: "<button>", count: 1, reason: "the picture and name that open the account menu" },
  { file: "src/app/dashboard/earnings-card.tsx", rules: ["raw-button"], value: "<button>", count: 2, reason: "the period picker, which takes its look from ui/tab-links, and the bars of a chart" },
  { file: "src/app/admin/numbers-card.tsx", rules: ["raw-button"], value: "<button>", count: 1, reason: "the bars of a chart" },
  { file: "src/components/readme-tools.tsx", rules: ["raw-button"], value: "<button>", count: 1, reason: "tabs that switch a panel in place, with the look of ui/tab-links" },
  { file: "src/app/dashboard/settings/page-editor.tsx", rules: ["raw-button"], value: "<button>", count: 1, reason: "an empty part, which opens its editor" },
  { file: "src/app/dashboard/settings/settings-list.tsx", rules: ["raw-button"], value: "<button>", count: 1, reason: "a whole row that opens a section" },
  { file: "src/app/onboarding/step-forms.tsx", rules: ["raw-button"], value: "<button>", count: 2, reason: "the hidden button for Enter, and a row that opens" },
  { file: "src/components/consent-fields.tsx", rules: ["raw-button"], value: "<button>", count: 1, reason: "the \"Read and accept\" rows" },
];

/** A filter for one file's uses: false for the ones ALLOWED covers. */
function notAllowed(file) {
  const matches = (pattern, text) => (pattern instanceof RegExp ? pattern.test(text) : pattern === text);
  const entries = ALLOWED.filter((entry) => matches(entry.file, file)).map((entry) => ({ ...entry, left: entry.count ?? Infinity }));
  return (use) => {
    const entry = entries.find(({ rules, value, left }) => left > 0 && rules.includes(use.rule) && (value === undefined || matches(value, use.value)));
    if (entry) entry.left--;
    return !entry;
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Reading a file. TypeScript 7 has no parser that runs inside Node (its API starts the native compiler), so this
// follows just enough syntax to tell strings, templates, comments, regular expressions and JSX apart.

const WORD = /[\p{ID_Continue}$]+/uy;
const JSX_TAG = /<(?:>|[\p{ID_Start}_$][\p{ID_Continue}$.:-]*(?=[\s/><]))/uy;
const JSX_NAME = /[\p{ID_Continue}$.:-]+/uy;
const GENERIC = /<(?:const\s+)?[\p{ID_Continue}$]+(?:\s*[,=]|\s+extends\s)/uy;
const GENERIC_CALL = /<(?:const\s+)?[\p{ID_Continue}$]+>\(/uy;
// After these words a "/" starts a regular expression and a "<" an element.
const BEFORE_VALUE = new Set("return typeof case do else in of instanceof new void delete throw yield await default".split(" "));

/**
 * Every string and JSX element in the source. A template and the strings inside its `${}` are one string with several
 * pieces, because together they make one class list. `tag` and `attribute` say which JSX attribute a string is in.
 */
export function readSource(source, jsx = true) {
  const strings = [];
  const elements = [];
  let i = 0;
  let group = null;
  let attribute = null;

  const lineAt = (offset) => source.slice(0, offset).split("\n").length;
  function fail(what, at = i) {
    throw Object.assign(new Error(what), { line: lineAt(at) });
  }
  function take(pattern) {
    pattern.lastIndex = i;
    const found = pattern.exec(source)?.[0];
    if (found) i += found.length;
    return found;
  }
  function looksLike(pattern) {
    pattern.lastIndex = i;
    return pattern.test(source);
  }
  /** `<T,>(x) =>`, `<T extends X>(x) =>` and `<T>(x) =>` start a generic function or its type, not an element. */
  function isGeneric() {
    if (looksLike(GENERIC)) return true;
    if (!looksLike(GENERIC_CALL)) return false;
    let at = source.indexOf("(", i);
    for (let depth = 0; at < source.length; at++) {
      if (source[at] === "(") depth++;
      else if (source[at] === ")" && !--depth) break;
    }
    return /^\)\s*(=>|:)/.test(source.slice(at, at + 200));
  }
  function addPiece(start, end) {
    const piece = { text: source.slice(start, end), offset: start };
    if (group) group.pieces.push(piece);
    else strings.push({ ...attribute, pieces: [piece] });
  }
  function skipComment() {
    const line = source.startsWith("//", i);
    if (!line && !source.startsWith("/*", i)) return false;
    const end = source.indexOf(line ? "\n" : "*/", i + 2);
    if (end < 0 && !line) fail("a comment that never ends");
    i = end < 0 ? source.length : line ? end : end + 2;
    return true;
  }
  function skipSpace() {
    while (i < source.length && (/\s/.test(source[i]) ? ++i : skipComment()));
  }
  function quoted(inJsx) {
    const start = i++;
    while (source[i] !== source[start]) {
      if (i >= source.length || (!inJsx && source[i] === "\n")) fail("a string that never ends", start);
      i += source[i] === "\\" && !inJsx ? 2 : 1;
    }
    addPiece(start + 1, i++);
  }
  function template() {
    const start = i++;
    const outer = group;
    if (!group) strings.push((group = { ...attribute, pieces: [] }));
    let piece = i;
    while (source[i] !== "`") {
      if (i >= source.length) fail("a template that never ends", start);
      if (source.startsWith("${", i)) {
        addPiece(piece, i);
        i += 2;
        code(true);
        piece = i;
      } else i += source[i] === "\\" ? 2 : 1;
    }
    addPiece(piece, i++);
    group = outer;
  }
  function regex() {
    const start = i++;
    for (let inClass = false; inClass || source[i] !== "/"; i++) {
      if (i >= source.length || source[i] === "\n") fail("a regular expression that never ends", start);
      if (source[i] === "\\") i++;
      else if (source[i] === "[") inClass = true;
      else if (source[i] === "]") inClass = false;
    }
    i++;
  }
  /** Code up to the "}" that closes it, or to the end of the file. */
  function code(closes) {
    const start = i;
    let afterValue = false;
    while (i < source.length) {
      const c = source[i];
      if (/\s/.test(c)) i++;
      else if (c === "}") {
        if (!closes) fail('a "}" too many');
        i++;
        return;
      } else if (c === "{") {
        i++;
        code(true);
        afterValue = true;
      } else if (c === '"' || c === "'") {
        quoted(false);
        afterValue = true;
      } else if (c === "`") {
        template();
        afterValue = true;
      } else if (skipComment()) continue;
      else if (c === "/" && !afterValue) {
        regex();
        afterValue = true;
      } else if (c === "<" && jsx && !afterValue && looksLike(JSX_TAG) && !isGeneric()) {
        element();
        afterValue = true;
      } else {
        const property = source[i - 1] === ".";
        const word = take(WORD);
        if (word) afterValue = property || !BEFORE_VALUE.has(word);
        else {
          // "x!" and "x++" are still the value x.
          if (!(afterValue && (c === "!" || source.startsWith("++", i - 1) || source.startsWith("--", i - 1)))) afterValue = c === ")" || c === "]";
          i++;
        }
      }
    }
    if (closes) fail('a "{" that never closes', start);
  }
  function element() {
    const start = i;
    const outer = { group, attribute };
    group = attribute = null;
    const tag = take(JSX_TAG).slice(1);
    if (tag === ">") children(start);
    else {
      elements.push({ tag, offset: start });
      if (source[i] === "<") typeArguments();
      for (;;) {
        skipSpace();
        if (source.startsWith("/>", i)) {
          i += 2;
          break;
        }
        if (source[i] === ">") {
          i++;
          children(start);
          break;
        }
        if (source[i] === "{") {
          i++;
          code(true);
          continue;
        }
        const name = take(JSX_NAME);
        if (!name) fail(`a <${tag}> that can't be read`, start);
        skipSpace();
        if (source[i] !== "=") continue;
        i++;
        skipSpace();
        attribute = { tag, attribute: name };
        if (source[i] === "{") {
          i++;
          code(true);
        } else if (source[i] === "<") element();
        else if (source[i] === '"' || source[i] === "'") quoted(true);
        else fail(`a <${tag}> that can't be read`, start);
        attribute = null;
      }
    }
    ({ group, attribute } = outer);
  }
  function typeArguments() {
    let depth = 0;
    do {
      if (i >= source.length) fail("type arguments that never end");
      if (source[i] === "<") depth++;
      else if (source[i] === ">" && source[i - 1] !== "=") depth--;
      i++;
    } while (depth);
  }
  function children(start) {
    while (i < source.length) {
      if (source.startsWith("</", i)) {
        i = source.indexOf(">", i) + 1;
        if (!i) break;
        return;
      }
      if (source[i] === "{") {
        i++;
        code(true);
      } else if (source[i] === "<") {
        if (!looksLike(JSX_TAG)) fail('a "<" in text');
        element();
      } else i++;
    }
    i = source.length;
    fail("an element that never closes", start);
  }

  code(false);
  return { strings, elements };
}

// ---------------------------------------------------------------------------------------------------------------------
// The rules

/** `sm:hover:!px-4` is `px-4`. Reads from the right, because a variant can hold brackets and colons of its own. */
function withoutVariants(name) {
  let depth = 0;
  for (let at = name.length - 1; at >= 0; at--) {
    if ("])".includes(name[at])) depth++;
    else if ("[(".includes(name[at])) depth--;
    else if (name[at] === ":" && depth <= 0) {
      name = name.slice(at + 1);
      break;
    }
  }
  return name.replace(/^!|!$/g, "");
}

const SHARED_BUTTON = /^btn-(dark|iris|line|ghost|danger)$/;
const BUTTON_SIZE = /^((min-)?h|size|p[xytrblse]?)-|^text-(\d?xs|sm|base|lg|\d?xl|note|lead|title)(\/|$)/;
const PALETTE =
  /^(?!\[).*?-(red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone|mauve|olive|mist|taupe)-(50|[1-9]00|950)(?![\w-])/;
/** White, black, or one of our tokens at another strength. The ring around a focused field and a dialog's backdrop are part of the system. */
const COLORED = String.raw`^(bg|text|border(-[trblxyse])?|ring|inset-ring|outline|fill|stroke|from|via|to|divide|decoration|caret|accent|placeholder|shadow)-`;
const FADED = new RegExp(String.raw`${COLORED}((white|black)(/|$)|(?!(focus/15|scrim/45)$|(\d?xs|sm|base|lg|\d?xl|note|lead|title|heading|display)/)[a-z-]+/[\d[(])`);
const OFF_SCALE = /^(text-[36789]xl(\/|$)|rounded(-(s|e|t|r|b|l|ss|se|ee|es|tl|tr|br|bl))?-(xs|sm|md|2xl|3xl|4xl)$|(inset-|drop-)?shadow-(2xs|xs|sm|md|lg|xl|2xl)$|tracking-(tighter|tight|wide|wider|widest)$)/;
/** These are plain words too, so they only count in a className. */
const BARE_STEP = /^(rounded|shadow|drop-shadow)$/;
const ICONS = /^(SolidGlyph|ArrowUpRight|GitHubIcon|LinkIcon|MenuIcon|SocialIcon|PaymentMark|Spinner)$/;
const COLOR = /#[\da-f]{3,8}(?![\w-])|(?<![\w-])(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark)\(|var\(--color-/i;
/** A colour in any string: an email, a badge, a link preview. Six digits, so an issue number isn't one. */
const HEX = /#[\da-f]{6}(?![\w-])/i;
const CSS_COLOR = /#[\da-f]{3,8}(?![\w-])|(?<![\w-])(rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/i;
const ONLY_COLOR = /^(color:|#|(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark)\(|var\(--color-)/i;
/** `[font-size:13px]` and friends: the same values by a longer road. */
const PROPERTIES = {
  "font-size": "arbitrary-text-size",
  "border-radius": "arbitrary-radius",
  "box-shadow": "arbitrary-shadow",
  "letter-spacing": "arbitrary-tracking",
  "z-index": "arbitrary-z-index",
  "transition-timing-function": "arbitrary-easing",
};

function arbitraryRule(name) {
  const property = /^\[([a-z-]+):(.*)\]$/.exec(name);
  if (property?.[1].startsWith("mask")) return null;
  if (property) return PROPERTIES[property[1]] ?? (COLOR.test(property[2]) ? "arbitrary-color" : null);
  const [, utility, value] = /^-?([a-z][a-z-]*)-\[(.+)\]/.exec(name) ?? [];
  // The text of a ::before, and masks, where a colour only means "show this part".
  if (!utility || /^(content|mask)/.test(utility)) return null;
  if (/^((drop|inset|text)-)?shadow$/.test(utility)) return ONLY_COLOR.test(value) ? "arbitrary-color" : "arbitrary-shadow";
  if (COLOR.test(value)) return "arbitrary-color";
  if (utility === "text") return "arbitrary-text-size";
  if (/^rounded(-[a-z]+)?$/.test(utility)) return "arbitrary-radius";
  return { tracking: "arbitrary-tracking", z: "arbitrary-z-index", ease: "arbitrary-easing" }[utility] ?? null;
}

function isPill(string, names) {
  if (string.attribute !== "className" || !/^(button|a|Link|summary|SubmitButton)$/.test(string.tag)) return false;
  const has = (pattern) => names.some((name) => pattern.test(name));
  return has(/^rounded-full$/) && (has(/^px-/) || (has(/^pl-/) && has(/^pr-/))) && has(/^(bg-|border$)/) && !has(SHARED_BUTTON);
}

/** The recipe has to be in one piece: a border that is only `line` while something is off is a control, not a card. */
function isCard(classes) {
  const plain = new Set(classes.map(({ raw }) => raw));
  return (
    ["border", "border-line", "bg-surface"].every((name) => plain.has(name)) &&
    [...plain].some((name) => /^rounded-(2xl|panel|dialog)$/.test(name) || Number(/^rounded-\[(\d+)px\]$/.exec(name)?.[1]) >= 16)
  );
}

/** The same values in a CSS file. The names defined with `--` there are the system itself, so only their colours count. */
function cssUses(source) {
  const uses = [];
  const css = source.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "));
  const written = /\d(px|rem)\b/;
  for (const match of css.matchAll(/(?<=[{;\s])(-{0,2}[a-z][a-z0-9-]*)\s*:\s*([^;{}]+)(?=[;}])/g)) {
    const [, property, value] = match;
    const rule = CSS_COLOR.test(value) ? "arbitrary-color"
      : property === "font-size" && written.test(value) ? "arbitrary-text-size"
      : /^border(-[a-z-]+)?-radius$/.test(property) && written.test(value) ? "arbitrary-radius"
      : /^(box|text)-shadow$/.test(property) && !/^(var\(|none|inherit)/.test(value) ? "arbitrary-shadow"
      : property === "letter-spacing" && !/^(var\(|normal|0|inherit)/.test(value) ? "arbitrary-tracking"
      : null;
    if (rule) uses.push({ rule, offset: match.index, value: `${property}: ${value.replace(/\s+/g, " ").trim()}` });
  }
  return uses;
}

/** Every use in one file, in reading order: `{ rule, line, value }`. Throws, with a `line`, if it can't be followed. */
export function uiUses(source, file = "src/file.tsx") {
  source = source.replace(/\r\n?/g, "\n");
  file = file.replaceAll("\\", "/");
  if (file === THEME) return [];
  if (file.endsWith(".css")) return report(source, file, cssUses(source));
  const shared = file.startsWith(SHARED);
  const uses = [];
  const add = (rule, offset, value) => uses.push({ rule, offset, value });

  const { strings, elements } = readSource(source, !file.endsWith(".ts"));
  for (const { tag, offset } of elements) if (tag === "button" && !shared) add("raw-button", offset, "<button>");
  for (const string of strings) {
    const pieces = string.pieces.map(({ text, offset }) =>
      [...text.matchAll(/[^\s"'`]+/g)].map((match) => ({ raw: match[0], name: withoutVariants(match[0]), offset: offset + match.index })),
    );
    const classes = pieces.flat();
    if (!classes.length) continue;
    for (const { name, offset } of classes) {
      const rule = PALETTE.test(name) ? "palette-color" : FADED.test(name) ? "faded-color" : OFF_SCALE.test(name) || (string.attribute === "className" && BARE_STEP.test(name)) ? "off-scale" : arbitraryRule(name) ?? (HEX.test(name) && !PALETTES.has(file) ? "arbitrary-color" : null);
      if (rule) add(rule, offset, name);
      if (ICONS.test(string.tag) && string.attribute === "className" && /^(size|h|w)-/.test(name) && !/^size-[345]$/.test(name)) add("icon-size", offset, `<${string.tag}> with ${name}`);
    }
    const button = classes.find(({ name }) => SHARED_BUTTON.test(name));
    const sizes = classes.filter(({ name }) => BUTTON_SIZE.test(name) || arbitraryRule(name) === "arbitrary-text-size");
    if (button && sizes.length) add("button-override", button.offset, `${button.name} with ${[...new Set(sizes.map(({ raw }) => raw))].join(" ")}`);
    if (shared) continue;
    if (isPill(string, classes.map(({ name }) => name))) add("hand-written-pill", classes[0].offset, `<${string.tag}> with rounded-full`);
    for (const piece of pieces) if (isCard(piece)) add("hand-written-card", piece[0].offset, piece.find(({ raw }) => raw.startsWith("rounded-")).raw);
  }

  return report(source, file, uses);
}

/** Leaves the allowed ones out and turns places into line numbers. */
function report(source, file, uses) {
  const starts = [0];
  for (let at = source.indexOf("\n"); at >= 0; at = source.indexOf("\n", at + 1)) starts.push(at + 1);
  return uses
    .filter(notAllowed(file))
    .sort((a, b) => a.offset - b.offset)
    .map(({ rule, offset, value }) => ({ rule, line: starts.findLastIndex((start) => start <= offset) + 1, value }));
}

// ---------------------------------------------------------------------------------------------------------------------
// The tree, the baseline and the comparison

// Plain character order: localeCompare depends on the computer's language.
const byName = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** Uses per file (paths with "/" on every system), and files that couldn't be read. Only `src` is ever opened. */
export function scanUi(root = ROOT) {
  const files = new Map();
  const problems = [];
  function visit(directory) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) visit(path);
      else if (entry.isFile() && EXTENSIONS.has(extname(entry.name)) && !entry.name.startsWith(".")) {
        const file = relative(root, path).replaceAll("\\", "/");
        try {
          const uses = uiUses(readFileSync(path, "utf8"), file);
          if (uses.length) files.set(file, uses);
        } catch (error) {
          if (!error.line) throw error;
          problems.push(`${file}:${error.line}: found ${error.message}. If the file compiles, scripts/check-ui.mjs is wrong: please open an issue.`);
        }
      }
    }
  }
  visit(join(root, "src"));
  return { files, problems };
}

function countUses(files) {
  const counts = {};
  for (const [file, uses] of files) {
    counts[file] = {};
    for (const { rule } of uses) counts[file][rule] = (counts[file][rule] ?? 0) + 1;
  }
  return counts;
}

/** One line per file, sorted, so two pull requests only conflict when they change the same file. */
export function formatBaseline(counts) {
  const lines = Object.keys(counts).sort(byName).map((file) => {
    const rules = Object.keys(counts[file]).sort(byName).map((rule) => `${JSON.stringify(rule)}: ${counts[file][rule]}`);
    return `  ${JSON.stringify(file)}: { ${rules.join(", ")} }`;
  });
  return lines.length ? `{\n${lines.join(",\n")}\n}\n` : "{}\n";
}

export function compareCounts(baseline, counts) {
  const rises = [];
  const falls = [];
  for (const file of [...new Set([...Object.keys(baseline), ...Object.keys(counts)])].sort(byName)) {
    for (const rule of [...new Set([...Object.keys(baseline[file] ?? {}), ...Object.keys(counts[file] ?? {})])].sort(byName)) {
      const before = baseline[file]?.[rule] ?? 0;
      const now = counts[file]?.[rule] ?? 0;
      if (now > before) rises.push({ file, rule, before, now });
      if (now < before) falls.push({ file, rule, before, now });
    }
  }
  return { rises, falls };
}

function readBaseline(path) {
  if (!existsSync(path)) return null;
  try {
    const baseline = JSON.parse(readFileSync(path, "utf8"));
    const valid = (value) => value && typeof value === "object" && !Array.isArray(value);
    if (valid(baseline) && Object.values(baseline).every((rules) => valid(rules) && Object.values(rules).every(Number.isInteger))) return baseline;
  } catch {
    // Said below.
  }
  return undefined;
}

function describeRises(rises, files) {
  return rises.flatMap(({ file, rule, before, now }) => [
    `${file}: ${RULES[rule]?.what ?? rule} (${rule}): ${now}, was ${before}`,
    ...(files.get(file) ?? []).filter((use) => use.rule === rule).map((use) => `    ${file}:${use.line}: ${use.value}`),
    `  Instead: ${RULES[rule]?.instead ?? "see the guide"}.`,
    "",
  ]);
}

const RISE_HELP = [
  `The lists show every use in the file, old ones too; only the extra ones have to go. Guide: ${GUIDE}`,
  `Only moved or split a file, or agreed on an exception? Run: ${COMMAND} --update --allow-increase, and say why in the pull request.`,
];

function summary(counts) {
  const rows = Object.keys(RULES).map((rule) => {
    const perFile = Object.values(counts).map((rules) => rules[rule] ?? 0).filter(Boolean);
    return [rule, perFile.reduce((sum, count) => sum + count, 0), perFile.length];
  });
  const total = rows.reduce((sum, [, uses]) => sum + uses, 0);
  return ["| Rule | Uses | Files |", "| --- | ---: | ---: |", ...rows.map((row) => `| ${row.join(" | ")} |`), `| **Total** | **${total}** | **${Object.keys(counts).length}** |`].join("\n");
}

/** The whole command. Returns what to print and the exit code, so tests can run it on a folder of their own. */
export function runCheck(args = [], root = ROOT) {
  const result = (code, ...lines) => ({ code, output: lines.flat().join("\n").trimEnd() });
  const unknown = args.filter((arg) => !["--update", "--allow-increase", "--summary"].includes(arg));
  const [update, allowIncrease, wantsSummary] = ["--update", "--allow-increase", "--summary"].map((arg) => args.includes(arg));
  if (unknown.length) return result(2, `Unknown option: ${unknown.join(" ")}. Options: --update [--allow-increase], --summary.`);
  if (allowIncrease && !update) return result(2, "--allow-increase only works together with --update.");
  if (wantsSummary && update) return result(2, "Use --summary on its own.");

  const { files, problems } = scanUi(root);
  if (problems.length) return result(1, "UI check couldn't read:", problems);
  const counts = countUses(files);
  if (wantsSummary) return result(0, summary(counts));

  const path = join(root, BASELINE);
  const baseline = readBaseline(path);
  if (baseline === undefined) {
    return result(1, `${BASELINE} is damaged, perhaps by a merge conflict. Take main's version of it, then run: ${COMMAND} --update`);
  }
  if (baseline === null && !allowIncrease) {
    return result(1, `${BASELINE} is missing. Restore it from main; to start a new one, run: ${COMMAND} --update --allow-increase`);
  }

  const { rises, falls } = compareCounts(baseline ?? {}, counts);
  if (rises.length && !allowIncrease) {
    return result(1, update ? "Nothing was saved, because some counts went up:" : "UI check failed: new hand-written styles.", "", describeRises(rises, files), RISE_HELP);
  }
  if (update) {
    const text = formatBaseline(counts);
    // Compared without line endings, so a checkout with CRLF isn't rewritten for nothing.
    if (baseline && readFileSync(path, "utf8").replace(/\r\n/g, "\n") === text) return result(0, `${BASELINE} is already up to date.`);
    writeFileSync(path, text);
    return result(0, `${BASELINE} updated: ${falls.length} went down, ${rises.length} went up. Commit it with your change.`);
  }
  if (falls.length) {
    return result(
      1,
      "Nice: there are fewer hand-written styles than before. One step left, so they can't come back:",
      "",
      `  ${COMMAND} --update`,
      "",
      `Then commit ${BASELINE}. What went down:`,
      falls.map(({ file, rule, before, now }) => `  ${file}: ${rule} ${before} -> ${now}`),
      "",
      "Not your files? Two changes merged at the same time can leave this behind. The same command fixes it.",
    );
  }
  return result(0, "UI check passed: no new hand-written styles.");
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const { code, output } = runCheck(process.argv.slice(2));
  (code ? console.error : console.log)(output);
  process.exitCode = code;
}
