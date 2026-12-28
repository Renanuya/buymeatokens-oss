// Writes every logo file from src/lib/coin.ts, so a change there reaches all of them. Run: npm run logo.
// No new dependency: sharp ships with Next.js.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";
import { COIN_COLORS, COIN_DISCS, COIN_VIEW_BOX, SPARK_PATH, coinSvg, flatCoinSvg } from "../src/lib/coin";

const root = fileURLToPath(new URL("../", import.meta.url));
const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve("next/package.json"))("sharp");

const START = "  // logo:start, written by `npm run logo` from src/lib/coin.ts\n";
const END = "  // logo:end\n";

/** public/widget.js runs on other people's sites as one plain file, so its copy of the logo is written into it. */
function widget() {
  const source = readFileSync(join(root, "public/widget.js"), "utf8");
  const start = source.indexOf(START);
  const end = source.indexOf(END);
  if (start < 0 || end < start) throw new Error("public/widget.js has lost its logo:start or logo:end line.");
  // The rim and ring take the button theme's colours.
  const fill = (part: keyof typeof COIN_COLORS) => (part === "rim" ? "t[2]" : part === "ring" ? "t[3]" : `"${COIN_COLORS[part]}"`);
  const shapes = [
    ...COIN_DISCS.map((d) => `    ["circle", { cx: ${d.cx}, cy: ${d.cy}, r: ${d.r}, fill: ${fill(d.part)} }],\n`),
    `    ["path", { d: "${SPARK_PATH}", fill: ${fill("spark")} }],\n`,
  ];
  const logo = `  var coinBox = "${COIN_VIEW_BOX}";\n  var coinShapes = [\n${shapes.join("")}  ];\n`;
  return source.slice(0, start) + START + logo + source.slice(end);
}

/** ICO permits PNG entries. */
function ico(sizes: number[], images: Buffer[]) {
  const header = Buffer.alloc(6 + sizes.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  let offset = header.length;
  images.forEach((data, index) => {
    const entry = 6 + index * 16;
    header[entry] = sizes[index];
    header[entry + 1] = sizes[index];
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(data.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images]);
}

/** Every logo file by path. */
export async function logoFiles(): Promise<Record<string, string | Buffer>> {
  const svg = Buffer.from(coinSvg());
  const png = (size: number): Promise<Buffer> => sharp(svg).resize(size, size).png().toBuffer();
  const sizes = [16, 32, 48, 96];
  return {
    "src/app/icon.svg": coinSvg(),
    ".github/assets/logo.svg": flatCoinSvg(),
    ".github/assets/logo-dark.svg": flatCoinSvg(),
    "public/widget.js": widget(),
    // Emails and search engines show this one.
    "public/images/logo.png": await png(512),
    // iOS paints transparent pixels black, so the home screen icon has a white background, with room around the coin.
    "src/app/apple-icon.png": await sharp({ create: { width: 180, height: 180, channels: 3, background: "#ffffff" } })
      .composite([{ input: await png(132) }]).png().toBuffer(),
    "src/app/favicon.ico": ico(sizes, await Promise.all(sizes.map(png))),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  logoFiles().then((files) => {
    for (const [path, content] of Object.entries(files)) writeFileSync(join(root, path), content);
    console.log(`Wrote ${Object.keys(files).join(", ")}.`);
  });
}
