import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { logoFiles } from "../scripts/build-logo";
import { COIN_COLORS } from "../src/lib/coin";

const sharp = createRequire(createRequire(import.meta.url).resolve("next/package.json"))("sharp");
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url));

/** Compares what the images show: another computer can compress the same picture into other bytes. */
async function expectSamePicture(actual: Buffer, wanted: Buffer, path: string) {
  const [a, b] = await Promise.all([actual, wanted].map((png) => sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true })));
  expect([a.info.width, a.info.height], path).toEqual([b.info.width, b.info.height]);
  let furthest = 0;
  for (let i = 0; i < a.data.length; i++) furthest = Math.max(furthest, Math.abs(a.data[i] - b.data[i]));
  expect(furthest, `${path} is out of date: run npm run logo`).toBeLessThanOrEqual(8);
}

/** The PNGs inside an ICO file. */
const icoImages = (ico: Buffer) => Array.from({ length: ico.readUInt16LE(4) }, (_, i) => {
  const entry = 6 + i * 16;
  const start = ico.readUInt32LE(entry + 12);
  return ico.subarray(start, start + ico.readUInt32LE(entry + 8));
});

describe("the logo has one source, src/lib/coin.ts", () => {
  it("matches every file written from it", async () => {
    for (const [path, wanted] of Object.entries(await logoFiles())) {
      const actual = read(path);
      if (typeof wanted === "string") expect(actual.toString(), `${path} is out of date: run npm run logo`).toBe(wanted);
      else if (path.endsWith(".ico")) {
        const [have, want] = [icoImages(actual), icoImages(wanted)];
        expect(have).toHaveLength(want.length);
        for (const [i, image] of want.entries()) await expectSamePicture(have[i], image, path);
      } else await expectSamePicture(actual, wanted, path);
    }
  });

  it("has the same colours in the site's light theme", () => {
    const theme = read("src/app/theme.css").toString();
    const light = (name: string) => theme.match(new RegExp(`--color-${name}: light-dark\\((#\\w+),`))?.[1];
    expect({ rim: light("coin-rim"), ring: light("lilac"), face: light("coin-face"), spark: light("on-fuel") }).toEqual(COIN_COLORS);
  });
});
