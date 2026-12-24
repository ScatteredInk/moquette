// SPIKE. Frames of a moving SVG from headless Chromium: every animation paused at the same time in the loop.
import { chromium } from "playwright-core";
import { homedir } from "node:os";
import sharp from "sharp";
const EXE = `${homedir()}/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
let browser;
export async function open() {
  browser ??= chromium.launch({ executablePath: EXE });
  return browser;
}
export async function close() { const b = await browser; browser = undefined; await b?.close(); }
const sizeOf = (svg) => { const m = /viewBox="0 0 (\S+) (\S+)"/.exec(svg); return [+m[1], +m[2]]; };
/** a page showing the svg `width` pixels wide; `frame(t)` gives the PNG at t in [0, 1] of the loop */
export async function player(svg, { width = 540, seconds = 6, jpeg = false, rest = false } = {}) {
  const [w, h] = sizeOf(svg);
  const b = await open();
  const ctx = await b.newContext({ viewport: { width: Math.ceil(w), height: Math.ceil(h) }, deviceScaleFactor: width / w });
  const page = await ctx.newPage();
  await page.setContent(`<html><head><style>html,body{margin:0;background:#fff}svg{display:block}${rest ? "*{animation:none!important}" : "*{animation-play-state:paused!important;animation-delay:var(--t,0s)!important}"}</style></head><body>${svg}</body></html>`);
  return {
    w, h,
    async frame(t) {
      // set the time, then wait for two frames, so that what is captured has been painted at that time
      await page.evaluate((d) => { document.documentElement.style.setProperty("--t", `${-d}s`); return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); }, t * seconds);
      return page.screenshot(jpeg ? { type: "jpeg", quality: 92 } : { type: "png" });
    },
    close: () => ctx.close(),
  };
}
/** raw grey pixels of a PNG, for comparing */
export const grey = async (png, size = 270) => sharp(png).resize(size, size, { fit: "fill" }).greyscale().raw().toBuffer();
export const rgb = async (png) => sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
export const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
export async function sheet(pngs, file, cols = 4, cell = 300) {
  const tiles = await Promise.all(pngs.map((p) => sharp(p).resize(cell, cell, { fit: "contain", background: "#333" }).png().toBuffer()));
  const rows = Math.ceil(tiles.length / cols);
  await sharp({ create: { width: cols * cell, height: rows * cell, channels: 3, background: "#333" } })
    .composite(tiles.map((input, i) => ({ input, left: (i % cols) * cell, top: Math.floor(i / cols) * cell }))).png().toFile(file);
}
