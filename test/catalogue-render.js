// Shared by the catalogue tests and the snapshot refresher: every built-in pattern drawn in a square, a tall panel and a strip.
import { createHash } from "node:crypto";
import {
  PATTERNS,
  PATTERN_SHAPES,
  patternNamed,
  isOpen,
} from "../src/catalogue.js";
import { paint, region, fit } from "../src/patterns.js";

export const colours = {
  base: "#1d2a6b",
  a: "#ff9f1c",
  b: "#f2ee6a",
  c: "#e0368a",
  ink: "#000000",
};
export const SIZES = [
  [160, 160],
  [50, 160],
  [480, 20],
  [1200, 300],
];
export const names = () =>
  Object.keys(PATTERNS).map((n) => (isOpen(n) ? `${n}(triangle)` : n));
export const render = (name, w, h) =>
  paint(fit(patternNamed(name), w, h), region(0, 0, w, h), {
    colours,
    seed: name,
    id: "r",
    patterns: PATTERNS,
    shapes: PATTERN_SHAPES,
  });
export const digest = (name) => {
  const h = createHash("sha256");
  for (const [w, hh] of SIZES) h.update(render(name, w, hh));
  return h.digest("hex").slice(0, 16);
};

// node test/catalogue-render.js --refresh rewrites the snapshot after a deliberate change to drawing
if (process.argv.includes("--refresh")) {
  const { writeFileSync } = await import("node:fs");
  writeFileSync(
    new URL("./catalogue.snapshot.json", import.meta.url),
    `${JSON.stringify(Object.fromEntries(names().map((n) => [n, digest(n)])), null, 2)}\n`,
  );
  console.log("snapshot refreshed");
}
