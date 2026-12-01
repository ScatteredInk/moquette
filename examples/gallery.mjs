// Renders every built-in pattern as a square, a tall panel and a strip, to an HTML page for looking at.
// node examples/gallery.mjs [out.html]
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import {
  PATTERNS,
  PATTERN_SHAPES,
  patternNamed,
  isOpen,
} from "../src/catalogue.js";
import { paint, region, fit } from "../src/patterns.js";

const PALETTES = [
  { base: "#1d2a6b", a: "#ff9f1c", b: "#f2ee6a", c: "#e0368a", ink: "#000000" },
  { base: "#1b2a4a", a: "#d9a23a", b: "#fbf5e6", c: "#c4452d", ink: "#0d0f14" },
  { base: "#22356b", a: "#e9e4d4", b: "#7fa7c9", c: "#b23a48", ink: "#0d0f14" },
];
const OPEN_SHAPES = [
  "triangle",
  "quarter",
  "chevron",
  "diamond",
  "semi",
  "star(5,2)",
];

const names = Object.keys(PATTERNS).flatMap((n, i) =>
  isOpen(n)
    ? [
        OPEN_SHAPES[i % OPEN_SHAPES.length],
        OPEN_SHAPES[(i + 3) % OPEN_SHAPES.length],
      ].map((s) => `${n}(${s})`)
    : [n],
);
let n = 0;
const svg = (name, w, h, colours) => {
  const pattern = fit(patternNamed(name), w, h),
    id = `p${(n++).toString(36)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${paint(pattern, region(0, 0, w, h), { colours, seed: name, id, patterns: PATTERNS, shapes: PATTERN_SHAPES })}</svg>`;
};
export function section() {
  const cards = names.map((name, i) => {
    const colours = PALETTES[i % PALETTES.length];
    return `<div class="card"><div class="sq">${svg(name, 160, 160, colours)}</div><div class="tall">${svg(name, 50, 160, colours)}</div><div class="strip">${svg(name, 480, 20, colours)}</div></div>`;
  });
  return `<div class="cards">${cards.join("")}</div>`;
}
export const css = `.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 16px; }
.card { display: grid; grid-template-columns: minmax(0, 1fr) 50px; grid-template-rows: auto auto; gap: 8px; padding: 10px; background: var(--sheet); }
.card svg { display: block; width: 100%; height: auto; outline: 2px solid var(--rule); }
.card .strip { grid-column: 1 / -1; }`;

if (import.meta.url === `file://${process.argv[1]}`) {
  const out =
    process.argv[2] || new URL("./out/gallery.html", import.meta.url).pathname;
  const html = `<title>Pattern Gallery</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>
/* layout: a grid of sheets; each sheet shows one pattern three ways */
:root { --bg: #e4e6ea; --rule: #111318; --sheet: #d3d6dc; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg: #16181d; --rule: #000000; --sheet: #23262d; color-scheme: dark } }
:root[data-theme="dark"] { --bg: #16181d; --rule: #000000; --sheet: #23262d; color-scheme: dark }
body { background: var(--bg); margin: 0; }
main { max-width: 1240px; margin: 0 auto; padding-block: 40px 80px; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); }
${css}
</style>
<main>${section()}</main>`;
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
  console.log(
    `${names.length} patterns, ${Math.round(html.length / 1024)} KB → ${out}`,
  );
}
