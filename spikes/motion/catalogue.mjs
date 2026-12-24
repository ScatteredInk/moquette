// every built-in pattern, moving, as a square: writes out/cat-<n>.svg and .still.svg, prints what moves
import { writeFileSync } from "node:fs";
import { PATTERNS, PATTERN_SHAPES, patternNamed, isOpen } from "../../src/catalogue.js";
import { paint, region, fit } from "../../src/patterns.js";
import { begin, end, css } from "../../src/motion-hook.js";
const colours = { base: "#1b2a4a", a: "#d9a23a", b: "#fbf5e6", c: "#c4452d", ink: "#0d0f14" };
const OPEN = ["triangle", "quarter", "chevron", "diamond", "semi", "star(5,2)"];
const names = Object.keys(PATTERNS).flatMap((n, i) => (isOpen(n) ? [`${n}(${OPEN[i % OPEN.length]})`] : [n]));
const out = new URL("./out/", import.meta.url).pathname;
const tally = {};
names.forEach((name, i) => {
  const w = 400, h = 400;
  const draw = () => paint(fit(patternNamed(name), w, h), region(0, 0, w, h), { colours, seed: name, id: "p", patterns: PATTERNS, shapes: PATTERN_SHAPES });
  const wrap = (b, style = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${style}${b}</svg>`;
  const still = wrap(draw());
  begin();
  let body, M;
  try { body = draw(); } finally { M = end(); }
  writeFileSync(`${out}cat-${i}.still.svg`, still);
  writeFileSync(`${out}cat-${i}.svg`, wrap(body, `<style>${css(M)}</style>`));
  const kinds = M.report.map((r) => `${r.node}:${r.motion}`).join(" ") || "NOTHING";
  tally[kinds] = (tally[kinds] || 0) + 1;
  console.log(i, name, kinds, (body.length / 1024).toFixed(0) + "kB");
});
console.error(tally);
