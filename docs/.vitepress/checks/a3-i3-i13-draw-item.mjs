// Stories A3 (#68), I3 (#69) and I13 (#70), the docs' part: an item is drawn from the item alone, and the docs pass draw
// nothing but the values of one drawing.
//
//   node docs/.vitepress/checks/a3-i3-i13-draw-item.mjs
//
// 1. Draws every item of test/fixtures/records-0.1.collection.json (the docs' records collection as 0.1 saved it) in every
//    layout of the records look with draw(item, layout), from the look and the collection file alone, and compares each
//    drawing, byte for byte, with the SVG draw wrote for the same 0.1 data before draw took items
//    (docs/.vitepress/checks/draw-item-reference.json, made by draw-item-reference.mjs from origin/main before the change). Also checks that drawing leaves every item unchanged, and that a corrected title or a
//    replaced photo, in the item or in one drawing's options, leaves the item's design unchanged.
// 2. Lists every draw call in the docs' code (the .js and .mjs files under docs/, and the code blocks of its .md pages) with
//    the options it passes, and fails if a call passes anything but the values of one drawing: options other than `id`,
//    `inner`, `preserveAspectRatio`, `minCell`, `size`, `text`, `content` and `params` (the keys of `DrawOptions`; each
//    drawing may override the item's or the look's text, content, params and size), options that aren't written out as
//    an object, or 0.1's width and height. The checks in docs/.vitepress/checks are left out:
//    they call moquette 0.1's draw on purpose, to compare with it.
//
// Exits 1 if any check fails.
import { readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import * as lib from "../../../src/index.js";

const root = fileURLToPath(new URL("../../../", import.meta.url));
let failures = 0;
const fail = (message) => {
  failures++;
  console.log(`FAIL ${message}`);
};
const commit = (() => {
  try {
    return execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: root })
      .toString()
      .trim();
  } catch {
    return "unknown commit";
  }
})();

// 1. the records, from the look and the collection file alone
const look = JSON.parse(
  readFileSync(join(root, "examples/records.json"), "utf8"),
);
for (const [k, f] of Object.entries(look.fonts || {}))
  look.fonts[k] = lib.loadFont(
    readFileSync(join(root, "examples", typeof f === "string" ? f : f.path)),
    typeof f === "string" ? {} : { variation: f.variation },
  );
const gen = lib.createGenerator(look);
const text = readFileSync(
  join(root, "test/fixtures/records-0.1.collection.json"),
  "utf8",
);
const collection = lib.parseCollection(text);
const reference = JSON.parse(
  readFileSync(
    join(root, "docs/.vitepress/checks/draw-item-reference.json"),
    "utf8",
  ),
);
const want = new Map(
  reference.drawings.map((d) => [`${d.id}\n${d.layout}`, d.svg]),
);

console.log(
  `this tree (${commit}) against the reference drawn by ${reference.commit}`,
);
console.log(
  `1. test/fixtures/records-0.1.collection.json: ${collection.length} items; layouts: ${Object.keys(look.layouts).join(", ")}`,
);
let compared = 0;
for (const item of collection)
  for (const layout of Object.keys(look.layouts)) {
    const key = `${item.id}\n${layout}`;
    if (!want.has(key)) {
      fail(`item "${item.id}", ${layout}: not in the reference`);
      continue;
    }
    const got = gen.draw(item, layout).svg;
    compared++;
    const same = got === want.get(key);
    if (!same) fail(`item "${item.id}", ${layout}: SVG differs`);
    console.log(
      `   ${same ? "same" : "DIFF"}  gen.draw(item, "${layout}")  ${item.id}  ${got.length} bytes`,
    );
    want.delete(key);
  }
for (const key of want.keys())
  fail(`${key.replace("\n", ", ")}: in the reference, not in the collection`);
if (JSON.stringify(collection) !== JSON.stringify(JSON.parse(text)))
  fail("drawing changed an item");
console.log(
  `   ${compared} drawings: ${compared && !failures ? "all byte-identical to the reference" : "see failures"}; items unchanged after drawing: ${JSON.stringify(collection) === JSON.stringify(JSON.parse(text)) ? "yes" : "no"}`,
);

// a corrected title and a replaced photo, in the item or for one drawing, leave the design as it is
let kept = 0;
for (const item of collection) {
  const design = JSON.stringify(item.design);
  const corrected = {
    ...item,
    text: { ...item.text, title: `${item.text.title} (corrected)` },
    content: { primary: "/photos/replaced.jpg" },
  };
  for (const layout of Object.keys(look.layouts)) {
    gen.draw(corrected, layout);
    gen.draw(item, layout, {
      text: { title: "Corrected" },
      content: { primary: "/photos/replaced.jpg" },
    });
  }
  const [again] = gen.compose([corrected]).collection;
  if (
    JSON.stringify(corrected.design) !== design ||
    JSON.stringify(item.design) !== design ||
    JSON.stringify(again.design) !== design
  )
    fail(`item "${item.id}": a corrected title or photo changed its design`);
  else kept++;
}
console.log(
  `   corrected title and replaced photo: ${kept} of ${collection.length} designs unchanged, after drawing and after compose`,
);

// 2. the docs' draw calls
const ALLOWED = [
  "id",
  "inner",
  "preserveAspectRatio",
  "minCell",
  "size",
  "text",
  "content",
  "params",
];
const files = [];
const walk = (dir) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (["node_modules", "cache", "dist", "checks", "api"].includes(e.name))
        continue;
      walk(p);
    } else if (/\.(m?js|md)$/.test(e.name)) files.push(p);
  }
};
walk(join(root, "docs"));
files.sort();

/** the text of each argument of the call whose "(" is at `open`, split at top-level commas */
const argsAt = (src, open) => {
  const args = [];
  let depth = 0,
    start = open + 1,
    quote = null;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") quote = c;
    else if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) {
      depth--;
      if (depth === 0) {
        args.push(src.slice(start, i).trim());
        return args.filter((a, n) => a !== "" || n < args.length - 1);
      }
    } else if (c === "," && depth === 1) {
      args.push(src.slice(start, i).trim());
      start = i + 1;
    }
  }
  return null;
};
/** the top-level keys of an object literal's text, or null if it isn't one */
const keysOf = (obj) => {
  if (!obj.startsWith("{")) return null;
  const inner = argsAt(`(${obj.slice(1, -1)})`, 0) || [];
  return inner.map((p) =>
    p.startsWith("...") ? p : p.split(":")[0].trim().replace(/['"]/g, ""),
  );
};

console.log("2. draw calls in the docs' code (options: their keys)");
let calls = 0;
for (const file of files) {
  let src = readFileSync(file, "utf8");
  // a page's code is in its fenced blocks; prose that names draw's signature is not a call
  if (file.endsWith(".md"))
    src = src
      .split(/^```/m)
      .map((part, n) => (n % 2 ? part : part.replace(/[^\n]/g, " ")))
      .join("   ");
  const re = /\.draw\s*\(/g;
  for (let m = re.exec(src); m; m = re.exec(src)) {
    const line = src.slice(0, m.index).split("\n").length;
    const args = argsAt(src, m.index + m[0].length - 1);
    const where = `${relative(root, file)}:${line}`;
    calls++;
    if (!args) {
      fail(`${where}: can't read the call`);
      continue;
    }
    const [item, layout, options, ...rest] = args;
    const short = (s) => s.replace(/\s+/g, " ").slice(0, 60);
    let verdict = "ok";
    let shown = "none";
    if (rest.length || /^\d/.test(options ?? ""))
      verdict = "0.1's width and height";
    else if (options !== undefined) {
      const keys = keysOf(options);
      if (!keys) verdict = "options not written out";
      else {
        shown = `{ ${keys.join(", ")} }`;
        const bad = keys.filter((k) => !ALLOWED.includes(k));
        if (bad.length) verdict = `passes ${bad.join(", ")}`;
      }
    }
    if (verdict !== "ok") fail(`${where}: ${verdict}`);
    console.log(
      `   ${verdict === "ok" ? "ok  " : "FAIL"}  ${where}  draw(${short(item)}, ${short(layout ?? "")})  options: ${shown}`,
    );
  }
}
console.log(
  `   ${calls} draw calls in ${files.length} files: ${failures ? "see failures" : "each passes only the values of one drawing"}`,
);

console.log(failures ? `${failures} failures` : "passed");
process.exitCode = failures ? 1 : 0;
