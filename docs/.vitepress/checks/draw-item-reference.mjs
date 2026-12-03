// The reference for the check of stories A3 (#68), I3 (#69) and I13 (#70): the SVG a moquette from before
// `draw(item, layout, options)` draws for every item of examples/records.collection.json in every layout of the records look.
// Each item is drawn with 0.1's draw(design, layout, width, height, options): its design, its text, content and params as
// options, at its own size for the layout or else the look's.
//
//   node docs/.vitepress/checks/draw-item-reference.mjs [git ref]
//
// The ref (default origin/main) gives the source, the look, its fonts and the collection. Writes
// docs/.vitepress/checks/draw-item-reference.json, which a3-i3-i13-draw-item.mjs compares against.
import { mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const ref = process.argv[2] || "origin/main";
const git = (...args) =>
  execFileSync("git", args, { cwd: root }).toString().trim();
const commit = git("rev-parse", "--short", `${ref}^{commit}`);

// the ref's src and examples, in a temporary folder
const dir = mkdtempSync(join(tmpdir(), "moquette-draw-ref-"));
execFileSync(
  "sh",
  ["-c", `git archive ${commit} src examples | tar -x -C "${dir}"`],
  { cwd: root },
);
symlinkSync(join(root, "node_modules"), join(dir, "node_modules"));
const lib = await import(pathToFileURL(join(dir, "src/index.js")).href);

const config = JSON.parse(
  readFileSync(join(dir, "examples/records.json"), "utf8"),
);
for (const [k, f] of Object.entries(config.fonts || {}))
  config.fonts[k] = lib.loadFont(
    readFileSync(join(dir, "examples", typeof f === "string" ? f : f.path)),
    typeof f === "string" ? {} : { variation: f.variation },
  );
const gen = lib.createGenerator(config);
const collection = lib.parseCollection(
  readFileSync(join(dir, "examples/records.collection.json"), "utf8"),
);

const drawings = [];
for (const item of collection)
  for (const layout of Object.keys(config.layouts)) {
    const [w, h] = item.sizes?.[layout] ?? config.sizes[layout];
    const { svg } = gen.draw(item.design, layout, w, h, {
      text: item.text ?? undefined,
      content: item.content ?? undefined,
      params: item.params ?? undefined,
    });
    drawings.push({
      id: item.id,
      layout,
      size: [w, h],
      sha256: createHash("sha256").update(svg).digest("hex"),
      svg,
    });
  }

const out = join(root, "docs/.vitepress/checks/draw-item-reference.json");
writeFileSync(out, `${JSON.stringify({ commit, drawings }, null, 2)}\n`);
console.log(
  `${drawings.length} drawings from ${commit} written to docs/.vitepress/checks/draw-item-reference.json`,
);
