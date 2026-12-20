// The CLI on the docs' records collection (examples/records.collection.json), run as the installed binary on a copy:
// per-item sizes (#78 I9), and the series kept in that one file, written only with new designs, with a strict run that
// writes nothing (#79 I12). Each step reports what it saw, so the run's output can be read as the check's record.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  readdirSync,
  existsSync,
  copyFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { spawnSync } from "node:child_process";
import { formatCollection, parseCollection, toPng } from "../src/index.js";
import { pixel } from "./pixel.js";

const BIN = fileURLToPath(new URL("../bin/moquette.js", import.meta.url));
const CONFIG = fileURLToPath(
  new URL("../examples/records.json", import.meta.url),
);
const RECORDS = fileURLToPath(
  new URL("../examples/records.collection.json", import.meta.url),
);
const EXAMPLES = fileURLToPath(new URL("../examples/", import.meta.url));
const INNER = fileURLToPath(
  new URL("./fixtures/records-inner.json", import.meta.url),
);

/** runs bin/moquette.js in `cwd`; returns { code, out, err } */
function moquette(cwd, ...args) {
  const r = spawnSync(process.execPath, [BIN, ...args], {
    cwd,
    encoding: "utf8",
  });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

/** every file under a folder, as paths relative to it, sorted */
function files(dir) {
  const all = [];
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else all.push(relative(dir, p).split("\\").join("/"));
    }
  };
  walk(dir);
  return all.sort();
}

/** a scratch folder holding a copy of the records collection as items.json, removed after the test */
function scratch(t) {
  const dir = mkdtempSync(join(tmpdir(), "moquette-records-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  copyFileSync(RECORDS, join(dir, "items.json"));
  return dir;
}

// the installed command, run through Node as npm's shim runs it (Node only, as cli.test.js's executable tests)
const skip = !!(globalThis.Bun || globalThis.Deno);

const original = readFileSync(RECORDS, "utf8");
const examplesBefore = files(EXAMPLES);
const svgSize = (svg) =>
  svg
    .match(/^<svg[^>]* width="(\d+)" height="(\d+)"/)
    ?.slice(1)
    .join("x");

test("render draws an item at its own sizes, and the rest at the config's (#78 I9)", {
  skip,
}, (t) => {
  const dir = scratch(t);
  const items = parseCollection(original);
  const own = items[0].id;
  // a 7-inch sleeve among 12-inch ones
  items[0] = { ...items[0], sizes: { sleeve: [350, 350] } };
  const lines = original.split("\n");
  lines[1] = lines[1].replace(
    /,"design":/,
    ',"sizes":{"sleeve":[350,350]},"design":',
  );
  const text = lines.join("\n");
  assert.deepEqual(parseCollection(text), items);
  writeFileSync(join(dir, "items.json"), text);

  const r = moquette(
    dir,
    "render",
    CONFIG,
    "--items",
    "items.json",
    "-o",
    "out",
  );
  assert.equal(r.code, 0, r.err);
  const sizes = Object.fromEntries(
    files(join(dir, "out")).map((f) => [
      f,
      svgSize(readFileSync(join(dir, "out", f), "utf8")),
    ]),
  );
  t.diagnostic(`${own} has sizes { sleeve: [350, 350] }; render wrote:`);
  for (const [f, s] of Object.entries(sizes)) t.diagnostic(`  ${f}  ${s}`);
  assert.equal(sizes[`${own}-sleeve.svg`], "350x350");
  for (const [f, s] of Object.entries(sizes))
    if (f !== `${own}-sleeve.svg`) assert.equal(s, "600x600", f);
  assert.equal(readFileSync(join(dir, "items.json"), "utf8"), text);
  t.diagnostic("the items file is as it was");
  assert.deepEqual(files(dir), [
    "items.json",
    ...files(join(dir, "out")).map((f) => `out/${f}`),
  ]);
  t.diagnostic(
    `the folder holds: items.json, out/ (${Object.keys(sizes).length} SVG files); no other file`,
  );
});

test("compose --items adds only the missing design's line and changes no other byte (#79 I12)", {
  skip,
}, (t) => {
  const dir = scratch(t);
  const lines = original.split("\n");
  const at = 2; // the second item, between stored designs
  const draft = lines[at].replace(/,"design":\{.*\}(\},?)$/, "$1");
  assert.notEqual(draft, lines[at]);
  const id = JSON.parse(draft.replace(/,$/, "")).id;
  const before = [...lines.slice(0, at), draft, ...lines.slice(at + 1)].join(
    "\n",
  );
  writeFileSync(join(dir, "items.json"), before);
  t.diagnostic(`${id}'s design removed: ${draft}`);

  const r = moquette(dir, "compose", CONFIG, "--items", "items.json");
  assert.equal(r.code, 0, r.err);
  const after = readFileSync(join(dir, "items.json"), "utf8");
  const changed = after
    .split("\n")
    .map((line, i) => [i, line])
    .filter(([i, line]) => line !== before.split("\n")[i]);
  assert.equal(after.split("\n").length, before.split("\n").length);
  assert.deepEqual(
    changed.map(([i]) => i),
    [at],
  );
  const line = changed[0][1];
  const added = line.match(/,"design":(\{.*\})\},?$/)?.[1];
  assert.ok(added, line);
  assert.equal(
    line,
    `${draft.replace(/\}(,?)$/, "")},"design":${added}}${draft.endsWith(",") ? "," : ""}`,
  );
  t.diagnostic(`compose: ${r.out.trim() || r.err.trim()}`);
  t.diagnostic(`the one changed line: ${line}`);
  t.diagnostic(
    `every other line, byte for byte, as it was (${before.length} bytes before, ${after.length} after)`,
  );
  const stored = parseCollection(after);
  assert.deepEqual(
    stored.filter((e) => e.id !== id),
    parseCollection(original).filter((e) => e.id !== id),
  );
  t.diagnostic("every stored design is as it was");

  const again = moquette(dir, "compose", CONFIG, "--items", "items.json");
  assert.equal(again.code, 0, again.err);
  assert.equal(readFileSync(join(dir, "items.json"), "utf8"), after);
  t.diagnostic(
    `a second compose writes nothing: ${again.out.trim() || again.err.trim()}`,
  );
  assert.deepEqual(files(dir), ["items.json"]);
  t.diagnostic("the folder holds only items.json");
});

test("render --strict on a file with a draft fails and writes nothing (#79 I12)", {
  skip,
}, (t) => {
  const dir = scratch(t);
  const lines = original.split("\n");
  const draft = lines[1].replace(/,"design":\{.*\}(\},?)$/, "$1");
  const id = JSON.parse(draft.replace(/,$/, "")).id;
  const text = [lines[0], draft, ...lines.slice(2)].join("\n");
  writeFileSync(join(dir, "items.json"), text);

  const r = moquette(
    dir,
    "render",
    CONFIG,
    "--items",
    "items.json",
    "-o",
    "out",
    "--strict",
  );
  t.diagnostic(
    `render --strict with ${id} a draft: exit ${r.code}; ${r.err.trim()}`,
  );
  assert.notEqual(r.code, 0);
  assert.match(r.err, new RegExp(id));
  assert.equal(existsSync(join(dir, "out")), false);
  assert.equal(readFileSync(join(dir, "items.json"), "utf8"), text);
  assert.deepEqual(files(dir), ["items.json"]);
  t.diagnostic(
    "no out/ folder; the items file as it was; the folder holds only items.json",
  );

  writeFileSync(join(dir, "items.json"), original);
  const ok = moquette(
    dir,
    "render",
    CONFIG,
    "--items",
    "items.json",
    "-o",
    "out",
    "--strict",
  );
  assert.equal(ok.code, 0, ok.err);
  t.diagnostic(
    `with every design stored, render --strict passes: ${ok.out.trim() || ok.err.trim()}`,
  );
});

test("render draws a look with regions: a cutout holding a split, a shape and rays with a child, ref by a value", {
  skip,
}, (t) => {
  const dir = scratch(t);
  // the records look, its fonts found from the scratch folder, with a layout of the new forms; no slot is added, so
  // the stored designs are drawn as they are
  const look = JSON.parse(readFileSync(CONFIG, "utf8"));
  for (const [k, f] of Object.entries(look.fonts))
    look.fonts[k] = join(EXAMPLES, f);
  writeFileSync(join(dir, "records.json"), JSON.stringify(look));
  const badge = {
    type: "over",
    children: [
      { type: "solid", colour: "paper" },
      {
        type: "cutout",
        shape: "circle",
        size: 0.8,
        stroke: "ink",
        strokeWidth: 4,
        child: {
          type: "split",
          axis: "y",
          parts: [
            [0.5, { type: "fill", slot: "primary" }],
            ["*", { type: "fill", slot: "secondary" }],
          ],
        },
      },
      {
        type: "border",
        slot: "secondary",
        thickness: 60,
        corner: {
          type: "layers",
          children: [
            { type: "ground", colour: "paper" },
            {
              type: "rays",
              count: 6,
              child: {
                type: "ref",
                name: {
                  value: "cycle",
                  by: "column",
                  values: ["grille", "grooves"],
                },
                depth: 1,
              },
            },
            {
              type: "shape",
              kind: "circle",
              size: 0.6,
              stroke: "ink",
              strokeWidth: 0.03,
              child: { type: "fill", slot: "primary" },
            },
          ],
        },
      },
    ],
  };
  writeFileSync(
    join(dir, "regions.json"),
    JSON.stringify({
      ...look,
      layouts: { ...look.layouts, badge },
      sizes: { ...look.sizes, badge: [400, 400] },
    }),
  );
  const run = (config, out) => {
    const r = moquette(
      dir,
      "render",
      config,
      "--items",
      "items.json",
      "-o",
      out,
    );
    assert.equal(r.code, 0, r.err);
    return files(join(dir, out));
  };
  const before = run("records.json", "before"),
    after = run("regions.json", "after");
  const badges = after.filter((f) => f.endsWith("-badge.svg"));
  assert.equal(badges.length, parseCollection(original).length);
  for (const f of badges) {
    const svg = readFileSync(join(dir, "after", f), "utf8");
    assert.equal(svgSize(svg), "400x400", f);
    // the cutout's split and the corners' shapes are clipped to their outlines
    assert.ok((svg.match(/<clipPath/g) || []).length > 8, f);
  }
  t.diagnostic(
    `regions.json draws ${badges.length} badges, each a cutout holding a split and corners of wedges and a shape`,
  );
  assert.deepEqual(
    after.filter((f) => !f.endsWith("-badge.svg")),
    before,
  );
  for (const f of before)
    assert.equal(
      readFileSync(join(dir, "after", f), "utf8"),
      readFileSync(join(dir, "before", f), "utf8"),
      f,
    );
  t.diagnostic(
    `the records layouts draw byte for byte as before: ${before.length} SVG files compared`,
  );
});

test("draw draws a disc whose label is a built circle with a cut spindle hole, and the hole is unfilled (#115 L3)", {
  skip,
}, async (t) => {
  const dir = scratch(t);
  const config = JSON.parse(readFileSync(CONFIG, "utf8"));
  config.fonts = {
    anton: join(EXAMPLES, "fonts", "Anton-Regular.ttf"),
  };
  // the paper label becomes a built shape: a circle, with a spindle hole cut from it; the vinyl dot that stood for the
  // hole is left out, so the hole shows what is under the label
  const children = config.layouts.disc.children;
  const label = children.findIndex((c) => c.colour === "paper");
  const dot = children.findIndex((c) => c.size === 0.022);
  assert.ok(label >= 0 && dot >= 0);
  const withLabel = structuredClone(config);
  withLabel.userShapes = {
    label: {
      parts: [{ shape: "circle" }, { shape: "circle", size: 0.08, cut: true }],
    },
  };
  withLabel.layouts.disc.children[label].shape = "label";
  withLabel.layouts.disc.children.splice(dot, 1);
  // the same disc without a label at all, to show what the hole should show
  const without = structuredClone(config);
  without.layouts.disc.children.splice(Math.max(label, dot), 1);
  without.layouts.disc.children.splice(Math.min(label, dot), 1);
  writeFileSync(join(dir, "label.json"), JSON.stringify(withLabel));
  writeFileSync(join(dir, "bare.json"), JSON.stringify(without));
  const id = parseCollection(original)[0].id;
  for (const [file, out] of [
    ["label.json", "label.svg"],
    ["bare.json", "bare.svg"],
  ]) {
    const r = moquette(
      dir,
      "draw",
      file,
      "--layout",
      "disc",
      "--items",
      "items.json",
      "--item",
      id,
      "-o",
      out,
    );
    assert.equal(r.code, 0, r.err);
  }
  const svg = readFileSync(join(dir, "label.svg"), "utf8");
  // the label's outline: the circle and the hole, wound against it
  assert.match(
    svg,
    /M219 300A81 81 0 0 1 300 219A81 81 0 0 1 381 300A81 81 0 0 1 300 381A81 81 0 0 1 219 300ZM293\.52 300A6\.48 6\.48 0 0 0 300 306\.48A6\.48 6\.48 0 0 0 306\.48 300A6\.48 6\.48 0 0 0 300 293\.52A6\.48 6\.48 0 0 0 293\.52 300Z/,
  );
  const png = await toPng(svg),
    bare = await toPng(readFileSync(join(dir, "bare.svg"), "utf8"));
  const paper = [244, 236, 216, 255];
  // the hole's centre shows what is under the label; the label beside it is paper
  t.diagnostic(
    `${id}, disc at 600 × 600: the hole's centre is ${pixel(png, 300, 300)}, the same disc without a label ${pixel(bare, 300, 300)}; the label at (240, 300) is ${pixel(png, 240, 300)}`,
  );
  assert.notDeepEqual(pixel(png, 300, 300), paper);
  assert.deepEqual(pixel(png, 300, 300), pixel(bare, 300, 300));
  assert.deepEqual(pixel(png, 240, 300), paper);
});

test("a fixed design: every record's inner sleeve is the same SVG, drafts included, and compose chooses nothing for it (#163 D13)", {
  skip,
}, (t) => {
  const dir = scratch(t);
  const config = JSON.parse(readFileSync(CONFIG, "utf8"));
  config.fonts = {
    anton: join(EXAMPLES, "fonts", "Anton-Regular.ttf"),
  };
  // the records look with `inner`, the label's inner sleeve, given a fixed design
  const inner = JSON.parse(readFileSync(INNER, "utf8"));
  const look = {
    ...config,
    layouts: { ...config.layouts, ...inner.layouts },
    sizes: { ...config.sizes, ...inner.sizes },
    fixed: inner.fixed,
  };
  writeFileSync(join(dir, "records.json"), JSON.stringify(config));
  writeFileSync(join(dir, "inner.json"), JSON.stringify(look));
  // one record a draft
  const items = parseCollection(original);
  const draft = items[1].id;
  delete items[1].design;
  writeFileSync(join(dir, "items.json"), formatCollection(items));

  const render = (file, out) => {
    const r = moquette(dir, "render", file, "--items", "items.json", "-o", out);
    assert.equal(r.code, 0, r.err);
    return files(join(dir, out));
  };
  const before = render("records.json", "before"),
    after = render("inner.json", "after");
  const sleeves = after.filter((f) => f.endsWith("-inner.svg"));
  assert.equal(sleeves.length, items.length);
  const svg = readFileSync(join(dir, "after", sleeves[0]), "utf8");
  assert.match(svg, /id="inner-[0-9a-z]+-600x600/);
  for (const f of sleeves)
    assert.equal(readFileSync(join(dir, "after", f), "utf8"), svg, f);
  t.diagnostic(
    `inner.json renders ${sleeves.length} inner sleeves, ${draft} a draft among them: one SVG, byte for byte (${svg.length} bytes)`,
  );
  for (const f of before)
    assert.equal(
      readFileSync(join(dir, "after", f), "utf8"),
      readFileSync(join(dir, "before", f), "utf8"),
      f,
    );
  t.diagnostic(
    `the records layouts draw byte for byte as before: ${before.length} SVG files compared`,
  );

  // draw draws the draft's inner sleeve; its sleeve still needs a design
  const drawn = moquette(
    dir,
    "draw",
    "inner.json",
    "--layout",
    "inner",
    "--items",
    "items.json",
    "--item",
    draft,
    "-o",
    "draft-inner.svg",
  );
  assert.equal(drawn.code, 0, drawn.err);
  assert.equal(
    readFileSync(join(dir, "draft-inner.svg"), "utf8").trim(),
    svg.trim(),
  );
  const sleeve = moquette(
    dir,
    "draw",
    "inner.json",
    "--layout",
    "sleeve",
    "--items",
    "items.json",
    "--item",
    draft,
  );
  assert.equal(sleeve.code, 1);
  t.diagnostic(`draw --layout inner --item ${draft}: the same SVG`);

  // compose writes no choice for the slots only inner reaches
  const composed = moquette(
    dir,
    "compose",
    "inner.json",
    "--items",
    "items.json",
  );
  assert.equal(composed.code, 0, composed.err);
  const stored = parseCollection(readFileSync(join(dir, "items.json"), "utf8"));
  const design = stored.find((item) => item.id === draft).design;
  assert.deepEqual(Object.keys(design.patterns).sort(), [
    "grooves",
    "primary",
    "secondary",
  ]);
  t.diagnostic(
    `compose gives ${draft} patterns for ${Object.keys(design.patterns).sort().join(", ")}: none for sleevefield or sleevelabel`,
  );

  // a fixed design naming a colour the palette lacks is refused, and nothing is drawn
  const missing = structuredClone(look);
  missing.fixed.inner.base = "lilac";
  writeFileSync(join(dir, "missing.json"), JSON.stringify(missing));
  const refused = moquette(
    dir,
    "draw",
    "missing.json",
    "--layout",
    "inner",
    "--items",
    "items.json",
    "--item",
    draft,
    "-o",
    "missing.svg",
  );
  assert.equal(refused.code, 1);
  assert.match(refused.err, /fixed\.inner\.base: .*lilac/);
  assert.ok(!existsSync(join(dir, "missing.svg")));
  t.diagnostic(`a fixed design with base "lilac": ${refused.err.trim()}`);
});

test("the CLI writes no second file beside the collection or the config (#78 I9, #79 I12)", {
  skip,
}, (t) => {
  assert.deepEqual(files(EXAMPLES), examplesBefore);
  assert.equal(readFileSync(RECORDS, "utf8"), original);
  const found = files(EXAMPLES).filter((f) => /designs?\.json$/.test(f));
  assert.deepEqual(found, []);
  t.diagnostic(
    "examples/ holds the same files as before the runs, records.collection.json unchanged, and no designs.json",
  );
});
