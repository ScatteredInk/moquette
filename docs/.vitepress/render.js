// Build-time helpers for the docs: every picture in the site is drawn here by the library itself.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import * as stable from "../../src/index.js";
import * as unstable from "../../src/unstable.js";
import { PATTERN_SHAPES } from "../../src/catalogue.js";

const lib = { ...stable, ...unstable };
export { lib };

/** the designs compose gives items with these ids, in order */
export const designsOf = (gen, ids) =>
  gen.compose(ids.map((id) => ({ id }))).collection.map((item) => item.design);

/** colour roles used for the grammar examples */
export const ROLES = {
  base: "#22356b",
  a: "#e9a23b",
  b: "#f3ecdc",
  c: "#d9452b",
  contrast: "#7fa7c9",
  ink: "#14161b",
};

let n = 0;
/** draw a pattern into a w×h region and wrap it as an <svg> */
export function svgOf(
  pattern,
  w = 160,
  h = 160,
  {
    colours = ROLES,
    seed = "docs",
    patterns = lib.PATTERNS,
    shapes = PATTERN_SHAPES,
    params,
  } = {},
) {
  const id = `d${(n++).toString(36)}`;
  const body = lib.paint(lib.fit(pattern, w, h), lib.region(0, 0, w, h), {
    colours,
    seed,
    id,
    patterns,
    shapes,
    params,
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img">${body}</svg>`;
}

/** run example code with the library's exports, and any names in `scope`, in scope; the code is an expression or ends
 * with `return` */
export function run(code, scope = {}) {
  const all = { ...lib, ...scope },
    names = Object.keys(all);
  const body = /\breturn\b/.test(code) ? code : `return (${code});`;
  return new Function(...names, body)(...names.map((k) => all[k]));
}

/** strip the width/height attributes so an SVG scales to its container */
export const fluid = (svg) =>
  svg.replace(/ width="[\d.]+" height="[\d.]+"/, "");

/** highlight code with VitePress's own code-block markup, so it takes the site's light and dark styles */
export async function highlight(code, lang = "js") {
  const { codeToHtml } = await import("shiki");
  const html = await codeToHtml(code, {
    lang,
    themes: { light: "github-light", dark: "github-dark" },
    defaultColor: false,
  });
  return `<div class="language-${lang} vp-adaptive-theme"><span class="lang">${lang}</span>${html.replace(/<pre class="shiki([^"]*)"[^>]*>/, '<pre class="shiki$1 vp-code" tabindex="0">')}</div>`;
}

/** an example config from examples/, with its font paths loaded */
export function loadExample(name) {
  const config = JSON.parse(
    readFileSync(
      new URL(`../../examples/${name}.json`, import.meta.url),
      "utf8",
    ),
  );
  for (const [k, f] of Object.entries(config.fonts || {}))
    config.fonts[k] = lib.loadFont(
      readFileSync(
        new URL(
          `../../examples/${typeof f === "string" ? f : f.path}`,
          import.meta.url,
        ),
      ),
      typeof f === "string" ? {} : { variation: f.variation },
    );
  return config;
}
/** the raw JSON text of an example config */
export const exampleSource = (name) =>
  readFileSync(new URL(`../../examples/${name}.json`, import.meta.url), "utf8");

// Artwork as files: a drawing is written to docs/public/art/<hash>.svg and shown with a lazy <img>, so pages don't carry
// every SVG twice (once as HTML and again in the page's JavaScript), images load only when shown (a hidden tab's don't),
// and the browser caches them. An SVG shown as an image can't fetch other files, so photos are embedded in it, from the
// small copies in docs/public/photos/small/ (560 px, which covers the crops the pages show at twice their size).
const ART = new URL("../public/art/", import.meta.url);
const PHOTOS = new URL("../public/photos/", import.meta.url);
const BASE = process.env.DOCS_BASE || "/moquette/";
export function art(svg, alt = "") {
  const standalone = svg.replace(
    /href="[^"]*?photos\/([\w-]+)\.jpg"/g,
    (_, id) =>
      `href="data:image/jpeg;base64,${readFileSync(new URL(`small/${id}.jpg`, PHOTOS)).toString("base64")}"`,
  );
  const name = `${createHash("sha256").update(standalone).digest("hex").slice(0, 16)}.svg`;
  // the plain-text test runs the loaders for their data only: DOCS_ART=none leaves the files unwritten
  if (process.env.DOCS_ART !== "none") {
    mkdirSync(ART, { recursive: true });
    const file = new URL(name, ART);
    if (!existsSync(file)) writeFileSync(file, standalone);
  }
  return `<img src="${BASE}art/${name}" alt="${alt.replace(/"/g, "&quot;")}" loading="lazy" decoding="async">`;
}
/** every SVG string in a value (an object, an array, or a string) replaced by an <img> of it */
export const artify = (x) =>
  typeof x === "string"
    ? x.startsWith("<svg")
      ? art(x)
      : x
    : Array.isArray(x)
      ? x.map(artify)
      : x && typeof x === "object"
        ? Object.fromEntries(
            Object.entries(x).map(([k, v]) => [
              k,
              k === "design" ? v : artify(v),
            ]),
          )
        : x;
