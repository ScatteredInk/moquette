// The CLI on the docs' records collection (examples/records.collection.json), run as the installed binary on a copy:
// per-item sizes (#78 I9), and the series kept in that one file, written only with new designs, with a strict run that
// writes nothing (#79 I12), and look changes and version upgrades seen and applied (#161). Each step reports what it
// saw, so the run's output can be read as the check's record.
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
  cpSync,
  rmSync,
  mkdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { spawnSync } from "node:child_process";
import {
  createGenerator,
  formatCollection,
  loadFont,
  parseCollection,
  toPng,
  version,
} from "../src/index.js";
import { contrast } from "../src/colour.js";
import { pixel, pixelRows } from "./pixel.js";
import { createGenerator as former04 } from "moquette-0.4";
import { createGenerator as rainbowOf } from "./fixtures/moquette-0.3-rainbow/index.js";
import { listed as result } from "./listed.js";
import { formerDesign, formerLook } from "./look-roles.js";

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
const ROOT = fileURLToPath(new URL("../", import.meta.url));
const CLI_DOCS = fileURLToPath(
  new URL("../docs/guide/cli.md", import.meta.url),
);

/** runs bin/moquette.js in `cwd`; returns { code, out, err } */
function moquette(cwd, ...args) {
  return moquetteWith(cwd, "", ...args);
}
/** runs bin/moquette.js in `cwd` with `input` on stdin; returns { code, out, err } */
function moquetteWith(cwd, input, ...args) {
  const r = spawnSync(process.execPath, [BIN, ...args], {
    cwd,
    input,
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

/** a scratch folder holding a copy of the records collection as items.json, with its photos beside it, removed after
 * the test */
function scratch(t) {
  const dir = mkdtempSync(join(tmpdir(), "moquette-records-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  copyFileSync(RECORDS, join(dir, "items.json"));
  cpSync(join(EXAMPLES, "photos"), join(dir, "photos"), { recursive: true });
  return dir;
}

// the photo beside the collection that low-tide-at-margate names, which scratch copies
const PHOTO = "photos/botany-bay-1965.jpg";
/** the records look without its picture layout: moquette 0.3 reads no cutout `content`, and without it the drawings
 * show no image but the one a test gives */
function withoutPicture(look) {
  const { picture, ...layouts } = look.layouts;
  const { picture: size, ...sizes } = look.sizes;
  return { ...look, layouts, sizes };
}

// the installed command, run through Node as npm's shim runs it (Node only, as cli.test.js's executable tests)
const skip = !!(globalThis.Bun || globalThis.Deno);

const original = readFileSync(RECORDS, "utf8");
const examplesBefore = files(EXAMPLES);
// the CLI's file names: an id with its other characters replaced
const fileSafe = (s) =>
  String(s)
    .replace(/[^\w.-]+/g, "-")
    .replace(/^-|-$/g, "") || "item";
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
    PHOTO,
  ]);
  t.diagnostic(
    `the folder holds: items.json, out/ (${Object.keys(sizes).length} SVG files) and the photo; no other file`,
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
  assert.deepEqual(files(dir), ["items.json", PHOTO]);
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
  assert.deepEqual(files(dir), ["items.json", PHOTO]);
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

test("draw gives a mark of curved petals the outline the library gives it (#205 L15)", {
  skip,
}, (t) => {
  const dir = scratch(t);
  const config = JSON.parse(readFileSync(CONFIG, "utf8"));
  const font = join(EXAMPLES, "fonts", "Anton-Regular.ttf");
  // the paper label becomes a flower: a petal with curves, copied round the centre as often as the design draws, and
  // drawn for the label alone
  config.userShapes = {
    petal: [
      ["M", 0.05, 0],
      ["C", 0.05, -0.2, 0.2, -0.5, 0, -0.5],
      ["Q", -0.2, -0.4, -0.05, 0],
      ["Z"],
    ],
    flower: {
      parts: [
        {
          shape: "petal",
          copies: { value: "pick", values: [5, 6, 7] },
          size: [
            { value: "among", of: { value: "range", min: 8, max: 10 } },
            { value: "range", min: 0.7, max: 1 },
          ],
        },
      ],
    },
    label: { parts: [{ shape: "flower", own: true }] },
  };
  config.layouts.disc.children.find((c) => c.colour === "paper").shape =
    "label";
  writeFileSync(
    join(dir, "flower.json"),
    JSON.stringify({ ...config, fonts: { anton: font } }),
  );
  const gen = createGenerator({
    ...config,
    fonts: { anton: loadFont(readFileSync(font)) },
  });
  const outlines = parseCollection(original)
    .slice(0, 3)
    .map((item) => {
      const r = moquette(
        dir,
        "draw",
        "flower.json",
        "--layout",
        "disc",
        "--items",
        "items.json",
        "--item",
        item.id,
        "-o",
        "flower.svg",
      );
      assert.equal(r.code, 0, r.err);
      const { outline } = gen
        .geometry(item, "disc")
        .regions.find((region) => region.shape === "label");
      assert.match(outline, /C/);
      assert.ok(
        readFileSync(join(dir, "flower.svg"), "utf8").includes(
          `d="${outline}"`,
        ),
        item.id,
      );
      return outline;
    });
  assert.equal(new Set(outlines).size, 3);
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
  missing.fixed.inner.colours.base = "lilac";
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
  assert.match(refused.err, /fixed\.inner\.colours\.base: .*lilac/);
  assert.ok(!existsSync(join(dir, "missing.svg")));
  t.diagnostic(`a fixed design with base "lilac": ${refused.err.trim()}`);
});

test("patterns placed directly: a slot with one pattern replaced by the pattern changes no record, and compose writes no choice for it (#206 L16)", {
  skip,
}, (t) => {
  const dir = scratch(t);
  const config = JSON.parse(readFileSync(CONFIG, "utf8"));
  config.fonts = { anton: join(EXAMPLES, "fonts", "Anton-Regular.ttf") };
  // grille, in the slot secondary, and grooves, in the slot of its name, are placed by name, and no slot can choose them;
  // the slot's name is the key grille's random values are drawn under
  const placed = {
    secondary: { pattern: "grille", key: "secondary" },
    grooves: { pattern: "grooves" },
  };
  const place = (x) => {
    if (Array.isArray(x)) return x.map(place);
    if (!x || typeof x !== "object") return x;
    const { slot, ...node } = x;
    const out = Object.fromEntries(
      Object.entries(node).map(([k, v]) => [k, place(v)]),
    );
    if (slot === undefined) return out;
    return { ...out, ...(placed[slot] ?? { slot }) };
  };
  const { secondary, grooves, ...slots } = config.slots;
  assert.deepEqual([secondary, grooves], [["grille"], ["grooves"]]);
  const patterns = { ...config.patterns };
  for (const name of ["grille", "grooves"])
    patterns[name] = { pattern: patterns[name], choice: false };
  const layouts = place(config.layouts);
  const direct = { ...config, layouts, patterns, slots };
  assert.ok(!/"slot":"(secondary|grooves)"/.test(JSON.stringify(direct)));
  writeFileSync(join(dir, "records.json"), JSON.stringify(config));
  writeFileSync(join(dir, "direct.json"), JSON.stringify(direct));

  const listed = moquette(
    dir,
    "changes",
    "records.json",
    "direct.json",
    "--items",
    "items.json",
  );
  assert.equal(listed.code, 0, listed.err);
  assert.equal(listed.out, "no item draws differently\n");
  t.diagnostic(`changes records.json direct.json: ${listed.out.trim()}`);

  // the stored designs' SVG files, their default ids included
  const render = (file, out) => {
    const r = moquette(dir, "render", file, "--items", "items.json", "-o", out);
    assert.equal(r.code, 0, r.err);
    return files(join(dir, out)).map((f) => [
      f,
      readFileSync(join(dir, out, f), "utf8"),
    ]);
  };
  const before = render("records.json", "before");
  assert.deepEqual(render("direct.json", "after"), before);
  t.diagnostic(`render: ${before.length} SVG files, byte for byte the same`);

  // compose gives a draft no choice for either
  const items = parseCollection(original);
  const { id } = items[1];
  delete items[1].design;
  writeFileSync(join(dir, "items.json"), formatCollection(items));
  const r = moquette(dir, "compose", "direct.json", "--items", "items.json");
  assert.equal(r.code, 0, r.err);
  const { design } = parseCollection(
    readFileSync(join(dir, "items.json"), "utf8"),
  ).find((item) => item.id === id);
  assert.deepEqual(Object.keys(design.patterns), ["primary"]);
  t.diagnostic(
    `compose: ${id} has patterns ${JSON.stringify(design.patterns)}`,
  );
});

test("changes lists the records whose blocks a fill's grid moves, and no other (#199 L9)", {
  skip,
}, (t) => {
  const dir = scratch(t);
  const config = JSON.parse(readFileSync(CONFIG, "utf8"));
  config.fonts = { anton: join(EXAMPLES, "fonts", "Anton-Regular.ttf") };
  // the slot secondary, which only the sleeve fills, holds blocks that divide the region up to 5 times, or not at all
  config.patterns.blocks = {
    type: "subdivide",
    depth: 5,
    min: 0,
    stop: { value: "chance", probability: 0.4 },
    rule: 0.01,
    child: { type: "ground", colour: "a" },
  };
  config.slots.secondary = ["blocks"];
  const records = parseCollection(original).map(({ design, ...item }) => ({
    ...item,
    design: {
      ...design,
      patterns: { ...design.patterns, secondary: "blocks" },
    },
  }));
  writeFileSync(join(dir, "items.json"), formatCollection(records));
  const withGrid = (grid) => {
    const give = (x) => {
      if (Array.isArray(x)) return x.map(give);
      if (!x || typeof x !== "object") return x;
      const out = Object.fromEntries(
        Object.entries(x).map(([k, v]) => [k, give(v)]),
      );
      return x.slot === "secondary" ? { ...out, grid } : out;
    };
    return { ...config, layouts: give(config.layouts) };
  };
  const changes = (name, look) => {
    writeFileSync(join(dir, name), JSON.stringify(look));
    const r = moquette(
      dir,
      "changes",
      "records.json",
      name,
      "--items",
      "items.json",
    );
    assert.equal(r.code, 0, r.err);
    t.diagnostic(`changes records.json ${name}: ${r.out.trim()}`);
    return r.out;
  };
  writeFileSync(join(dir, "records.json"), JSON.stringify(config));

  // the records whose blocks the grid moves, from the library's drawings: not one whose region is a single block
  const fonts = {
    anton: loadFont(readFileSync(config.fonts.anton)),
  };
  const sleeves = (look) => {
    const g = createGenerator({ ...look, fonts });
    return records.map((item) => g.draw(item, "sleeve", { id: "x" }).svg);
  };
  const before = sleeves(config),
    after = sleeves(withGrid([5, 3]));
  const moved = records.filter((_, i) => before[i] !== after[i]);
  assert.ok(moved.length > 0 && moved.length < records.length);
  assert.equal(
    changes("grid.json", withGrid([5, 3])),
    moved.map(({ id }) => `${id}  sleeve\n`).join(""),
  );
  // a grid on the lines the blocks are cut along already
  assert.equal(
    changes("same.json", withGrid([4, 4])),
    "no item draws differently\n",
  );
  // and one the look can't take
  writeFileSync(join(dir, "wrong.json"), JSON.stringify(withGrid([5, 0])));
  const wrong = moquette(
    dir,
    "changes",
    "records.json",
    "wrong.json",
    "--items",
    "items.json",
  );
  assert.equal(wrong.code, 1);
  assert.match(wrong.err, /\.grid\[1\]: the rows of a fill's grid must be/);
});

test("draw and render, run from another folder, write an item's image beside the collection as a data: URL (#171 I15)", {
  skip,
}, async (t) => {
  const dir = scratch(t);
  const elsewhere = mkdtempSync(join(tmpdir(), "moquette-elsewhere-"));
  t.after(() => rmSync(elsewhere, { recursive: true, force: true }));
  // the records look, its fonts found from the scratch folder, with content: "label" on the paper label cutout; the
  // label's paper becomes its child, so the image is optional and the items without one draw as before
  const look = withoutPicture(JSON.parse(readFileSync(CONFIG, "utf8")));
  for (const [k, f] of Object.entries(look.fonts))
    look.fonts[k] = join(EXAMPLES, f);
  const children = look.layouts.disc.children;
  const at = children.findIndex((c) => c.colour === "paper");
  assert.ok(at >= 0);
  const { colour, ...label } = children[at];
  children[at] = {
    ...label,
    content: "label",
    child: { type: "solid", colour },
  };
  writeFileSync(join(dir, "records.json"), JSON.stringify(look));
  // a 64 × 64 PNG, green with a red mark in its top-left corner, beside the copy
  const image = await toPng(
    '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#00ff00"/><rect width="32" height="32" fill="#ff0000"/></svg>',
  );
  mkdirSync(join(dir, "images"));
  writeFileSync(join(dir, "images", "low-tide.png"), image);
  const href = `data:image/png;base64,${Buffer.from(image).toString("base64")}`;
  const items = parseCollection(original);
  const id = items[0].id;
  items[0] = { ...items[0], content: { label: "images/low-tide.png" } };
  writeFileSync(join(dir, "items.json"), formatCollection(items));
  const config = join(dir, "records.json"),
    itemsFile = join(dir, "items.json");
  t.diagnostic(
    `${id} names images/low-tide.png; draw and render run in ${elsewhere}`,
  );

  const drawn = moquette(
    elsewhere,
    "draw",
    config,
    "--layout",
    "disc",
    "--items",
    itemsFile,
    "--item",
    id,
  );
  assert.equal(drawn.code, 0, drawn.err);
  const images = (svg) =>
    [...svg.matchAll(/<image href="([^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual(images(drawn.out), [href]);
  t.diagnostic(
    `draw: the SVG's one <image> holds the file's ${image.length} bytes as a data: URL`,
  );
  const r = moquette(
    elsewhere,
    "render",
    config,
    "--items",
    itemsFile,
    "-o",
    "out",
  );
  assert.equal(r.code, 0, r.err);
  const out = join(elsewhere, "out");
  for (const f of files(out)) {
    const svg = readFileSync(join(out, f), "utf8");
    assert.deepEqual(
      images(svg),
      f === `${fileSafe(id)}-disc.svg` ? [href] : [],
      f,
    );
  }
  assert.equal(
    readFileSync(join(out, `${fileSafe(id)}-disc.svg`), "utf8"),
    `${drawn.out.trimEnd()}\n`,
  );
  t.diagnostic(
    `render: ${fileSafe(id)}-disc.svg is draw's SVG; no other file holds an <image>`,
  );
  // toPng, given no images, shows the mark in the label's top-left and green in its bottom-right
  const png = await toPng(drawn.out, {
    images: () => {
      throw new Error("toPng read an href");
    },
  });
  t.diagnostic(
    `toPng: the label at (232, 280) is ${pixel(png, 232, 280)}, at (368, 320) ${pixel(png, 368, 320)}`,
  );
  assert.deepEqual(pixel(png, 232, 280), [255, 0, 0, 255]);
  assert.deepEqual(pixel(png, 368, 320), [0, 255, 0, 255]);

  // the gallery page holds the image too
  const page = moquette(elsewhere, "gallery", config, "--items", itemsFile);
  assert.equal(page.code, 0, page.err);
  assert.equal(page.out.split(href).length, 2);
  t.diagnostic("gallery: the page holds the image once, as a data: URL");

  // --content is read from the working folder
  mkdirSync(join(elsewhere, "shots"));
  writeFileSync(join(elsewhere, "shots", "a.png"), image);
  const typed = moquette(
    elsewhere,
    "draw",
    config,
    "--layout",
    "disc",
    "--items",
    itemsFile,
    "--item",
    items[1].id,
    "--content",
    "label=shots/a.png",
  );
  assert.equal(typed.code, 0, typed.err);
  assert.deepEqual(images(typed.out), [href]);
  t.diagnostic(
    "--content label=shots/a.png reads ./shots/a.png from the working folder",
  );

  // --items - and --design: an item's paths, and --content's, are read from the working folder
  const piped = moquetteWith(
    elsewhere,
    formatCollection([{ ...items[1], content: { label: "./shots/a.png" } }]),
    "draw",
    config,
    "--layout",
    "disc",
    "--items",
    "-",
    "--item",
    items[1].id,
  );
  assert.equal(piped.code, 0, piped.err);
  assert.deepEqual(images(piped.out), [href]);
  const designed = moquette(
    elsewhere,
    "draw",
    config,
    "--layout",
    "disc",
    "--design",
    JSON.stringify(items[1].design),
    "--content",
    "label=shots/a.png",
  );
  assert.equal(designed.code, 0, designed.err);
  assert.deepEqual(images(designed.out), [href]);
  t.diagnostic(
    "--items - and --design read ./shots/a.png from the working folder",
  );

  // one path string in the item and in --content, for two images of one drawing: the typed one is the working
  // folder's file, the item's other image the series' file
  const blue = await toPng(
    '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#0000ff"/></svg>',
  );
  writeFileSync(join(dir, "a.png"), blue);
  writeFileSync(join(elsewhere, "a.png"), image);
  const pair = structuredClone(look);
  pair.layouts.pair = {
    type: "split",
    axis: "x",
    parts: [
      [0.5, { type: "cutout", shape: "circle", content: "label" }],
      ["*", { type: "cutout", shape: "circle", content: "back" }],
    ],
  };
  pair.sizes = { pair: [200, 100] };
  writeFileSync(join(dir, "pair.json"), JSON.stringify(pair));
  writeFileSync(
    join(dir, "pair-items.json"),
    formatCollection([
      { ...items[1], content: { label: "a.png", back: "a.png" } },
    ]),
  );
  const clash = moquette(
    elsewhere,
    "draw",
    join(dir, "pair.json"),
    "--layout",
    "pair",
    "--items",
    join(dir, "pair-items.json"),
    "--item",
    items[1].id,
    "--content",
    "label=a.png",
  );
  assert.equal(clash.code, 0, clash.err);
  assert.deepEqual(images(clash.out), [
    href,
    `data:image/png;base64,${Buffer.from(blue).toString("base64")}`,
  ]);
  t.diagnostic(
    "--content label=a.png beside an item's back: a.png: the label is the working folder's a.png, the back the series'",
  );

  // a path that leaves the folder is refused, in the items file and in --content
  writeFileSync(join(elsewhere, "a.png"), image);
  items[0] = { ...items[0], content: { label: "../a.png" } };
  writeFileSync(itemsFile, JSON.stringify(items));
  const refused = moquette(
    elsewhere,
    "draw",
    config,
    "--layout",
    "disc",
    "--items",
    itemsFile,
    "--item",
    id,
  );
  assert.notEqual(refused.code, 0);
  assert.match(
    refused.err,
    new RegExp(
      `item "${id}": image "label" is the path "\\.\\./a\\.png", which has a "\\.\\." segment`,
    ),
  );
  const typedOut = moquette(
    join(elsewhere, "shots"),
    "draw",
    config,
    "--layout",
    "disc",
    "--items",
    join(dir, "items.json"),
    "--item",
    items[1].id,
    "--content",
    "label=../a.png",
  );
  assert.notEqual(typedOut.code, 0);
  assert.match(typedOut.err, /has a "\.\." segment/);
  t.diagnostic(`../a.png is refused: ${refused.err.trim()}`);
});

test("changes and refit: a version upgrade and a look edit, seen and applied from the CLI (#161)", {
  skip,
}, (t) => {
  const dir = scratch(t);
  // without the picture layout, which moquette 0.3 can't read
  const look = withoutPicture(JSON.parse(readFileSync(CONFIG, "utf8")));
  for (const [k, f] of Object.entries(look.fonts))
    look.fonts[k] = join(EXAMPLES, f);
  const [major, minor] = version.split(".").map(Number);
  const mine = `${major}.${minor}`,
    other = `${major}.${minor + 1}`;
  const config = join(dir, "records.json"),
    items = join(dir, "items.json");
  writeFileSync(config, JSON.stringify({ ...look, moquette: other }));
  // and the series without its photo, which only the picture layout reads
  writeFileSync(
    items,
    formatCollection(
      parseCollection(original).map(({ content, ...item }) => item),
    ),
  );

  // a config naming another minor version is refused, naming changes --since
  const refused = moquette(
    dir,
    "draw",
    "records.json",
    "--layout",
    "sleeve",
    "--items",
    "items.json",
    "--item",
    "second-shift",
  );
  assert.equal(refused.code, 1);
  assert.equal(
    refused.err,
    `moquette draw: the look's designs were approved under moquette ${other}; this is ${mine}: list the items that draw differently with moquette changes <config> --items <file> --since <moquette>, then set the look's moquette to "${mine}"\n`,
  );
  t.diagnostic(`"moquette": "${other}": ${refused.err.trim()}`);

  // run from the repository, a module gives the previous version, moquette 0.3.0, the look as it takes it
  const former = "./test/fixtures/former-0.3.js";
  const since = moquette(
    ROOT,
    "changes",
    config,
    "--items",
    items,
    "--since",
    former,
  );
  assert.equal(since.code, 0, since.err);
  assert.equal(since.out, "no item draws differently\n");
  t.diagnostic(`changes --since ${former}: ${since.out.trim()}`);

  // a fixture package by its path: 0.3 with the rainbow pattern's step changed
  const fixture = "./test/fixtures/moquette-0.3-rainbow";
  const rainbow = moquette(
    ROOT,
    "changes",
    config,
    "--items",
    items,
    "--since",
    fixture,
  );
  assert.equal(rainbow.code, 0, rainbow.err);
  assert.equal(rainbow.out, "telephone-exchange  sleeve, disc\n");
  const json = moquette(
    ROOT,
    "changes",
    config,
    "--items",
    items,
    "--since",
    fixture,
    "--json",
  );
  assert.deepEqual(
    JSON.parse(json.out),
    result([{ id: "telephone-exchange", layouts: ["sleeve", "disc"] }]),
  );
  t.diagnostic(`changes --since ${fixture}: ${rainbow.out.trim()}`);

  // the designer sets the field to this version: draw passes
  writeFileSync(config, JSON.stringify({ ...look, moquette: mine }));
  const drawn = moquette(
    dir,
    "draw",
    "records.json",
    "--layout",
    "sleeve",
    "--items",
    "items.json",
    "--item",
    "second-shift",
  );
  assert.equal(drawn.code, 0, drawn.err);
  assert.match(drawn.out, /^<svg /);
  t.diagnostic(
    `"moquette": "${mine}": draw passes (${drawn.out.length} bytes of SVG)`,
  );

  // a look edit: the next config drops the petals pattern
  const next = structuredClone({ ...look, moquette: mine });
  delete next.patterns.petals;
  next.slots.primary = next.slots.primary.filter((p) => p !== "petals");
  writeFileSync(join(dir, "records.next.json"), JSON.stringify(next));
  const listed = moquette(
    dir,
    "changes",
    "records.json",
    "records.next.json",
    "--items",
    "items.json",
    "-o",
    "changes.html",
  );
  assert.equal(listed.code, 0, listed.err);
  assert.equal(
    listed.out,
    `for-auntie-lorna  error: the new look can't draw its design: "petals" is not a pattern here\n`,
  );
  t.diagnostic(`changes records.json records.next.json: ${listed.out.trim()}`);
  // the page draws it in each of its layouts: with the current look, and on the new side with the design refit gives it
  const page = readFileSync(join(dir, "changes.html"), "utf8");
  const shown = [
    ...page.matchAll(/<h2>([^<]*)<\/h2>((?:<figure.*?<\/figure>)*)/g),
  ].map(([, label, figures]) => [
    label,
    [...figures.matchAll(/<figcaption>([^<]*)<\/figcaption>/g)].map(
      (m) => m[1],
    ),
  ]);
  assert.deepEqual(shown, [
    ["for-auntie-lorna  sleeve", ["current", "renewed"]],
    ["for-auntie-lorna  disc", ["current", "renewed"]],
  ]);
  // each row's renewed drawing, as the page holds it (its width and height dropped)
  const renewedSvgs = [
    ...page.matchAll(
      /<figure[^>]*>(<svg(?:(?!<figure).)*?<\/svg>)<figcaption>renewed<\/figcaption>/g,
    ),
  ].map((m) => m[1]);
  assert.equal(renewedSvgs.length, 2);
  t.diagnostic(
    `-o changes.html: ${shown.map(([label, sides]) => `${label.replace("  ", " in ")} (${sides.join(", ")})`).join("; ")}`,
  );

  // refit renews for-auntie-lorna's design and changes no other line
  const before = readFileSync(items, "utf8");
  const refit = moquette(
    dir,
    "refit",
    "records.next.json",
    "--items",
    "items.json",
  );
  assert.equal(refit.code, 0, refit.err);
  assert.equal(refit.out, `renewed "for-auntie-lorna" in items.json\n`);
  const after = readFileSync(items, "utf8");
  const changed = after
    .split("\n")
    .filter((line, i) => line !== before.split("\n")[i]);
  assert.equal(after.split("\n").length, before.split("\n").length);
  assert.equal(changed.length, 1);
  const renewed = parseCollection(after).find(
    (item) => item.id === "for-auntie-lorna",
  ).design;
  const old = parseCollection(before).find(
    (item) => item.id === "for-auntie-lorna",
  ).design;
  // its contrast colour stays too, though the look has no role contrast
  assert.deepEqual(formerDesign(renewed), {
    ...old,
    patterns: { ...old.patterns, primary: renewed.patterns.primary },
  });
  assert.notEqual(renewed.patterns.primary, "petals");
  // the page's new side is the item refit stored, drawn with the new config at the same size and id prefix
  ["sleeve", "disc"].forEach((layout, n) => {
    const stored = moquette(
      dir,
      "draw",
      "records.next.json",
      "--layout",
      layout,
      "--items",
      "items.json",
      "--item",
      "for-auntie-lorna",
      "--id",
      `c${n}-1`,
    );
    assert.equal(stored.code, 0, stored.err);
    assert.equal(
      stored.out
        .trim()
        .replace(/ width="\d+(\.\d+)?" height="\d+(\.\d+)?"/, ""),
      renewedSvgs[n],
      layout,
    );
  });
  t.diagnostic(
    "the page's renewed sleeve and disc are, byte for byte, what draw gives for for-auntie-lorna with records.next.json after refit",
  );
  t.diagnostic(
    `refit: ${refit.out.trim()}; the one changed line is for-auntie-lorna's, primary "petals" → "${renewed.patterns.primary}", every other choice kept`,
  );

  // the new config against itself lists nothing
  const again = moquette(
    dir,
    "changes",
    "records.next.json",
    "records.next.json",
    "--items",
    "items.json",
  );
  assert.equal(again.code, 0, again.err);
  assert.equal(again.out, "no item draws differently\n");
  t.diagnostic(`changes records.next.json against itself: ${again.out.trim()}`);
  assert.deepEqual(files(dir), [
    "changes.html",
    "items.json",
    PHOTO,
    "records.json",
    "records.next.json",
  ]);
  t.diagnostic(
    "no config was written; the folder holds the two configs, items.json and changes.html",
  );

  // the CLI guide describes them
  const docs = readFileSync(CLI_DOCS, "utf8");
  for (const said of [
    "moquette changes <config> <new-config>",
    "--since <moquette>",
    "--sizes <layout>=<W>x<H>",
    "--json",
    "-o, --out <page.html>",
    "moquette refit <new-config>",
    "moquette changes <config> --items <file> --since <moquette>",
  ])
    assert.ok(docs.includes(said), said);
  assert.ok(!docs.includes("no `upgrading` option"));
  t.diagnostic(
    "docs/guide/cli.md describes changes, --since, --sizes, --json, -o, refit and the refusal",
  );
});

test("changes --since: an error hides no layout that differs, and a layout with no size is not compared (#183)", {
  skip,
}, (t) => {
  const dir = scratch(t);
  // records.json moved from 0.3 has gained the layouts picture and inner, and inner's fixed design
  const records = JSON.parse(readFileSync(CONFIG, "utf8"));
  for (const [k, f] of Object.entries(records.fonts))
    records.fonts[k] = join(EXAMPLES, f);
  const inner = JSON.parse(readFileSync(INNER, "utf8"));
  const look = {
    ...records,
    layouts: { ...records.layouts, ...inner.layouts },
    sizes: { ...records.sizes, ...inner.sizes },
    fixed: inner.fixed,
  };
  const config = join(dir, "records.json");
  writeFileSync(config, JSON.stringify(look));
  // the previous version, 0.3 with the rainbow pattern's step changed, is given the config from before they were added
  const { fonts, ...before } = withoutPicture(structuredClone(records));
  writeFileSync(join(dir, "before.json"), JSON.stringify(before));
  const rainbow = new URL(
    "./fixtures/moquette-0.3-rainbow/index.js",
    import.meta.url,
  );
  writeFileSync(
    join(dir, "previous.mjs"),
    `import { readFileSync } from "node:fs";
import { createGenerator as previous } from ${JSON.stringify(rainbow.href)};
const look = JSON.parse(readFileSync(new URL("before.json", import.meta.url), "utf8"));
export const createGenerator = ({ fonts }) => previous({ ...look, fonts });
`,
  );
  const id = "telephone-exchange";
  const changes = (...args) => {
    const r = moquette(
      dir,
      "changes",
      "records.json",
      "--items",
      "items.json",
      "--since",
      "./previous.mjs",
      ...args,
    );
    assert.equal(r.code, 0, r.err);
    return r.out;
  };
  const listed = changes("-o", "changes.html");
  const lines = listed.trimEnd().split("\n");
  assert.equal(
    lines[0],
    `fixed  error: the previous version's look has no layout "inner"`,
  );
  const mine = lines.filter((line) => line.startsWith(`${id}  `));
  assert.equal(mine.length, 2);
  assert.equal(mine[0], `${id}  sleeve, disc`);
  assert.equal(
    mine[1],
    `${id}  error: the previous version's look has no layout "picture"`,
  );
  // every other record has the picture error alone
  const ids = parseCollection(original).map((item) => item.id);
  assert.equal(lines.length, 1 + ids.length + 1);
  t.diagnostic(`changes --since: ${lines[0]}; ${mine.join("; ")}`);

  // --json is the object
  const json = JSON.parse(changes("--json"));
  assert.deepEqual(Object.keys(json), ["fixed", "items"]);
  assert.deepEqual(json.fixed.layouts, []);
  assert.deepEqual(
    json.fixed.errors.map((e) => e.layout),
    ["inner"],
  );
  assert.deepEqual(
    json.items.map((entry) => [
      entry.id,
      entry.layouts,
      entry.errors.map((e) => e.layout),
      entry.unsized,
    ]),
    ids.map((one) => [
      one,
      one === id ? ["sleeve", "disc"] : [],
      ["picture"],
      [],
    ]),
  );

  // the page draws each layout that differs or has an error, and no other
  const both = ["the previous version", "this version"];
  const rows = [
    ...readFileSync(join(dir, "changes.html"), "utf8").matchAll(
      /<h2>([^<]*)<\/h2>((?:<figure.*?<\/figure>)*)/g,
    ),
  ].map(([, label, figures]) => [
    label,
    [...figures.matchAll(/<figcaption>([^<]*)<\/figcaption>/g)].map(
      (m) => m[1],
    ),
  ]);
  assert.deepEqual(rows, [
    ["fixed  inner", ["this version"]],
    ...ids.flatMap((one) => [
      ...(one === id
        ? [
            [`${one}  sleeve`, both],
            [`${one}  disc`, both],
          ]
        : []),
      [`${one}  picture`, ["this version"]],
    ]),
  ]);
  t.diagnostic(`-o changes.html: ${rows.map(([label]) => label).join("; ")}`);

  // with no size for disc, it is not compared, and the sleeve still is
  const { disc, ...sizes } = look.sizes;
  writeFileSync(config, JSON.stringify({ ...look, sizes }));
  const without = changes()
    .split("\n")
    .filter((line) => line.startsWith(`${id}  `));
  assert.equal(without.length, 3);
  assert.equal(without[0], `${id}  sleeve`);
  assert.equal(without[1], mine[1]);
  assert.equal(without[2], `${id}  not compared: disc`);
  t.diagnostic(`without disc's size: ${without[0]}; ${without[2]}`);
});

// a JPEG's header up to its frame, w × h, with an Exif block whose orientation is `orientation`: enough for draw to
// read its size, or refuse it
const jpegHeader = (orientation, w, h) =>
  Uint8Array.from([
    // SOI, then APP1: "Exif\0\0", a big-endian TIFF header and one IFD entry, orientation (0x0112), a SHORT
    ...[0xff, 0xd8, 0xff, 0xe1, 0x00, 0x22],
    ...[0x45, 0x78, 0x69, 0x66, 0x00, 0x00],
    ...[0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08],
    ...[0x00, 0x01, 0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01],
    ...[0x00, orientation, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00],
    // SOF0: 8-bit samples, height, width, one component
    ...[0xff, 0xc0, 0x00, 0x0b, 0x08, h >> 8, h & 255, w >> 8, w & 255],
    ...[0x01, 0x01, 0x11, 0x00],
    ...[0xff, 0xd9],
  ]);

test("draw and render, run from another folder, show the part of an image an item names (#172 I16)", {
  skip,
}, async (t) => {
  const dir = scratch(t);
  const elsewhere = mkdtempSync(join(tmpdir(), "moquette-elsewhere-"));
  t.after(() => rmSync(elsewhere, { recursive: true, force: true }));
  // the records look as I15's check sets it: content: "label" on the paper label cutout, the paper its child
  const look = withoutPicture(JSON.parse(readFileSync(CONFIG, "utf8")));
  for (const [k, f] of Object.entries(look.fonts))
    look.fonts[k] = join(EXAMPLES, f);
  const children = look.layouts.disc.children;
  const at = children.findIndex((c) => c.colour === "paper");
  const { colour, ...label } = children[at];
  children[at] = {
    ...label,
    content: "label",
    child: { type: "solid", colour },
  };
  writeFileSync(join(dir, "records.json"), JSON.stringify(look));
  // a 160 × 80 PNG, green with a red square at 104–136 × 24–56, clear of every edge
  const image = await toPng(
    '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="80"><rect width="160" height="80" fill="#00ff00"/><rect x="104" y="24" width="32" height="32" fill="#ff0000"/></svg>',
  );
  mkdirSync(join(dir, "images"));
  writeFileSync(join(dir, "images", "low-tide.png"), image);
  const items = parseCollection(original);
  const id = items[0].id;
  const part = { src: "images/low-tide.png", show: [0.65, 0.3, 0.2, 0.4] };
  items[0] = { ...items[0], content: { label: part } };
  // the same item without the show, as a second item drawn as today
  items[1] = { ...items[1], content: { label: "images/low-tide.png" } };
  writeFileSync(join(dir, "items.json"), formatCollection(items));
  assert.deepEqual(
    parseCollection(readFileSync(join(dir, "items.json"), "utf8"))[0].content,
    { label: part },
  );
  const config = join(dir, "records.json"),
    itemsFile = join(dir, "items.json");
  t.diagnostic(
    `${id}'s label is ${JSON.stringify(part)}, the red square; ${items[1].id}'s is the whole image`,
  );
  const draw = (item) =>
    moquette(
      elsewhere,
      "draw",
      config,
      "--layout",
      "disc",
      "--items",
      itemsFile,
      "--item",
      item,
    );
  const drawn = draw(id);
  assert.equal(drawn.code, 0, drawn.err);
  t.diagnostic(
    `draw: ${drawn.out.match(/<image [^>]*?x="[^>]*>/)[0].replace(/href="[^"]*"/, 'href="…"')}`,
  );
  const r = moquette(
    elsewhere,
    "render",
    config,
    "--items",
    itemsFile,
    "-o",
    "out",
  );
  assert.equal(r.code, 0, r.err);
  const rendered = readFileSync(
    join(elsewhere, "out", `${fileSafe(id)}-disc.svg`),
    "utf8",
  );
  assert.equal(rendered, `${drawn.out.trimEnd()}\n`);
  for (const [what, svg] of [
    ["draw", drawn.out],
    ["render", rendered],
  ]) {
    const png = await toPng(svg);
    t.diagnostic(
      `toPng of ${what}: the label at (232, 280) is ${pixel(png, 232, 280)}, at (368, 320) ${pixel(png, 368, 320)}`,
    );
    assert.deepEqual(pixel(png, 232, 280), [255, 0, 0, 255]);
    assert.deepEqual(pixel(png, 368, 320), [255, 0, 0, 255]);
  }
  // without the show, the drawing is today's: the image's middle, green at (232, 280)
  const whole = draw(items[1].id);
  assert.equal(whole.code, 0, whole.err);
  assert.match(whole.out, /preserveAspectRatio="xMidYMid slice"/);
  const wholePng = await toPng(whole.out);
  t.diagnostic(
    `without the show: the label at (232, 280) is ${pixel(wholePng, 232, 280)}`,
  );
  assert.deepEqual(pixel(wholePng, 232, 280), [0, 255, 0, 255]);

  // refused: a JPEG turned by its EXIF orientation, a part past the image's edge, a show on an https: URL
  writeFileSync(join(dir, "images", "turned.jpg"), jpegHeader(6, 160, 80));
  const refusals = [
    [
      { src: "images/turned.jpg", show: [0.65, 0.3, 0.2, 0.4] },
      /image "label" is a path beside the collection, images\/turned\.jpg; its EXIF orientation is 6, not 1/,
    ],
    [
      { src: "images/low-tide.png", show: [0.9, 0.3, 0.2, 0.4] },
      /image "label" has show \[0\.9,0\.3,0\.2,0\.4\]; show is \[x, y, width, height\]/,
    ],
    [
      { src: "https://example.com/low-tide.png", show: [0.65, 0.3, 0.2, 0.4] },
      /image "label" has a show, so its src must be a path beside the collection or a data: URL/,
    ],
  ];
  for (const [value, message] of refusals) {
    items[0] = { ...items[0], content: { label: value } };
    writeFileSync(itemsFile, JSON.stringify(items));
    const refused = draw(id);
    assert.equal(refused.code, 1);
    assert.match(refused.err, new RegExp(`item "${id}": ${message.source}`));
    t.diagnostic(`${JSON.stringify(value)}: ${refused.err.trim()}`);
  }
});

test("draw and render show the whole of an image on the disc's paper label, with fit: 'contain' (#200 L10)", {
  skip,
}, async (t) => {
  const dir = scratch(t);
  const elsewhere = mkdtempSync(join(tmpdir(), "moquette-elsewhere-"));
  t.after(() => rmSync(elsewhere, { recursive: true, force: true }));
  // the paper label, a circle 162 across at the disc's centre, 300, 300, holds the item's label whole; the title, the
  // artist and the spindle hole over it are left out, so the image is seen
  const look = withoutPicture(JSON.parse(readFileSync(CONFIG, "utf8")));
  const children = look.layouts.disc.children;
  const at = children.findIndex((c) => c.colour === "paper");
  children.splice(at + 1);
  children[at] = { ...children[at], content: "label", fit: "contain" };
  for (const [k, f] of Object.entries(look.fonts))
    look.fonts[k] = join(EXAMPLES, f);
  const config = join(dir, "records.json"),
    itemsFile = join(dir, "items.json");
  writeFileSync(config, JSON.stringify(look));
  // a 160 × 80 PNG, green with a mark 16 across in each corner
  const marks = {
    "top left": [0, 0, "#ff0000"],
    "top right": [144, 0, "#0000ff"],
    "bottom left": [0, 64, "#ff00ff"],
    "bottom right": [144, 64, "#000000"],
  };
  const image = await toPng(
    `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="80"><rect width="160" height="80" fill="#00ff00"/>${Object.values(
      marks,
    )
      .map(
        ([x, y, c]) =>
          `<rect x="${x}" y="${y}" width="16" height="16" fill="${c}"/>`,
      )
      .join("")}</svg>`,
  );
  mkdirSync(join(dir, "images"));
  writeFileSync(join(dir, "images", "low-tide.png"), image);
  // the label's image is required, so every item names one
  const items = parseCollection(original).map((item) => ({
    ...item,
    content: { label: "images/low-tide.png" },
  }));
  const id = items[0].id;
  writeFileSync(itemsFile, formatCollection(items));
  const draw = () =>
    moquette(
      elsewhere,
      "draw",
      config,
      "--layout",
      "disc",
      "--items",
      itemsFile,
      "--item",
      id,
      "-o",
      "disc.svg",
    );
  const drawn = draw();
  assert.equal(drawn.code, 0, drawn.err);
  const svg = readFileSync(join(elsewhere, "disc.svg"), "utf8");
  const tag = svg.match(/<image [^>]*>/)[0].replace(/href="[^"]*"/, 'href="…"');
  t.diagnostic(`draw: ${tag}`);
  // 2 : 1 in the circle: 162 × 2/√5 wide
  const [x, y, w, h] = ["x", "y", "width", "height"].map((k) =>
    Number(tag.match(new RegExp(` ${k}="([^"]*)"`))[1]),
  );
  assert.ok(Math.abs(w - (162 * 2) / Math.sqrt(5)) < 0.05, tag);
  assert.ok(Math.abs(w / h - 2) < 0.001, tag);
  const png = await toPng(svg);
  for (const [corner, [mx, my, colour]] of Object.entries(marks)) {
    const px = Math.floor(x + ((mx + 8) / 160) * w),
      py = Math.floor(y + ((my + 8) / 80) * h);
    const seen = pixel(png, px, py);
    t.diagnostic(`the ${corner} mark at (${px}, ${py}): ${seen}`);
    assert.deepEqual(
      seen,
      [1, 3, 5]
        .map((i) => Number.parseInt(colour.slice(i, i + 2), 16))
        .concat(255),
      corner,
    );
  }
  // above the image, the label's paper
  const paper = look.roles.paper;
  const above = pixel(png, 300, Math.floor(y - 10));
  t.diagnostic(`above the image: ${above}; paper is ${paper}`);
  assert.deepEqual(
    above,
    [1, 3, 5]
      .map((i) => Number.parseInt(paper.slice(i, i + 2), 16))
      .concat(255),
  );
  const r = moquette(
    elsewhere,
    "render",
    config,
    "--items",
    itemsFile,
    "-o",
    "out",
  );
  assert.equal(r.code, 0, r.err);
  assert.equal(
    readFileSync(
      join(elsewhere, "out", `${fileSafe(id)}-disc.svg`),
      "utf8",
    ).trimEnd(),
    svg.trimEnd(),
  );

  // an https: image, whose size can't be read, is refused by name
  items[0].content = { label: "https://example.com/low-tide.png" };
  writeFileSync(itemsFile, formatCollection(items));
  const refused = draw();
  t.diagnostic(`an https: image: ${refused.err.trim()}`);
  assert.equal(refused.code, 1);
  assert.match(
    refused.err,
    new RegExp(
      `item "${id}": image "label" is a URL, https://example\\.com/low-tide\\.png; its cutout has fit: 'contain'`,
    ),
  );
});

test("changes --since -o draws an item with a framed image with the previous version, as changesSince compares it (#161, #172 I16)", {
  skip,
}, (t) => {
  const dir = scratch(t);
  // the records look without the picture layout, which moquette 0.3 can't read: 0.3's cutouts show no content, and its
  // draw refuses an image that isn't a string
  const look = withoutPicture(JSON.parse(readFileSync(CONFIG, "utf8")));
  for (const [k, f] of Object.entries(look.fonts))
    look.fonts[k] = join(EXAMPLES, f);
  const config = join(dir, "records.json"),
    itemsFile = join(dir, "items.json"),
    out = join(dir, "changes.html");
  writeFileSync(config, JSON.stringify(look));
  // telephone-exchange, the record the fixture's rainbow draws differently, with a framed label
  const id = "telephone-exchange";
  const part = { src: "images/low-tide.png", show: [0.65, 0.3, 0.2, 0.4] };
  const items = parseCollection(original).map((item) =>
    item.id === id ? { ...item, content: { label: part } } : item,
  );
  writeFileSync(itemsFile, formatCollection(items));
  t.diagnostic(`${id}'s label is ${JSON.stringify(part)}`);

  const fixture = "./test/fixtures/moquette-0.3-rainbow";
  const r = moquette(
    ROOT,
    "changes",
    config,
    "--items",
    itemsFile,
    "--since",
    fixture,
    "-o",
    out,
  );
  assert.equal(r.code, 0, r.err);
  assert.equal(r.out, `${id}  sleeve, disc\n`);
  t.diagnostic(`changes --since ${fixture}: ${r.out.trim()}`);

  // each row shows the previous version beside this version
  const page = readFileSync(out, "utf8");
  const rows = [
    ...page.matchAll(/<h2>([^<]*)<\/h2>((?:<figure.*?<\/figure>)*)/g),
  ].map(([, label, figures]) => [
    label,
    [
      ...figures.matchAll(
        /<figure[^>]*>(<svg(?:(?!<figure).)*?<\/svg>)<figcaption>([^<]*)<\/figcaption>/g,
      ),
    ].map((m) => [m[2], m[1]]),
  ]);
  assert.deepEqual(
    rows.map(([label, figures]) => [label, figures.map(([c]) => c)]),
    [
      [`${id}  sleeve`, ["the previous version", "this version"]],
      [`${id}  disc`, ["the previous version", "this version"]],
    ],
  );
  t.diagnostic(
    `-o: ${rows.map(([label, figures]) => `${label.replace("  ", " in ")} (${figures.map(([c]) => c).join(", ")})`).join("; ")}`,
  );

  // the library agrees: changesSince lists the item alike, and the page's drawings are both versions' drawings of it
  // with the image as its src string, as changesSince compares it
  const loaded = structuredClone(look);
  for (const [k, f] of Object.entries(loaded.fonts))
    loaded.fonts[k] = loadFont(readFileSync(f));
  const previous = rainbowOf(loaded),
    gen = createGenerator(loaded);
  assert.deepEqual(
    gen.changesSince(items, previous),
    result([{ id, layouts: ["sleeve", "disc"] }]),
  );
  const compared = {
    ...items.find((item) => item.id === id),
    content: { label: part.src },
  };
  const asShown = (svg) =>
    svg.replace(/ width="\d+(\.\d+)?" height="\d+(\.\d+)?"/, "");
  rows.forEach(([label, figures], n) => {
    const layout = label.split("  ")[1];
    const drawn = [previous, gen].map((g, side) =>
      asShown(
        g.draw(compared, layout, {
          size: look.sizes[layout],
          id: `c${n}-${side}`,
          [Symbol.for("moquette.draw.pathsAsWritten")]: true,
        }).svg,
      ),
    );
    assert.deepEqual(
      figures.map(([, svg]) => svg),
      drawn,
    );
  });
  // given the framed image as it is stored, the previous version can't draw the item: what the page lost
  assert.throws(
    () =>
      previous.draw(
        items.find((item) => item.id === id),
        "disc",
      ),
    /content\.label must be a string/,
  );
  t.diagnostic(
    `the page's previous drawings are the previous version's of ${JSON.stringify(compared.content)}`,
  );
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

test("draw writes the tables of a disc's picture in three tones, the darker accent first (#198 L8)", {
  skip,
}, (t) => {
  const dir = scratch(t);
  const look = JSON.parse(readFileSync(CONFIG, "utf8"));
  for (const [k, f] of Object.entries(look.fonts))
    look.fonts[k] = join(EXAMPLES, f);
  const photo = look.layouts.picture.children.find(
    (c) => c.content === "photo",
  );
  photo.duotone = ["ink", { darkFirst: ["a", "b"] }, "base"];
  writeFileSync(join(dir, "records.json"), JSON.stringify(look));
  const item = parseCollection(original).find((i) => i.content?.photo);
  const drawn = moquette(
    dir,
    "draw",
    "records.json",
    "--layout",
    "picture",
    "--items",
    "items.json",
    "--item",
    item.id,
  );
  assert.equal(drawn.code, 0, drawn.err);
  const tables = (svg) =>
    [...svg.matchAll(/tableValues="([^"]*)"/g)].map((m) => m[1]);
  const fonts = Object.fromEntries(
    Object.entries(look.fonts).map(([k, f]) => [k, loadFont(readFileSync(f))]),
  );
  const g = createGenerator({ ...look, fonts });
  const images = (path) => readFileSync(join(dir, path));
  const library = tables(g.draw(item, "picture", { images }).svg);
  assert.equal(library.length, 3);
  assert.deepEqual(tables(drawn.out), library);
  // the tables, from the design's own colours
  const { ink, a, b, base } = g.colours(item.design);
  const byContrast = [a, b].sort(
    (x, y) => contrast(y, "#ffffff") - contrast(x, "#ffffff"),
  );
  const channel = (hex, i) =>
    Math.round((parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255) * 1000) /
    1000;
  assert.deepEqual(
    library,
    [0, 1, 2].map((i) =>
      [ink, ...byContrast, base].map((c) => channel(c, i)).join(" "),
    ),
  );
  t.diagnostic(`${item.id}, picture: tables ${library.join(" | ")}`);
  // a run of one slot is refused, naming the cutout
  photo.duotone = ["ink"];
  writeFileSync(join(dir, "records.json"), JSON.stringify(look));
  const refused = moquette(dir, "draw", "records.json", "--layout", "picture");
  assert.equal(refused.code, 1);
  assert.match(refused.err, /layouts\.picture\.children\[\d\]\.duotone: /);
});

test("draw writes the library's SVG of a sleeve whose inks overprint and whose label is faded (#197 L7, #203 L13)", {
  skip,
}, (t) => {
  const dir = scratch(t);
  const look = JSON.parse(readFileSync(CONFIG, "utf8"));
  for (const [k, f] of Object.entries(look.fonts))
    look.fonts[k] = join(EXAMPLES, f);
  let slots = 0,
    labels = 0;
  look.layouts.sleeve = JSON.parse(
    JSON.stringify(look.layouts.sleeve),
    (_, n) => {
      if (n?.type === "fill" && n.slot === "primary") {
        slots++;
        return { ...n, overprint: "inks" };
      }
      if (n?.type === "over") {
        labels++;
        return { ...n, opacity: 0.7 };
      }
      return n;
    },
  );
  assert.deepEqual([slots, labels], [2, 2], "one of each in each alternative");
  writeFileSync(join(dir, "records.json"), JSON.stringify(look));
  const fonts = Object.fromEntries(
    Object.entries(look.fonts).map(([k, f]) => [k, loadFont(readFileSync(f))]),
  );
  const g = createGenerator({ ...look, fonts });
  const item = parseCollection(original).find((i) => i.design);
  const drawn = moquette(
    dir,
    "draw",
    "records.json",
    "--layout",
    "sleeve",
    "--items",
    "items.json",
    "--item",
    item.id,
  );
  assert.equal(drawn.code, 0, drawn.err);
  const { svg } = g.draw(item, "sleeve");
  assert.equal(drawn.out.trim(), svg);
  const plates = svg.split("<mask ").length - 1;
  assert.ok(plates > 1);
  assert.match(svg, /<g opacity="0\.7">/);
  t.diagnostic(`${item.id}, sleeve: ${plates} plates, the label at 0.7`);
});

test("records of two variants: compose, changes and refit equal the library's, and a record with no variant is refused (#101 D6)", {
  skip,
}, (t) => {
  const dir = scratch(t);
  // reissues: colours from six colours on their own paper; the others as they are
  const look = JSON.parse(readFileSync(CONFIG, "utf8"));
  for (const [name, f] of Object.entries(look.fonts))
    look.fonts[name] = join(EXAMPLES, f);
  const config = (file, reissue) => {
    const l = { ...look, variants: { original: {}, reissue } };
    writeFileSync(join(dir, file), JSON.stringify(l));
    const fonts = Object.fromEntries(
      Object.entries(l.fonts).map(([k, f]) => [k, loadFont(readFileSync(f))]),
    );
    return createGenerator({ ...l, fonts });
  };
  const six = ["cream", "tan", "sky", "chocolate", "forest", "denim"];
  const reissue = {
    palette: { colours: six },
    roles: { base: {}, paper: "#ffffff" },
  };
  const gen = config("records.json", reissue);
  const file = join(dir, "items.json");
  const read = () => parseCollection(readFileSync(file, "utf8"));
  const items = [
    ...parseCollection(original).map((item) => ({
      ...item,
      variant: "original",
    })),
    { id: "north-sea", variant: "reissue", text: { title: "North Sea" } },
    { id: "ferry-lights", variant: "original", text: { title: "Ferry" } },
    { id: "east-pier", variant: "reissue", text: { title: "East Pier" } },
  ];
  for (const item of items) item.text = { artist: "Ada Marsh", ...item.text };
  writeFileSync(file, formatCollection(items));

  // compose, as the library composes, the file keeping every variant
  const run = (...args) => moquette(dir, ...args, "--items", "items.json");
  const composed = run("compose", "records.json");
  assert.equal(composed.code, 0, composed.err);
  t.diagnostic(composed.out.trim());
  assert.equal(
    readFileSync(file, "utf8"),
    formatCollection(gen.compose(items).collection),
  );
  const stored = read();
  assert.deepEqual(
    stored.map((x) => x.variant),
    items.map((x) => x.variant),
  );
  for (const { variant, design } of stored)
    if (variant === "reissue")
      assert.ok(Object.values(design.colours).every((c) => six.includes(c)));

  // render draws each in its variant
  const rendered = run("render", "records.json", "-o", "out");
  assert.equal(rendered.code, 0, rendered.err);
  const images = (path) => readFileSync(join(dir, path));
  for (const item of stored)
    assert.equal(
      readFileSync(join(dir, "out", `${item.id}-sleeve.svg`), "utf8").trim(),
      gen.draw(item, "sleeve", { images }).svg,
    );

  // changes: another ink for reissues lists them alone, as the library does
  const next = config("next.json", {
    ...reissue,
    roles: { ...reissue.roles, ink: "#000000" },
  });
  const listed = run("changes", "records.json", "next.json", "--json");
  assert.equal(listed.code, 0, listed.err);
  assert.deepEqual(JSON.parse(listed.out), gen.changes(stored, next));
  const differ = JSON.parse(listed.out).items.filter((x) => x.layouts.length);
  assert.deepEqual(
    differ.map((x) => x.id),
    ["north-sea", "east-pier"],
  );

  // a record moved to reissue: changes lists it with an error, and refit renews it
  const moved = stored.map((x) =>
    x.id === "second-shift" ? { ...x, variant: "reissue" } : x,
  );
  writeFileSync(file, formatCollection(moved));
  const lines = run("changes", "records.json", "records.json");
  assert.match(
    lines.out,
    /^second-shift {2}error: the new look can't draw its design: /m,
  );
  const refitted = run("refit", "records.json");
  assert.equal(refitted.code, 0, refitted.err);
  assert.deepEqual(read(), gen.refit(moved).collection);
  assert.equal(read()[0].variant, "reissue");

  // a record with no variant isn't composed, and the file isn't written
  const before = formatCollection([...stored, { id: "unsorted" }]);
  writeFileSync(file, before);
  const none = run("compose", "records.json");
  assert.equal(none.code, 1);
  assert.match(
    none.err,
    /item "unsorted" names no variant, and the look has no defaultVariant; the variants are original, reissue/,
  );
  t.diagnostic(none.err.trim());
  assert.equal(readFileSync(file, "utf8"), before);
  const problem = run("changes", "records.json", "records.json");
  assert.equal(problem.code, 0);
  assert.ok(!problem.out.includes("unsorted"), "a draft is skipped");

  // --variant: for items named by ids, and for a bare design
  const named = moquette(
    dir,
    "compose",
    "records.json",
    "a",
    "b",
    "--variant",
    "reissue",
  );
  assert.equal(named.code, 0, named.err);
  assert.deepEqual(
    parseCollection(named.out),
    gen.compose([
      { id: "a", variant: "reissue" },
      { id: "b", variant: "reissue" },
    ]).collection,
  );
  const design = stored.find((x) => x.id === "north-sea").design;
  const bare = ["draw", "records.json", "--layout", "sleeve"];
  const alone = moquette(
    dir,
    ...bare,
    "--design",
    JSON.stringify(design),
    "--variant",
    "reissue",
  );
  assert.equal(alone.code, 0, alone.err);
  assert.equal(
    alone.out.trim(),
    gen.draw({ id: "cli", variant: "reissue", design }, "sleeve", {
      placeholders: true,
    }).svg,
  );
  const made = ["gallery", "records.json", "--count", "2"];
  assert.equal(moquette(dir, ...made, "--variant", "reissue").code, 0);
  assert.match(moquette(dir, ...made).err, /"item-1" names no variant/);
  const both = run("compose", "records.json", "--variant", "reissue");
  assert.equal(both.code, 1);
  assert.match(both.err, /the items in --items name their own/);

  // vocabulary lists them, and a config without variants has no such line
  const words = moquette(dir, "vocabulary", "records.json").out;
  assert.match(words, /^variants {3}original, reissue$/m);
  assert.ok(!moquette(dir, "vocabulary", CONFIG).out.includes("variants"));
});

test("the CLI reports an item's variant where the config doesn't read it or doesn't have it (#101 D6)", {
  skip,
}, (t) => {
  const dir = scratch(t);
  const file = join(dir, "items.json");
  const [first, second] = parseCollection(original);
  writeFileSync(
    file,
    formatCollection([{ ...first, variant: "reissue" }, second]),
  );
  const run = (...args) => {
    const r = moquette(dir, ...args);
    t.diagnostic(
      `${args[0]}: ${r.code} ${r.err.trim() || r.out.trim()}`.slice(0, 300),
    );
    return r;
  };
  // a config without variants: a field no layout reads, a warning, or an error with --strict
  const unread = `fields no layout reads:\n  item "${first.id}": variant\n`;
  const series = ["--items", "items.json"];
  for (const args of [
    ["render", CONFIG, ...series, "-o", "out"],
    ["gallery", CONFIG, ...series, "-o", "page.html"],
    [
      "draw",
      CONFIG,
      ...series,
      "--item",
      first.id,
      "--layout",
      "disc",
      "-o",
      "one.svg",
    ],
  ]) {
    const out = join(dir, args.at(-1));
    const strict = run(...args, "--strict");
    assert.equal(strict.code, 1);
    assert.ok(
      strict.err.startsWith(
        `moquette ${args[0]}: --strict: fields no layout reads; nothing was written:\n  item "${first.id}": variant\n`,
      ),
      strict.err,
    );
    assert.ok(!existsSync(out));
    const warned = run(...args);
    assert.equal(warned.code, 0);
    assert.equal(warned.err, `moquette ${args[0]}: warning: ${unread}`);
    assert.ok(existsSync(out));
  }
  // so is --variant, for items named or made on the command line and for a bare design
  const given = ["--variant", "reissue"];
  const composed = run("compose", CONFIG, "a", ...given);
  assert.equal(composed.code, 0);
  assert.equal(
    composed.err,
    'moquette compose: warning: fields no layout reads:\n  item "a": variant\n',
  );
  assert.equal(run("compose", CONFIG, "a").err, "");
  const design = JSON.stringify(first.design);
  for (const [args, who] of [
    [["render", CONFIG, "a", "-o", "ids"], 'item "a"'],
    [["gallery", CONFIG, "--count", "1", "-o", "made.html"], 'item "item-1"'],
    [
      [
        "draw",
        CONFIG,
        "--design",
        design,
        "--layout",
        "disc",
        "-o",
        "bare.svg",
      ],
      "the design",
    ],
  ]) {
    const warned = run(...args, ...given);
    assert.equal(warned.code, 0);
    assert.ok(
      warned.err.includes(`fields no layout reads:\n  ${who}: variant\n`),
      warned.err,
    );
    const strict = run(...args, ...given, "--strict");
    assert.equal(strict.code, 1);
  }

  // a config with variants: one it doesn't have, and none
  const look = JSON.parse(readFileSync(CONFIG, "utf8"));
  for (const [name, f] of Object.entries(look.fonts))
    look.fonts[name] = join(EXAMPLES, f);
  look.variants = { original: {}, reissue: {} };
  writeFileSync(join(dir, "records.json"), JSON.stringify(look));
  writeFileSync(
    file,
    formatCollection([{ ...first, variant: "gone" }, second]),
  );
  const listed = run("changes", CONFIG, "records.json", ...series).out;
  assert.match(
    listed,
    new RegExp(
      `^${first.id} {2}error: .*\n {2}unmatched: variant "gone"$`,
      "m",
    ),
  );
  assert.match(
    listed,
    new RegExp(`^${second.id} {2}error: .*\n {2}missing: variant$`, "m"),
  );
  // refit names them all, and the command once
  const refused = run("refit", "records.json", ...series);
  assert.equal(refused.code, 1);
  assert.ok(
    refused.err.startsWith(
      "moquette refit: 2 items name no variant the look has; give each one first:\n",
    ),
    refused.err,
  );
});

test("draw cuts a sheet round each record's title, its pad from the lines, whatever the title's length (#204 L14)", {
  skip,
}, (t) => {
  const dir = scratch(t);
  const look = JSON.parse(readFileSync(CONFIG, "utf8"));
  for (const [k, f] of Object.entries(look.fonts))
    look.fonts[k] = join(EXAMPLES, f);
  // the sleeve's titles, each put in a sheet of the paper
  const PAD = 0.05;
  let sheets = 0;
  const wrapped = (x) => {
    if (Array.isArray(x)) return x.map(wrapped);
    if (!x || typeof x !== "object") return x;
    if (x.type === "text" && x.field === "title") {
      sheets++;
      return {
        type: "cutout",
        shape: "square",
        size: "auto",
        stroke: "ink",
        strokeWidth: 1,
        child: {
          type: "over",
          children: [
            { type: "solid", colour: "paper" },
            { ...x, pad: PAD },
          ],
        },
      };
    }
    return Object.fromEntries(
      Object.entries(x).map(([k, y]) => [k, wrapped(y)]),
    );
  };
  look.layouts.sleeve = wrapped(look.layouts.sleeve);
  assert.ok(sheets > 0);
  writeFileSync(join(dir, "records.json"), JSON.stringify(look));
  const byLength = parseCollection(original).sort(
    (a, b) => a.text.title.length - b.text.title.length,
  );
  const fonts = Object.fromEntries(
    Object.entries(look.fonts).map(([k, f]) => [k, loadFont(readFileSync(f))]),
  );
  const g = createGenerator({ ...look, fonts });
  const widths = [byLength[0], byLength.at(-1)].map((item) => {
    const drawn = moquette(
      dir,
      "draw",
      "records.json",
      "--layout",
      "sleeve",
      "--items",
      "items.json",
      "--item",
      item.id,
    );
    assert.equal(drawn.code, 0, drawn.err);
    // the sheet's edge as the file draws it, against the lines the title is set on
    const edges = [
      ...drawn.out.matchAll(
        /<path d="M(\S+) (\S+?)L(\S+) \S+?L\S+ (\S+?)L[^"]*Z" fill="none" stroke/g,
      ),
    ].map((m) => m.slice(1).map(Number));
    assert.equal(edges.length, 1);
    const { regions } = g.geometry(item, "sleeve");
    const title = regions.find((r) => r.field === "title");
    const boxes = title.lines.map((l) => l.box),
      from = [0, 1].map((i) => Math.min(...boxes.map((b) => b[i]))),
      to = [0, 1].map((i) => Math.max(...boxes.map((b) => b[i] + b[i + 2])));
    // the pad is a fraction of the shorter side of the title's part of the sleeve, its width: .8 of the panel's .4
    const pad = PAD * 600 * 0.4 * 0.8;
    for (const [got, want] of [
      [edges[0][0], from[0] - pad],
      [edges[0][1], from[1] - pad],
      [edges[0][2], to[0] + pad],
      [edges[0][3], to[1] + pad],
    ])
      assert.ok(Math.abs(got - want) < 0.05, `${item.id}: ${got} not ${want}`);
    t.diagnostic(
      `${item.id}: ${title.lines.length} lines, sheet ${edges[0].join(" ")}, pad ${pad.toFixed(2)}`,
    );
    return edges[0][2] - edges[0][0];
  });
  assert.notEqual(widths[0], widths[1]);
});

test("draw writes the library's SVG of a sleeve whose title fills its panel (#239 L19)", {
  skip,
}, (t) => {
  const dir = scratch(t);
  const look = JSON.parse(readFileSync(CONFIG, "utf8"));
  for (const [k, f] of Object.entries(look.fonts))
    look.fonts[k] = join(EXAMPLES, f);
  let titles = 0;
  look.layouts.sleeve = JSON.parse(
    JSON.stringify(look.layouts.sleeve),
    (_, n) => {
      if (n?.type !== "text" || n.field !== "title") return n;
      titles++;
      return {
        ...n,
        fit: "fill",
        gap: 0.08,
        slight: ["at", "for"],
        colour: { value: "cycle", by: "line", values: ["a", "b"] },
        bar: { value: "cycle", by: "line", values: [null, "c"] },
        overprint: "inks",
      };
    },
  );
  assert.equal(titles, 2, "one in each alternative");
  writeFileSync(join(dir, "records.json"), JSON.stringify(look));
  const fonts = Object.fromEntries(
    Object.entries(look.fonts).map(([k, f]) => [k, loadFont(readFileSync(f))]),
  );
  const g = createGenerator({ ...look, fonts });
  for (const item of parseCollection(original)) {
    const drawn = moquette(
      dir,
      "draw",
      "records.json",
      "--layout",
      "sleeve",
      "--items",
      "items.json",
      "--item",
      item.id,
    );
    assert.equal(drawn.code, 0, drawn.err);
    assert.equal(drawn.out.trim(), g.draw(item, "sleeve").svg);
    assert.ok(drawn.out.includes("<mask "));
    const title = g
      .geometry(item, "sleeve")
      .regions.find((r) => r.field === "title");
    for (const { box } of title.lines)
      assert.ok(Math.abs(box[2] - title.box[2]) < 0.02);
    t.diagnostic(
      `${item.id}: ${title.lines.map((l) => `${l.text} in ${l.colour}`).join(" / ")}, stretched ${title.lines[0].stretch}`,
    );
  }
});

test("a named choice for the disc's paper: compose stores it, changes lists the records that hold a value removed, and refit chooses again (#108 D8)", {
  skip,
}, (t) => {
  const dir = scratch(t);
  const look = JSON.parse(readFileSync(CONFIG, "utf8"));
  for (const [name, f] of Object.entries(look.fonts))
    look.fonts[name] = join(EXAMPLES, f);
  writeFileSync(join(dir, "plain.json"), JSON.stringify(look));
  // the paper of the disc's label: small, as the look has it, or large
  const paper = look.layouts.disc.children.findIndex(
    (n) => n.type === "cutout" && n.colour === "paper",
  );
  const small = look.layouts.disc.children[paper].size;
  const config = (file, values) => {
    const l = structuredClone(look);
    l.choices = { label: values };
    l.layouts.disc.children[paper].size = {
      value: "byChoice",
      name: "label",
      values: Object.fromEntries(
        Object.entries({ small, large: 0.34 }).filter(([k]) =>
          values.includes(k),
        ),
      ),
    };
    writeFileSync(join(dir, file), JSON.stringify(l));
    const fonts = Object.fromEntries(
      Object.entries(l.fonts).map(([k, f]) => [k, loadFont(readFileSync(f))]),
    );
    return createGenerator({ ...l, fonts });
  };
  const gen = config("records.json", ["small", "large"]);
  const next = config("small.json", ["small"]);
  const file = join(dir, "items.json");
  const read = () => parseCollection(readFileSync(file, "utf8"));
  const run = (...args) => moquette(dir, ...args, "--items", "items.json");

  const words = moquette(dir, "vocabulary", "records.json").out;
  assert.match(words, /^choices {4}label: small, large$/m);
  assert.ok(!moquette(dir, "vocabulary", "plain.json").out.includes("choices"));

  // the records stored without it draw with `small`, as the look without the choice draws them
  const same = run("changes", "plain.json", "records.json", "--json");
  assert.equal(same.code, 0, same.err);
  assert.deepEqual(JSON.parse(same.out).items, []);

  // compose stores it on the records it gives designs, and leaves the others
  const drafts = parseCollection(original).map((item, i) => {
    if (i === 0) return item;
    const { design, ...rest } = item;
    return rest;
  });
  writeFileSync(file, formatCollection(drafts));
  const composed = run("compose", "records.json");
  assert.equal(composed.code, 0, composed.err);
  const stored = read();
  assert.deepEqual(stored, gen.compose(drafts).collection);
  assert.equal(stored[0].design.choices, undefined);
  const labels = stored.slice(1).map((x) => x.design.choices.label);
  t.diagnostic(`compose: labels ${labels.join(", ")}`);
  assert.ok(labels.includes("large"));
  assert.ok(labels.includes("small"));

  // `large` removed: changes lists the records that hold it, with an error
  const large = stored
    .filter((x) => x.design.choices?.label === "large")
    .map((x) => x.id);
  const lines = run("changes", "records.json", "small.json");
  assert.equal(lines.code, 0, lines.err);
  t.diagnostic(`changes: ${lines.out.trim()}`);
  assert.deepEqual(lines.out.match(/^\S+(?= {2}error)/gm), large);
  assert.match(
    lines.out,
    /error: the new look can't draw its design: "large" is not a value of the choice "label"/,
  );

  // refit chooses the label again on them, and stores `small` on the record that lacks it
  const refitted = run("refit", "small.json");
  assert.equal(refitted.code, 0, refitted.err);
  t.diagnostic(refitted.out.trim());
  for (const id of large) assert.ok(refitted.out.includes(`"${id}"`));
  assert.deepEqual(read(), next.refit(stored).collection);
  assert.deepEqual(
    read().map((x) => x.design),
    stored.map((x) => ({ ...x.design, choices: { label: "small" } })),
  );
});

test("a look with roles: compose equals the library's, vocabulary prints what each role can have, stored designs draw the same, and colours outside the roles are warned of (#238)", {
  skip,
}, (t) => {
  const dir = scratch(t);
  const look = JSON.parse(readFileSync(CONFIG, "utf8"));
  for (const [k, f] of Object.entries(look.fonts))
    look.fonts[k] = join(EXAMPLES, f);
  const save = () =>
    writeFileSync(join(dir, "records.json"), JSON.stringify(look));
  save();
  const loaded = ({ fonts, ...rest }) => ({
    ...rest,
    fonts: Object.fromEntries(
      Object.entries(fonts).map(([k, f]) => [k, loadFont(readFileSync(f))]),
    ),
  });
  const gen = createGenerator(loaded(look));
  const compose = () =>
    moquette(dir, "compose", "records.json", "--items", "items.json");
  assert.equal(compose().code, 0);
  const items = readFileSync(join(dir, "items.json"), "utf8");
  assert.equal(
    items,
    formatCollection(gen.compose(parseCollection(original)).collection),
  );

  // designs stored with base, accents and contrast draw as they did
  const stored = parseCollection(original).filter((x) => x.design);
  const old = former04(formerLook(loaded(look)));
  const images = (path) => readFileSync(join(EXAMPLES, path));
  for (const item of stored)
    for (const layout of Object.keys(look.sizes))
      assert.equal(
        gen.draw(item, layout, { images }).svg,
        old.draw(item, layout, { images }).svg,
        `${item.id} ${layout}`,
      );

  const words = moquette(dir, "vocabulary", "records.json");
  assert.equal(words.err, "");
  assert.ok(
    words.out.includes(`\nroles      base: ${gen.roles().base.join(", ")}\n`),
  );
  assert.match(words.out, /^ {11}ink: #2a1a12$/m);
  assert.deepEqual(
    JSON.parse(moquette(dir, "vocabulary", "records.json", "--json").out).roles,
    gen.roles(),
  );

  // a base no design can have is warned of by every command, and stored colours by those that draw, or refused by --strict
  look.roles.base = { from: ["cream", "tan", "chocolate"] };
  look.roles.a = { from: ["cream", "sky"], against: { base: 6 } };
  save();
  const next = createGenerator(loaded(look));
  assert.deepEqual(next.roles().base, ["chocolate"]);
  const never =
    /warning: colours no design can have in their role:\n {2}roles\.base\.from: cream, tan\n/;
  assert.match(moquette(dir, "vocabulary", "records.json").err, never);
  const [first] = stored;
  const draw = (...more) =>
    moquette(
      dir,
      "draw",
      "records.json",
      "--layout",
      "sleeve",
      "--items",
      "items.json",
      "--item",
      first.id,
      ...more,
    );
  const drawn = draw();
  assert.equal(drawn.code, 0, drawn.err);
  assert.match(drawn.err, never);
  const [problem] = next.problems(first);
  assert.equal(problem.kind, "colour");
  assert.match(
    drawn.err,
    new RegExp(
      `warning: colours that don't keep to the look's roles:\\n {2}item "${first.id}": ${problem.field} ${problem.value} `,
    ),
  );
  const strict = draw("--strict");
  assert.equal(strict.code, 1);
  assert.match(strict.err, /--strict: colours that don't keep to the look's/);
  assert.equal(strict.out, "");

  // with variants, a role every one replaces isn't warned of, and a variant's own list is, by its path
  look.roles.a = { against: { base: 1.5 } };
  look.variants = {
    one: { roles: { base: { from: ["chocolate"] } } },
    two: {
      roles: {
        base: { from: ["cream", "chocolate"] },
        a: { from: ["cream", "sky"], against: { base: 6 } },
      },
    },
  };
  save();
  assert.equal(
    moquette(dir, "vocabulary", "records.json").err,
    "moquette vocabulary: warning: colours no design can have in their role:\n  variants.two.roles.base.from: cream\n",
  );
});

test("a sleeve bent by a perturbation: compose stores no more than before, render writes the library's SVG, and changes lists what a strength changes (#263 L20)", {
  skip,
}, async (t) => {
  const dir = scratch(t);
  cpSync(join(EXAMPLES, "fonts"), join(dir, "fonts"), { recursive: true });
  const look = JSON.parse(readFileSync(CONFIG, "utf8"));
  const items = parseCollection(readFileSync(RECORDS, "utf8")).map(
    ({ images, content, ...item }) => item,
  );
  const drafts = items.map(({ design, ...item }) => item);
  delete look.layouts.picture;
  delete look.sizes.picture;
  // every pattern a sleeve may choose is stirred, by as much as the item's param says
  const bentBy = (otherwise) => ({
    ...look,
    patterns: Object.fromEntries(
      Object.entries(look.patterns).map(([name, child]) => [
        name,
        {
          type: "perturb",
          name: "stir",
          settings: {
            strength: { value: "param", name: "stirred", otherwise },
          },
          child,
        },
      ]),
    ),
  });
  const save = (name, config) =>
    writeFileSync(join(dir, name), JSON.stringify(config));
  const loaded = (config) =>
    createGenerator({
      ...config,
      fonts: Object.fromEntries(
        Object.entries(config.fonts).map(([k, f]) => [
          k,
          loadFont(readFileSync(join(EXAMPLES, f))),
        ]),
      ),
    });
  save("plain.json", look);
  save("still.json", bentBy(0));
  save("bent.json", bentBy(60));

  // the perturbation takes nothing from the choices, and adds none
  const composed = ["plain.json", "bent.json"].map((config) => {
    writeFileSync(join(dir, "items.json"), formatCollection(drafts));
    const r = moquette(dir, "compose", config, "--items", "items.json");
    assert.equal(r.code, 0, r.err);
    return readFileSync(join(dir, "items.json"), "utf8");
  });
  assert.equal(composed[1], composed[0]);
  const stored = parseCollection(composed[0]);

  const r = moquette(
    dir,
    "render",
    "bent.json",
    "--items",
    "items.json",
    "-o",
    "out",
  );
  assert.equal(r.code, 0, r.err);
  const written = files(join(dir, "out"));
  const gen = loaded(bentBy(60)),
    still = loaded(bentBy(0)),
    plain = loaded(look);
  for (const item of stored) {
    const { svg } = gen.draw(item, "sleeve");
    const file = written.find(
      (f) => f.includes(item.id) && f.includes("sleeve") && f.endsWith(".svg"),
    );
    assert.equal(readFileSync(join(dir, "out", file), "utf8"), `${svg}\n`);
    assert.equal(
      still.draw(item, "sleeve").svg,
      plain.draw(item, "sleeve").svg,
    );
    assert.notEqual(svg, plain.draw(item, "sleeve").svg);
  }

  // a ground goes on past the edges a bend draws in, so it fills the sleeve bent or not
  const flat = { type: "ground", colour: "a" };
  const [filled, stirred] = [
    flat,
    { type: "perturb", name: "stir", child: flat },
  ].map((child, i) => {
    save(`flat${i}.json`, {
      ...look,
      patterns: Object.fromEntries(
        Object.keys(look.patterns).map((k) => [k, child]),
      ),
    });
    const args = ["--items", "items.json", "-o", `flat${i}`];
    const r = moquette(dir, "render", `flat${i}.json`, ...args);
    assert.equal(r.code, 0, r.err);
    const file = files(join(dir, `flat${i}`)).find((f) => f.endsWith(".svg"));
    return readFileSync(join(dir, `flat${i}`, file), "utf8");
  });
  assert.notEqual(stirred, filled);
  const [a, b] = await Promise.all(
    [filled, stirred].map(async (svg) =>
      pixelRows(await toPng(svg, { width: 100 })),
    ),
  );
  a.forEach((row, y) => {
    row.forEach((n, x) => {
      assert.ok(Math.abs(n - b[y][x]) <= 32, `${x >> 2}, ${y}`);
    });
  });

  const changes = (next) =>
    moquette(dir, "changes", "plain.json", next, "--items", "items.json");
  const none = changes("still.json");
  assert.equal(none.err, "");
  assert.ok(!none.out.includes(stored[0].id), none.out);
  assert.ok(changes("bent.json").out.includes(stored[0].id));

  assert.match(
    moquette(dir, "vocabulary", "bent.json").out,
    /^perturbations tine, comb, wave, stir, fisheye, tilt, curls, drift, drop, sprinkle, wrap, engrave, lift, slices, rings, bookmatch, kaleidoscope$/m,
  );
  save("wrong.json", {
    ...look,
    patterns: {
      ...look.patterns,
      fan: { type: "perturb", name: "combe", child: look.patterns.fan },
    },
  });
  const wrong = moquette(dir, "vocabulary", "wrong.json");
  assert.equal(wrong.code, 1);
  assert.match(
    wrong.err,
    /patterns\.fan\.name: "combe" is not a perturbation; the library has tine/,
  );
});

test("one layout bends the pattern another draws as it is: render writes the library's SVG, and changes lists the bent layout (#263 L20)", {
  skip,
}, (t) => {
  const dir = scratch(t);
  cpSync(join(EXAMPLES, "fonts"), join(dir, "fonts"), { recursive: true });
  const look = JSON.parse(readFileSync(CONFIG, "utf8"));
  delete look.layouts.picture;
  delete look.sizes.picture;
  const items = parseCollection(readFileSync(RECORDS, "utf8")).map(
    ({ images, content, design, ...item }) => item,
  );
  /** a layout with a comb round every fill in it */
  const combed = (node, strength) => {
    if (Array.isArray(node)) return node.map((x) => combed(x, strength));
    if (node === null || typeof node !== "object") return node;
    if (node.type === "fill")
      return {
        type: "perturb",
        name: "comb",
        settings: { along: 0, strength },
        child: node,
      };
    return Object.fromEntries(
      Object.entries(node).map(([k, x]) => [k, combed(x, strength)]),
    );
  };
  const config = (strength) => ({
    ...look,
    layouts: {
      ...look.layouts,
      sleeve: combed(look.layouts.sleeve, strength),
    },
  });
  for (const [name, saved] of Object.entries({
    plain: look,
    still: config(0),
    bent: config(0.1),
  }))
    writeFileSync(join(dir, `${name}.json`), JSON.stringify(saved));
  writeFileSync(join(dir, "items.json"), formatCollection(items));
  const run = (...args) => {
    const r = moquette(dir, ...args, "--items", "items.json");
    assert.equal(r.code, 0, r.err);
    return r.out;
  };
  run("compose", "bent.json");
  const [first] = parseCollection(
    readFileSync(join(dir, "items.json"), "utf8"),
  );
  for (const name of ["plain", "still", "bent"])
    run("render", `${name}.json`, "-o", name);
  const drawn = (name) =>
    Object.fromEntries(
      files(join(dir, name))
        .filter((f) => f.endsWith(".svg"))
        .map((f) => [f, readFileSync(join(dir, name, f), "utf8")]),
    );
  const [plain, bent] = [drawn("plain"), drawn("bent")];
  assert.deepEqual(drawn("still"), plain);
  assert.deepEqual(Object.keys(bent), Object.keys(plain));
  const changed = Object.keys(plain).filter((f) => plain[f] !== bent[f]);
  assert.equal(changed.length, items.length);
  assert.ok(changed.every((f) => f.includes("sleeve")));

  const saved = config(0.1);
  const gen = createGenerator({
    ...saved,
    fonts: Object.fromEntries(
      Object.entries(saved.fonts).map(([k, f]) => [
        k,
        loadFont(readFileSync(join(EXAMPLES, f))),
      ]),
    ),
  });
  const file = changed.find((f) => f.includes(first.id));
  assert.equal(bent[file], `${gen.draw(first, "sleeve").svg}\n`);

  assert.ok(!run("changes", "plain.json", "still.json").includes(first.id));
  assert.match(
    run("changes", "plain.json", "bent.json"),
    new RegExp(`${first.id}.*sleeve`),
  );
});

test("a sleeve bent by the look's own perturbation: stored in the config, render writes the library's SVG, vocabulary lists it, and changes lists what a changed definition alters (#264 L21)", {
  skip,
}, (t) => {
  const dir = scratch(t);
  cpSync(join(EXAMPLES, "fonts"), join(dir, "fonts"), { recursive: true });
  const look = JSON.parse(readFileSync(CONFIG, "utf8"));
  delete look.layouts.picture;
  delete look.sizes.picture;
  // two combs, the second across the first, as deep as the item's param says
  const combed = (second) => ({
    settings: { along: 90, strength: 0.12 },
    moves: [
      {
        move: "use",
        name: "comb",
        settings: { along: "along", strength: "strength", alternate: true },
      },
      {
        move: "use",
        name: "comb",
        settings: {
          along: { relief: "subtract", of: ["along", 90] },
          strength: { relief: "multiply", of: ["strength", second] },
        },
      },
    ],
  });
  const marbled = (perturbations) => ({
    ...look,
    perturbations,
    patterns: Object.fromEntries(
      Object.entries(look.patterns).map(([name, child]) => [
        name,
        {
          type: "perturb",
          name: "marbled",
          settings: {
            strength: { value: "param", name: "combed", otherwise: 0 },
          },
          child,
        },
      ]),
    ),
  });
  const save = (name, config) =>
    writeFileSync(join(dir, name), JSON.stringify(config));
  save("plain.json", look);
  save("marbled.json", marbled({ marbled: combed(0.5) }));
  save("deeper.json", marbled({ marbled: combed(0.6) }));

  // one item of the series is combed
  const drafts = parseCollection(readFileSync(RECORDS, "utf8")).map(
      ({ images, content, design, ...item }) => item,
    ),
    { id } = drafts[1];
  drafts[1].params = { ...drafts[1].params, combed: 0.12 };
  writeFileSync(join(dir, "items.json"), formatCollection(drafts));
  const run = (...args) => {
    const r = moquette(dir, ...args, "--items", "items.json");
    assert.equal(r.code, 0, r.err);
    return r.out;
  };
  run("compose", "marbled.json");
  const items = parseCollection(readFileSync(join(dir, "items.json"), "utf8"));
  run("render", "marbled.json", "-o", "out");
  const written = files(join(dir, "out"));
  const [gen, plain] = [marbled({ marbled: combed(0.5) }), look].map((config) =>
    createGenerator({
      ...config,
      fonts: Object.fromEntries(
        Object.entries(config.fonts).map(([k, f]) => [
          k,
          loadFont(readFileSync(join(EXAMPLES, f))),
        ]),
      ),
    }),
  );
  for (const item of items) {
    const { svg } = gen.draw(item, "sleeve");
    const file = written.find(
      (f) => f.includes(item.id) && f.includes("sleeve") && f.endsWith(".svg"),
    );
    assert.equal(readFileSync(join(dir, "out", file), "utf8"), `${svg}\n`);
    assert.equal(svg === plain.draw(item, "sleeve").svg, item.id !== id);
  }

  assert.match(
    moquette(dir, "vocabulary", "marbled.json").out,
    /^perturbations .*, kaleidoscope, marbled$/m,
  );
  const changed = run("changes", "marbled.json", "deeper.json");
  for (const item of items)
    assert.equal(changed.includes(item.id), item.id === id, changed);

  const wrong = combed(0.5);
  wrong.moves[1].settings.strength.of[0] = "strenght";
  save("wrong.json", marbled({ marbled: wrong }));
  const refused = moquette(dir, "vocabulary", "wrong.json");
  assert.equal(refused.code, 1);
  assert.match(
    refused.err,
    /perturbations\.marbled\.moves\[1\]\.settings\.strength\.of\[0\]: no setting "strenght"; its settings are along, strength/,
  );
});

test("a sleeve calm on one side: a stored look fades its bend with a relief, compose keeps the designs, and render writes the library's SVG (#265 L22)", {
  skip,
}, (t) => {
  const dir = scratch(t);
  cpSync(join(EXAMPLES, "fonts"), join(dir, "fonts"), { recursive: true });
  const look = JSON.parse(readFileSync(CONFIG, "utf8"));
  delete look.layouts.picture;
  delete look.sizes.picture;
  const drafts = parseCollection(readFileSync(RECORDS, "utf8")).map(
    ({ images, content, design, ...item }) => item,
  );
  // none on the left, and as much as the item's param says from nine tenths of the shorter side
  const fading = (relief) => ({
    ...look,
    patterns: Object.fromEntries(
      Object.entries(look.patterns).map(([name, child]) => [
        name,
        {
          type: "perturb",
          name: "comb",
          settings: {
            strength: {
              relief: "multiply",
              of: [{ value: "param", name: "combed", otherwise: 0.14 }, relief],
            },
          },
          child,
        },
      ]),
    ),
  });
  const across = {
    relief: "ramp",
    of: { relief: "beside", along: 270, at: [0, 0] },
    from: 0.35,
    to: 0.9,
  };
  const save = (name, config) =>
    writeFileSync(join(dir, name), JSON.stringify(config));
  save("plain.json", look);
  save("calm.json", fading(across));
  const composed = ["plain.json", "calm.json"].map((config) => {
    writeFileSync(join(dir, "items.json"), formatCollection(drafts));
    const r = moquette(dir, "compose", config, "--items", "items.json");
    assert.equal(r.code, 0, r.err);
    return readFileSync(join(dir, "items.json"), "utf8");
  });
  assert.equal(composed[1], composed[0]);
  // one whose param is 0 is drawn as it is without the perturbation
  const [first, ...others] = parseCollection(composed[0]),
    items = [{ ...first, params: { ...first.params, combed: 0 } }, ...others];
  writeFileSync(join(dir, "items.json"), formatCollection(items));
  const r = moquette(
    dir,
    "render",
    "calm.json",
    "--items",
    "items.json",
    "-o",
    "out",
  );
  assert.equal(r.code, 0, r.err);
  const written = files(join(dir, "out"));
  const [gen, plain] = [fading(across), look].map((config) =>
    createGenerator({
      ...config,
      fonts: Object.fromEntries(
        Object.entries(config.fonts).map(([k, f]) => [
          k,
          loadFont(readFileSync(join(EXAMPLES, f))),
        ]),
      ),
    }),
  );
  for (const item of items) {
    const { svg } = gen.draw(item, "sleeve");
    const file = written.find(
      (f) => f.includes(item.id) && f.includes("sleeve") && f.endsWith(".svg"),
    );
    assert.equal(readFileSync(join(dir, "out", file), "utf8"), `${svg}\n`);
    assert.equal(
      svg === plain.draw(item, "sleeve").svg,
      item.id === first.id,
      item.id,
    );
  }

  save("wrong.json", fading({ ...across, to: 0.35 }));
  const wrong = moquette(dir, "vocabulary", "wrong.json");
  assert.equal(wrong.code, 1);
  assert.match(
    wrong.err,
    /patterns\.\w+\.settings\.strength\.of\[1\]: ramp's from and to must differ, not both be 0\.35/,
  );
});

test("a stored look with holes: render draws them in the items they are opened for, and changes lists what changed in them (#267 L24)", {
  skip,
}, (t) => {
  const dir = scratch(t);
  cpSync(join(EXAMPLES, "fonts"), join(dir, "fonts"), { recursive: true });
  const look = JSON.parse(readFileSync(CONFIG, "utf8"));
  delete look.layouts.picture;
  delete look.sizes.picture;
  // holes in every pattern, opened by the item's param, that hold a disc
  const holed = (holds) => ({
    ...look,
    patterns: Object.fromEntries(
      Object.entries(look.patterns).map(([name, child]) => [
        name,
        {
          type: "perturb",
          name: "sprinkle",
          settings: {
            across: 3,
            strength: { value: "param", name: "holes", otherwise: 0 },
            holds,
          },
          child,
        },
      ]),
    ),
  });
  const disc = (size) => ({
    type: "shape",
    kind: "circle",
    size,
    colour: "base",
  });
  for (const [name, saved] of Object.entries({
    plain: look,
    holed: holed(disc(0.5)),
    larger: holed(disc(0.6)),
    wrong: holed("base"),
  }))
    writeFileSync(join(dir, `${name}.json`), JSON.stringify(saved));
  const drafts = parseCollection(readFileSync(RECORDS, "utf8")).map(
      ({ images, content, design, ...item }) => item,
    ),
    { id } = drafts[1];
  drafts[1].params = { ...drafts[1].params, holes: 0.6 };
  writeFileSync(join(dir, "items.json"), formatCollection(drafts));
  const run = (...args) => {
    const r = moquette(dir, ...args, "--items", "items.json");
    assert.equal(r.code, 0, r.err);
    return r.out;
  };
  run("compose", "holed.json");
  const drawn = (name) => {
    run("render", `${name}.json`, "-o", name);
    return Object.fromEntries(
      files(join(dir, name))
        .filter((f) => f.includes("sleeve") && f.endsWith(".svg"))
        .map((f) => [f, readFileSync(join(dir, name, f), "utf8")]),
    );
  };
  const [opened, plain] = [drawn("holed"), drawn("plain")];
  assert.ok(Object.keys(opened).length > 1);
  // the holes are in the drawing of the one item, and the others are as they were
  for (const [file, svg] of Object.entries(opened))
    assert.equal(svg === plain[file], !file.includes(id), file);
  // what the holes hold is read, so a change to it is listed for that item
  const changed = run("changes", "holed.json", "larger.json");
  for (const item of drafts)
    assert.equal(changed.includes(item.id), item.id === id, changed);
  const refused = moquette(dir, "vocabulary", "wrong.json");
  assert.equal(refused.code, 1);
  assert.match(
    refused.err,
    /settings\.holds: sprinkle's holds must be a pattern node or false, not "base"; a colour is ground\('base'\)/,
  );
});
test("a stored look whose sleeves part round a label: render draws them, and changes lists the sleeves (#269 L26)", {
  skip,
}, (t) => {
  const dir = scratch(t);
  cpSync(join(EXAMPLES, "fonts"), join(dir, "fonts"), { recursive: true });
  const look = JSON.parse(readFileSync(CONFIG, "utf8"));
  delete look.layouts.picture;
  delete look.sizes.picture;
  const label = {
    type: "cutout",
    shape: "square",
    size: [0.5, 0.2],
    rotate: 5,
    colour: "base",
  };
  const parted = (node) => ({
    ...look,
    layouts: {
      ...look.layouts,
      sleeve: Object.fromEntries(
        Object.entries(look.layouts.sleeve).map(([k, side]) => [
          k,
          { ...node, children: [side, label] },
        ]),
      ),
    },
  });
  for (const [name, saved] of Object.entries({
    covered: parted({ type: "over" }),
    parted: parted({ type: "around" }),
    still: parted({ type: "around", strength: 0 }),
    wrong: parted({ type: "around", strength: 2 }),
  }))
    writeFileSync(join(dir, `${name}.json`), JSON.stringify(saved));
  const drafts = parseCollection(readFileSync(RECORDS, "utf8")).map(
    ({ images, content, design, ...item }) => item,
  );
  writeFileSync(join(dir, "items.json"), formatCollection(drafts));
  const run = (...args) => {
    const r = moquette(dir, ...args, "--items", "items.json");
    assert.equal(r.code, 0, r.err);
    return r.out;
  };
  run("compose", "covered.json");
  const drawn = (name) => {
    run("render", `${name}.json`, "-o", name);
    return Object.fromEntries(
      files(join(dir, name))
        .filter((f) => f.includes("sleeve") && f.endsWith(".svg"))
        .map((f) => [f, readFileSync(join(dir, name, f), "utf8")]),
    );
  };
  const [covered, sleeves, still] = ["covered", "parted", "still"].map(drawn);
  assert.ok(Object.keys(sleeves).length > 1);
  assert.deepEqual(still, covered);
  for (const [file, svg] of Object.entries(sleeves))
    assert.notEqual(svg, covered[file], file);
  const changed = run("changes", "covered.json", "parted.json");
  for (const { id } of drafts) assert.ok(changed.includes(id), changed);
  const refused = moquette(dir, "vocabulary", "wrong.json");
  assert.equal(refused.code, 1);
  assert.match(
    refused.err,
    /around's strength must be a number from 0 to 1, not 2/,
  );
});

test("a sleeve wrapped round a point: render writes the library's SVG, changes lists it, and a wrap in a wrap is refused (#263 L20)", {
  skip,
}, (t) => {
  const dir = scratch(t);
  cpSync(join(EXAMPLES, "fonts"), join(dir, "fonts"), { recursive: true });
  const look = JSON.parse(readFileSync(CONFIG, "utf8"));
  delete look.layouts.picture;
  delete look.sizes.picture;
  const items = parseCollection(readFileSync(RECORDS, "utf8"))
    .slice(0, 2)
    .map(({ images, content, design, ...item }) => item);
  const wrap = (child, settings) => ({
    type: "perturb",
    name: "wrap",
    ...(settings && { settings }),
    child,
  });
  /** a layout with each fill in it as `around` gives it */
  const each = (node, around) => {
    if (Array.isArray(node)) return node.map((x) => each(x, around));
    if (node === null || typeof node !== "object") return node;
    if (node.type === "fill") return around(node);
    return Object.fromEntries(
      Object.entries(node).map(([k, x]) => [k, each(x, around)]),
    );
  };
  const config = (around) => ({
    ...look,
    layouts: { ...look.layouts, sleeve: each(look.layouts.sleeve, around) },
  });
  const wrapped = config((fill) => wrap(fill, { round: 6 }));
  for (const [name, saved] of Object.entries({
    plain: look,
    wrapped,
    twice: config((fill) => wrap(wrap(fill))),
  }))
    writeFileSync(join(dir, `${name}.json`), JSON.stringify(saved));
  writeFileSync(join(dir, "items.json"), formatCollection(items));
  const run = (...args) => moquette(dir, ...args, "--items", "items.json");
  assert.equal(run("compose", "wrapped.json").code, 0);
  const [first] = parseCollection(
    readFileSync(join(dir, "items.json"), "utf8"),
  );
  const drawn = run("render", "wrapped.json", "-o", "wrapped");
  assert.equal(drawn.code, 0, drawn.err);
  const gen = createGenerator({
    ...wrapped,
    fonts: Object.fromEntries(
      Object.entries(wrapped.fonts).map(([k, f]) => [
        k,
        loadFont(readFileSync(join(EXAMPLES, f))),
      ]),
    ),
  });
  const file = files(join(dir, "wrapped")).find(
    (f) => f.includes(first.id) && f.endsWith("sleeve.svg"),
  );
  const svg = readFileSync(join(dir, "wrapped", file), "utf8");
  assert.equal(svg, `${gen.draw(first, "sleeve").svg}\n`);
  assert.match(
    run("changes", "plain.json", "wrapped.json").out,
    new RegExp(`${first.id}.*sleeve`),
  );
  const twice = run("render", "twice.json", "-o", "twice");
  assert.equal(twice.code, 1);
  assert.match(twice.err, /a wrap can't be drawn in the strip of another/);
});

test("an image printed through a pattern: moquette darkness stores what draw needs, once, and --check finds an image that was changed (#266)", {
  skip,
}, (t) => {
  const dir = scratch(t);
  cpSync(join(EXAMPLES, "fonts"), join(dir, "fonts"), { recursive: true });
  const look = JSON.parse(readFileSync(CONFIG, "utf8"));
  // lines fine enough for a photo, made thicker where it is dark, in a layout of their own
  look.patterns.lines = {
    type: "layers",
    children: [
      { type: "ground", colour: "base" },
      {
        type: "repeat",
        lattice: "row",
        size: 1 / 96,
        child: {
          type: "ground",
          colour: { value: "cycle", by: "column", values: ["ink", null] },
        },
      },
    ],
  };
  look.patterns.printed = {
    type: "perturb",
    name: "engrave",
    settings: { image: "photo" },
    child: { type: "ref", name: "lines", depth: 1 },
  };
  look.layouts.print = { type: "fill", pattern: "printed" };
  look.sizes.print = [240, 240];
  writeFileSync(join(dir, "records.json"), JSON.stringify(look));
  const stored = () => readFileSync(join(dir, "items.json"), "utf8"),
    before = stored(),
    items = ["records.json", "--items", "items.json"],
    draw = (...args) =>
      moquette(dir, "draw", ...items, "--item", "low-tide-at-margate", ...args);

  const refused = draw("--layout", "print");
  assert.equal(refused.code, 1);
  assert.match(
    refused.err,
    /item "low-tide-at-margate": layout "print" reads image "photo" as a relief, and it has no darkness; make it with toDarkness, or with moquette darkness/,
  );
  const picture = draw("--layout", "picture");
  assert.equal(picture.code, 0, picture.err);

  const darkness = (...args) => moquette(dir, "darkness", ...items, ...args);
  const unmeasured = darkness("--check");
  assert.equal(unmeasured.code, 1);
  assert.match(
    unmeasured.err,
    /--check: .*\n {2}item "low-tide-at-margate": image "photo" \(missing\)/,
  );
  assert.equal(stored(), before);

  const made = darkness();
  assert.equal(made.code, 0, made.err);
  assert.match(made.out, /item "low-tide-at-margate": image "photo" \(new\)/);
  const after = stored(),
    lines = after.split("\n"),
    changed = before
      .split("\n")
      .flatMap((line, i) => (line === lines[i] ? [] : [i]));
  assert.equal(changed.length, 1, "one item's line is written");
  const tide = parseCollection(after).find(
    (item) => item.id === "low-tide-at-margate",
  );
  assert.deepEqual(tide.content.photo.darkness.size, [1000, 909]);
  assert.equal(tide.content.photo.darkness.columns, 70);
  assert.equal(tide.content.photo.darkness.cells.length, 70 * 64);

  // the file draws with no code, and what only shows the image draws the bytes it drew
  const printed = draw("--layout", "print");
  assert.equal(printed.code, 0, printed.err);
  assert.match(printed.out, /stroke-width/);
  assert.equal(draw("--layout", "picture").out, picture.out);

  // a second run changes nothing
  const again = darkness();
  assert.equal(again.code, 0, again.err);
  assert.match(again.out, /is up to date; nothing to write/);
  assert.equal(stored(), after);
  assert.equal(darkness("--check").code, 0);
  const listed = moquetteWith(
    dir,
    after,
    "darkness",
    "records.json",
    "--items",
    "-",
  );
  assert.equal(listed.out, after);

  // another image under the same name
  writeFileSync(
    join(dir, PHOTO),
    readFileSync(
      new URL("../docs/public/photos/tU8OJ5pdCUQ.jpg", import.meta.url),
    ),
  );
  const swapped = darkness("--check");
  assert.equal(swapped.code, 1);
  assert.match(swapped.err, /item "low-tide-at-margate": image "photo"$/m);
  assert.equal(stored(), after);

  // one that can't be read: it is listed, and nothing is written
  rmSync(join(dir, PHOTO));
  const gone = darkness();
  assert.equal(gone.code, 1);
  assert.match(
    gone.err,
    /can't be measured; nothing was written:\n {2}item "low-tide-at-margate": image "photo": /,
  );
  assert.equal(stored(), after);
  // a name the look doesn't read, and a count out of range
  assert.match(darkness("--image", "sleeve").out, /nothing to write/);
  assert.match(darkness("--across", "4").err, /from 8 to 128/);

  // the same image in another size is another file
  const put = (file) =>
    writeFileSync(
      join(dir, PHOTO),
      readFileSync(new URL(`../docs/public/photos/${file}`, import.meta.url)),
    );
  put("tU8OJ5pdCUQ.jpg");
  assert.equal(darkness().code, 0);
  assert.equal(darkness("--check").code, 0);
  put("small/tU8OJ5pdCUQ.jpg");
  const smaller = darkness("--check");
  assert.equal(smaller.code, 1);
  assert.match(smaller.err, /item "low-tide-at-margate": image "photo"$/m);
});

test("a stored look with a cut: render slides the strips of the items it is asked for, and changes lists those a change to it alters (#268 L25)", {
  skip,
}, (t) => {
  const dir = scratch(t);
  cpSync(join(EXAMPLES, "fonts"), join(dir, "fonts"), { recursive: true });
  const look = JSON.parse(readFileSync(CONFIG, "utf8"));
  delete look.layouts.picture;
  delete look.sizes.picture;
  const sliced = (settings) => ({
    ...look,
    patterns: Object.fromEntries(
      Object.entries(look.patterns).map(([name, child]) => [
        name,
        {
          type: "perturb",
          name: "slices",
          settings: {
            strength: { value: "param", name: "slide", otherwise: 0 },
            ...settings,
          },
          child,
        },
      ]),
    ),
  });
  for (const [name, saved] of Object.entries({
    plain: look,
    sliced: sliced({}),
    wider: sliced({ spacing: 0.25 }),
    wrong: sliced({ spacing: 0 }),
  }))
    writeFileSync(join(dir, `${name}.json`), JSON.stringify(saved));
  const drafts = parseCollection(readFileSync(RECORDS, "utf8")).map(
      ({ images, content, design, ...item }) => item,
    ),
    { id } = drafts[1];
  drafts[1].params = { ...drafts[1].params, slide: 0.2 };
  writeFileSync(join(dir, "items.json"), formatCollection(drafts));
  const run = (...args) => {
    const r = moquette(dir, ...args, "--items", "items.json");
    assert.equal(r.code, 0, r.err);
    return r.out;
  };
  run("compose", "sliced.json");
  const [cut, plain] = ["sliced", "plain"].map((name) => {
    run("render", `${name}.json`, "-o", name);
    return Object.fromEntries(
      files(join(dir, name))
        .filter((f) => f.includes("sleeve") && f.endsWith(".svg"))
        .map((f) => [f, readFileSync(join(dir, name, f), "utf8")]),
    );
  });
  assert.ok(Object.keys(cut).length > 1);
  for (const [file, svg] of Object.entries(cut))
    assert.equal(svg === plain[file], !file.includes(id), file);
  const changed = run("changes", "sliced.json", "wider.json");
  for (const item of drafts)
    assert.equal(changed.includes(item.id), item.id === id, changed);
  const refused = moquette(dir, "vocabulary", "wrong.json");
  assert.equal(refused.code, 1);
  assert.match(refused.err, /slices' spacing must be above 0, not 0/);
});
