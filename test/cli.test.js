import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  readdirSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { spawn, spawnSync } from "node:child_process";
import { main } from "../cli/main.js";
import {
  createGenerator,
  loadFont,
  formatCollection,
  parseCollection,
} from "../src/index.js";

const EXAMPLE = fileURLToPath(
  new URL("../examples/indigo.json", import.meta.url),
);
const config = JSON.parse(readFileSync(EXAMPLE, "utf8"));
const gen = createGenerator(config);

/** run the CLI in-process; returns { code, out, err } */
async function cli(
  args,
  { cwd = mkdtempSync(join(tmpdir(), "cc-")), stdin = "" } = {},
) {
  let out = "",
    err = "";
  const code = await main(args, {
    cwd,
    stdin: Readable.from([stdin]),
    stdout: {
      write: (s) => {
        out += s;
      },
    },
    stderr: {
      write: (s) => {
        err += s;
      },
    },
  });
  return { code, out, err, cwd };
}

test("init writes a starter config that the other commands accept, and will not overwrite it", async () => {
  const a = await cli(["init"]);
  assert.equal(a.code, 0);
  const file = join(a.cwd, "moquette.json");
  assert.ok(
    createGenerator(JSON.parse(readFileSync(file, "utf8"))).vocabulary.layouts
      .length >= 4,
  );
  const again = await cli(["init"], { cwd: a.cwd });
  assert.equal(again.code, 1);
  assert.match(again.err, /already exists; pass --force/);
  assert.equal((await cli(["init", "--force"], { cwd: a.cwd })).code, 0);
});

test("vocabulary lists what the generator can use", async () => {
  const text = await cli(["vocabulary", EXAMPLE]);
  assert.equal(text.code, 0);
  assert.match(text.out, /^colours +indigo, sumi/m);
  assert.match(text.out, /^layouts +poster, card-front/m);
  assert.match(text.out, /^fonts +/m);
  const json = await cli(["vocabulary", EXAMPLE, "--json"]);
  assert.deepEqual(JSON.parse(json.out), {
    ...gen.vocabulary,
    roles: gen.roles(),
  });
});

// a series as an items file: drafts and an item with a stored design, as formatCollection writes it
const SERIES = [
  { id: "first", data: { title: "First" } },
  { id: "second", data: { slug: "/second", n: 2 } },
  { id: "third", sizes: { poster: [100, 140] } },
];
const [S] = gen.compose([{ id: "s" }]).collection;
/** a folder holding `items.json` with the given items */
function seriesIn(items, file = "items.json") {
  const cwd = mkdtempSync(join(tmpdir(), "cc-"));
  writeFileSync(join(cwd, file), formatCollection(items));
  return cwd;
}

test("compose gives every draft in an items file a design, in the series' order, and writes the file back", async () => {
  const stored = gen.compose([{ id: "kept" }]).collection[0];
  const items = [SERIES[0], stored, SERIES[1], SERIES[2]];
  const cwd = seriesIn(items);
  const before = readFileSync(join(cwd, "items.json"), "utf8");
  const r = await cli(["compose", EXAMPLE, "--items", "items.json"], { cwd });
  assert.equal(r.code, 0, r.err);
  assert.equal(r.err, "");
  const after = readFileSync(join(cwd, "items.json"), "utf8");
  // the file is the library's collection, as formatCollection writes it
  assert.equal(after, formatCollection(gen.compose(items).collection));
  const written = parseCollection(after);
  assert.deepEqual(written[1], stored, "a stored design is unchanged");
  written.forEach((item, n) => {
    const { design, ...rest } = item;
    assert.ok(design);
    assert.deepEqual(
      rest,
      Object.fromEntries(
        Object.entries(items[n]).filter(([k]) => k !== "design"),
      ),
    );
  });
  // a second compose changes nothing
  const again = await cli(["compose", EXAMPLE, "--items", "items.json"], {
    cwd,
  });
  assert.equal(again.code, 0, again.err);
  assert.equal(readFileSync(join(cwd, "items.json"), "utf8"), after);
  // the diff adds a design to each draft's line and changes no other line
  const [a, b] = [before, after].map((t) => t.split("\n"));
  assert.equal(a.length, b.length);
  const changed = a.flatMap((line, n) => (line === b[n] ? [] : [n]));
  assert.deepEqual(changed, [1, 3, 4]);
  for (const n of changed) {
    const id = JSON.parse(a[n].replace(/,$/, "")).id;
    const design = written.find((item) => item.id === id).design;
    assert.equal(
      b[n],
      a[n].replace(/}(,?)$/, `,"design":${JSON.stringify(design)}}$1`),
    );
  }
});

test("compose from stdin or from ids prints the collection, and writes no file", async () => {
  const expected = formatCollection(gen.compose(SERIES).collection);
  const piped = await cli(["compose", EXAMPLE, "--items", "-"], {
    stdin: formatCollection(SERIES),
  });
  assert.equal(piped.code, 0, piped.err);
  assert.equal(piped.out, expected);
  assert.deepEqual(readdirSync(piped.cwd), []);
  const ids = await cli(["compose", EXAMPLE, "a", "b"]);
  assert.equal(
    ids.out,
    formatCollection(gen.compose([{ id: "a" }, { id: "b" }]).collection),
  );
  assert.deepEqual(readdirSync(ids.cwd), []);
});

test("an items file with 0.1's seed or pinned, or that isn't a collection, is refused as checkCollection refuses it", async () => {
  const cases = [
    [
      [{ seed: "a" }],
      /items\.json: the item at place 0 has "seed"; an item is named by "id"/,
    ],
    [
      [{ id: "a", pinned: { base: "indigo" } }],
      /items\.json: item "a" has "pinned"; an item has a whole design or none: store it as "design"/,
    ],
    [["a"], /items\.json: the item at place 0 is "a", not an object/],
    [[{ id: "a" }, { id: "a" }], /item "a" appears twice/],
    [
      [{ id: "a", text: { title: 3 } }],
      /item "a": text\.title must be a string/,
    ],
    [{ id: "a" }, /a collection must be a list of items/],
  ];
  for (const command of ["compose", "render", "gallery", "draw"])
    for (const [items, message] of cases) {
      const cwd = mkdtempSync(join(tmpdir(), "cc-"));
      writeFileSync(join(cwd, "items.json"), JSON.stringify(items));
      const r = await cli(
        [command, EXAMPLE, "--items", "items.json"].concat(
          command === "draw"
            ? ["--item", "a", "--layout", "poster"]
            : command === "compose"
              ? []
              : ["-o", "out"],
        ),
        { cwd },
      );
      assert.equal(r.code, 1, `${command} ${JSON.stringify(items)}`);
      assert.match(r.err, message);
      assert.equal(
        readFileSync(join(cwd, "items.json"), "utf8"),
        JSON.stringify(items),
      );
      assert.ok(!existsSync(join(cwd, "out")));
    }
  const bad = await cli(["compose", EXAMPLE, "--items", "-"], { stdin: "[" });
  assert.match(bad.err, /stdin: the collection isn't valid JSON/);
});

test("compose, render and gallery refuse an items file that holds no items, naming the file", async () => {
  for (const command of ["compose", "render", "gallery"]) {
    const extra = command === "compose" ? [] : ["-o", "out"];
    const cwd = mkdtempSync(join(tmpdir(), "cc-"));
    writeFileSync(join(cwd, "items.json"), "[]");
    const r = await cli([command, EXAMPLE, "--items", "items.json", ...extra], {
      cwd,
    });
    assert.equal(r.code, 1, command);
    assert.match(r.err, /items\.json holds no items/);
    assert.doesNotMatch(r.err, /give some ids/);
    assert.equal(readFileSync(join(cwd, "items.json"), "utf8"), "[]");
    assert.ok(!existsSync(join(cwd, "out")));
    const piped = await cli([command, EXAMPLE, "--items", "-", ...extra], {
      stdin: "[]",
    });
    assert.equal(piped.code, 1, `${command} from stdin`);
    assert.match(piped.err, /stdin holds no items/);
  }
});

test("render draws stored designs into <id>-<layout>.svg, and never writes the items file or designs.json", async () => {
  const items = gen.compose(SERIES).collection;
  const cwd = seriesIn(items);
  const r = await cli(
    [
      "render",
      EXAMPLE,
      "--items",
      "items.json",
      "--layouts",
      "poster,divider",
      "-o",
      "out",
    ],
    { cwd },
  );
  assert.equal(r.code, 0, r.err);
  assert.equal(r.err, "");
  assert.match(r.out, /wrote 6 SVG files to out/);
  assert.deepEqual(readdirSync(join(cwd, "out")).sort(), [
    "first-divider.svg",
    "first-poster.svg",
    "second-divider.svg",
    "second-poster.svg",
    "third-divider.svg",
    "third-poster.svg",
  ]);
  for (const item of items)
    assert.equal(
      readFileSync(join(cwd, "out", `${item.id}-poster.svg`), "utf8").trim(),
      gen.draw(item, "poster").svg,
    );
  assert.equal(
    readFileSync(join(cwd, "items.json"), "utf8"),
    formatCollection(items),
  );
});

test("render and gallery draw a draft with the design it gets on this run, warn that it isn't stored, and leave the file as it was", async () => {
  const stored = gen.compose([{ id: "kept" }]).collection[0];
  const items = [stored, ...SERIES];
  const composed = gen.compose(items).collection;
  const cwd = seriesIn(items);
  const r = await cli(
    [
      "render",
      EXAMPLE,
      "--items",
      "items.json",
      "--layouts",
      "badge",
      "-o",
      "out",
    ],
    { cwd },
  );
  assert.equal(r.code, 0, r.err);
  assert.match(
    r.err,
    /^moquette render: warning: 3 items have no design: "first", "second", "third"; .*aren't stored/,
  );
  for (const item of composed)
    assert.equal(
      readFileSync(join(cwd, "out", `${item.id}-badge.svg`), "utf8").trim(),
      gen.draw(item, "badge").svg,
    );
  const g = await cli(
    ["gallery", EXAMPLE, "--items", "items.json", "-o", "page.html"],
    { cwd },
  );
  assert.equal(g.code, 0, g.err);
  assert.match(g.err, /^moquette gallery: warning: 3 items have no design/);
  assert.equal(
    readFileSync(join(cwd, "items.json"), "utf8"),
    formatCollection(items),
  );
});

test("with --strict, render and gallery list every draft, exit 1 and write nothing", async () => {
  const stored = gen.compose([{ id: "kept" }]).collection[0];
  const cwd = seriesIn([SERIES[0], stored, SERIES[1]]);
  for (const args of [
    ["render", EXAMPLE, "--items", "items.json", "--strict", "-o", "out"],
    ["gallery", EXAMPLE, "--items", "items.json", "--strict", "-o", "out"],
    ["render", EXAMPLE, "a", "--strict", "-o", "out"],
    ["gallery", EXAMPLE, "--count", "2", "--strict", "-o", "out"],
  ]) {
    const r = await cli(args, { cwd });
    assert.equal(r.code, 1, args.join(" "));
    assert.match(
      r.err,
      args.includes("items.json")
        ? /--strict: 2 items have no design: "first", "second"/
        : args[0] === "render"
          ? /--strict: an item has no design: "a"/
          : /--strict: 2 items have no design: "item-1", "item-2"/,
    );
    assert.ok(!existsSync(join(cwd, "out")));
  }
  // with every design stored, --strict draws as without it
  const done = seriesIn(gen.compose(SERIES).collection);
  const ok = await cli(
    [
      "render",
      EXAMPLE,
      "--items",
      "items.json",
      "--strict",
      "--layouts",
      "tile",
      "-o",
      "out",
    ],
    { cwd: done },
  );
  assert.equal(ok.code, 0, ok.err);
  assert.equal(ok.err, "");
});

test("render and gallery draw each item in every layout it has a size for: its own sizes, else the config's", async () => {
  // the look has sizes for poster and badge; the items add tile, or change poster's
  const cwd = mkdtempSync(join(tmpdir(), "cc-"));
  writeFileSync(
    join(cwd, "look.json"),
    JSON.stringify({
      ...config,
      sizes: { poster: [420, 594], badge: [240, 240] },
    }),
  );
  const look = createGenerator({
    ...config,
    sizes: { poster: [420, 594], badge: [240, 240] },
  });
  const items = look.compose([
    { id: "plain" },
    { id: "big", sizes: { poster: [840, 1188], tile: [100, 100] } },
  ]).collection;
  writeFileSync(join(cwd, "items.json"), formatCollection(items));
  const r = await cli(
    ["render", "look.json", "--items", "items.json", "-o", "out"],
    {
      cwd,
    },
  );
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(readdirSync(join(cwd, "out")).sort(), [
    "big-badge.svg",
    "big-poster.svg",
    "big-tile.svg",
    "plain-badge.svg",
    "plain-poster.svg",
  ]);
  assert.match(
    readFileSync(join(cwd, "out", "big-poster.svg"), "utf8"),
    /^<svg [^>]*viewBox="0 0 840 1188"/,
  );
  assert.match(
    readFileSync(join(cwd, "out", "plain-poster.svg"), "utf8"),
    /^<svg [^>]*viewBox="0 0 420 594"/,
  );
  const g = await cli(
    ["gallery", "look.json", "--items", "items.json", "-o", "page.html"],
    {
      cwd,
    },
  );
  assert.equal(g.code, 0, g.err);
  const rows = readFileSync(join(cwd, "page.html"), "utf8")
    .split("<section>")
    .slice(1)
    .map((row) => (row.match(/<svg /g) || []).length);
  assert.deepEqual(rows, [2, 3]);
  // a layout given with --layouts that has no size for an item is an error naming both, before anything is written
  const missing = await cli(
    [
      "render",
      "look.json",
      "--items",
      "items.json",
      "--layouts",
      "poster,tile",
      "-o",
      "o2",
    ],
    { cwd },
  );
  assert.equal(missing.code, 1);
  assert.match(
    missing.err,
    /item "plain" has no size for layout "tile": add it to the item's sizes or the config's sizes/,
  );
  assert.ok(!existsSync(join(cwd, "o2")));
  // an item with no size for any layout, and a size for a layout the config doesn't have
  writeFileSync(
    join(cwd, "bare.json"),
    JSON.stringify({ ...config, sizes: {} }),
  );
  const none = await cli(["render", "bare.json", "a", "-o", "o3"], { cwd });
  assert.match(none.err, /item "a" has no layouts to draw/);
  writeFileSync(
    join(cwd, "odd.json"),
    formatCollection([{ id: "a", sizes: { nope: [1, 1] } }]),
  );
  const odd = await cli(["gallery", EXAMPLE, "--items", "odd.json"], { cwd });
  assert.match(odd.err, /"nope" is not one of this config's layouts/);
});

test("draw draws a stored item, or a bare design, with values of one drawing laid over the item's", async () => {
  const items = gen.compose([
    { id: "post-1", sizes: { tile: [50, 50] } },
    { id: "draft" },
  ]).collection;
  delete items[1].design;
  const cwd = seriesIn(items);
  const draw = (args, stdin) => cli(["draw", EXAMPLE, ...args], { cwd, stdin });
  const stored = await draw([
    "--items",
    "items.json",
    "--item",
    "post-1",
    "--layout",
    "poster",
  ]);
  assert.equal(stored.code, 0, stored.err);
  assert.equal(stored.out.trim(), gen.draw(items[0], "poster").svg);
  // the item's own size, then --size
  assert.equal(
    (
      await draw([
        "--items",
        "items.json",
        "--item",
        "post-1",
        "--layout",
        "tile",
      ])
    ).out.trim(),
    gen.draw(items[0], "tile").svg,
  );
  const over = await draw([
    "--items",
    "items.json",
    "--item",
    "post-1",
    "--layout",
    "tile",
    "--size",
    "100x100",
    "--id",
    "x",
    "-o",
    "tile.svg",
  ]);
  assert.equal(over.code, 0, over.err);
  assert.equal(
    readFileSync(join(cwd, "tile.svg"), "utf8"),
    gen.draw(items[0], "tile", { size: [100, 100], id: "x" }).svg,
  );
  // from stdin
  assert.equal(
    (
      await draw(
        ["--items", "-", "--item", "post-1", "--layout", "poster"],
        formatCollection(items),
      )
    ).out.trim(),
    gen.draw(items[0], "poster").svg,
  );
  // a bare design, inline, from a file or from stdin, drawn as an item
  const { design } = items[0];
  const expected = gen.draw({ id: "d", design }, "poster").svg;
  writeFileSync(join(cwd, "design.json"), JSON.stringify(design));
  writeFileSync(join(cwd, "list.json"), JSON.stringify([design]));
  for (const [args, stdin] of [
    [["--design", JSON.stringify(design)]],
    [["--design", "design.json"]],
    [["--design", "-"], JSON.stringify(design)],
  ])
    assert.equal(
      (await draw([...args, "--layout", "poster"], stdin)).out.trim(),
      expected,
    );
  // drawing never composes, and the file is unchanged
  const draft = await draw([
    "--items",
    "items.json",
    "--item",
    "draft",
    "--layout",
    "poster",
  ]);
  assert.equal(draft.code, 1);
  assert.match(
    draft.err,
    /item "draft" has no design; drawing doesn't compose/,
  );
  assert.equal(
    readFileSync(join(cwd, "items.json"), "utf8"),
    formatCollection(items),
  );
  const cases = [
    [
      ["--item", "nope", "--items", "items.json"],
      /no item "nope" in items\.json/,
    ],
    [["--seed", "s"], /Unknown option '--seed'/],
    [["--items", "items.json"], /give the item to draw with --item/],
    [["--item", "post-1"], /give the items file that holds it with --items/],
    [[], /give --items with --item, or --design/],
    [
      ["--design", "{}", "--items", "items.json", "--item", "post-1"],
      /not both/,
    ],
    [["--design", "list.json"], /--design takes one design/],
    [["--design", JSON.stringify([design])], /--design takes one design/],
    [["--design", " [{}]"], /--design takes one design/],
  ];
  for (const [args, message] of cases) {
    const r = await draw([...args, "--layout", "poster"]);
    assert.equal(r.code, 1, args.join(" "));
    assert.match(r.err, message);
  }
  const noSize = await cli(
    [
      "draw",
      "bare.json",
      "--design",
      JSON.stringify(design),
      "--layout",
      "poster",
    ],
    {
      cwd: (() => {
        const d = mkdtempSync(join(tmpdir(), "cc-"));
        writeFileSync(
          join(d, "bare.json"),
          JSON.stringify({ ...config, sizes: {} }),
        );
        return d;
      })(),
    },
  );
  assert.match(
    noSize.err,
    /the design has no size for layout "poster": pass --size WxH, or add it to the config's sizes/,
  );
});

test("gallery without items draws --count generated items in every sized layout", async () => {
  const g = await cli(["gallery", EXAMPLE, "--count", "3", "-o", "page.html"]);
  assert.equal(g.code, 0, g.err);
  const html = readFileSync(join(g.cwd, "page.html"), "utf8");
  assert.equal((html.match(/<section>/g) || []).length, 3);
  assert.equal(
    (html.match(/<svg /g) || []).length,
    3 * Object.keys(config.sizes).length,
  );
  const [first] = gen.compose([{ id: "item-1" }]).collection;
  assert.ok(
    html.includes(
      gen
        .draw(first, "poster", { id: "r0-0-poster" })
        .svg.replace(/ width="\d+" height="\d+"/, ""),
    ),
  );
  // layout names that aren't valid SVG ids
  const cwd = mkdtempSync(join(tmpdir(), "cc-"));
  const odd = {
    ...config,
    layouts: {
      "wide card": config.layouts.badge,
      "carte-été": config.layouts.badge,
    },
    sizes: { "wide card": [300, 100], "carte-été": [200, 200] },
  };
  writeFileSync(join(cwd, "odd.json"), JSON.stringify(odd));
  const o = await cli(
    ["gallery", "odd.json", "--count", "2", "-o", "page.html"],
    { cwd },
  );
  assert.equal(o.code, 0, o.err);
  const ids = [
    ...readFileSync(join(cwd, "page.html"), "utf8").matchAll(/ id="([^"]+)"/g),
  ].map((m) => m[1]);
  assert.ok(ids.length && ids.every((id) => /^[A-Za-z_][\w.-]*$/.test(id)));
  assert.equal(new Set(ids).size, ids.length);
});

test("items carry the text they are drawn with, in render", async () => {
  const LABEL = fileURLToPath(
    new URL("../examples/records.json", import.meta.url),
  );
  const label = JSON.parse(readFileSync(LABEL, "utf8"));
  label.fonts.anton = loadFont(
    readFileSync(
      fileURLToPath(
        new URL("../examples/fonts/Anton-Regular.ttf", import.meta.url),
      ),
    ),
  );
  const g = createGenerator(label);
  const items = g.compose([
    {
      id: "Heat Wave",
      text: { title: "Heat Wave", artist: "The Sundown Players" },
    },
    { id: "Cold Snap", text: { title: "Cold Snap", artist: "Ada Frost" } },
  ]).collection;
  const cwd = seriesIn(items);
  const r = await cli(
    [
      "render",
      LABEL,
      "--items",
      "items.json",
      "--layouts",
      "sleeve",
      "-o",
      "out",
    ],
    { cwd },
  );
  assert.equal(r.code, 0, r.err);
  assert.equal(
    readFileSync(join(cwd, "out", "Heat-Wave-sleeve.svg"), "utf8").trim(),
    g.draw(items[0], "sleeve").svg,
  );
  assert.match(
    readFileSync(join(cwd, "out", "Heat-Wave-sleeve.svg"), "utf8"),
    /<path/,
  );
  assert.equal(
    readFileSync(join(cwd, "out", "Cold-Snap-sleeve.svg"), "utf8").trim(),
    g.draw(items[1], "sleeve").svg,
  );
});

// the records look: a sleeve, a disc and a picture disc, each reading the title and the artist
const LABEL = fileURLToPath(
  new URL("../examples/records.json", import.meta.url),
);
const labelGen = (() => {
  const look = JSON.parse(readFileSync(LABEL, "utf8"));
  look.fonts.anton = loadFont(
    readFileSync(
      fileURLToPath(
        new URL("../examples/fonts/Anton-Regular.ttf", import.meta.url),
      ),
    ),
  );
  return createGenerator(look);
})();

test("draw, render and gallery report every missing field, exit 1 and write nothing", async () => {
  const items = labelGen.compose([
    {
      id: "whole",
      text: { title: "Heat Wave", artist: "The Sundown Players" },
    },
    { id: "untitled", text: { artist: "Ada Frost" } },
    { id: "blank", text: { title: "", artist: "" } },
  ]).collection;
  const cwd = seriesIn(items);
  const draw = await cli(
    [
      "draw",
      LABEL,
      "--items",
      "items.json",
      "--item",
      "untitled",
      "--layout",
      "sleeve",
    ],
    { cwd },
  );
  assert.equal(draw.code, 1);
  assert.equal(draw.out, "");
  assert.match(
    draw.err,
    /^moquette draw: item "untitled": layout "sleeve" \(alternative "(left|right)"\) needs text "title"\n$/,
  );
  const render = await cli(
    ["render", LABEL, "--items", "items.json", "-o", "out"],
    { cwd },
  );
  assert.equal(render.code, 1);
  assert.match(
    render.err,
    /6 drawings need fields their items don't have; nothing was written/,
  );
  assert.match(
    render.err,
    /item "untitled": layout "sleeve" .*needs text "title"/,
  );
  assert.match(
    render.err,
    /item "untitled": layout "disc" needs text "title"\n/,
  );
  assert.match(
    render.err,
    /item "blank": layout "disc" needs text "title", "artist"/,
  );
  assert.equal(existsSync(join(cwd, "out")), false);
  const gallery = await cli(
    ["gallery", LABEL, "--items", "items.json", "-o", "page.html"],
    { cwd },
  );
  assert.equal(gallery.code, 1);
  assert.match(gallery.err, /6 drawings need fields/);
  assert.equal(existsSync(join(cwd, "page.html")), false);
  assert.equal(
    readFileSync(join(cwd, "items.json"), "utf8"),
    formatCollection(items),
  );
});

test("fields no layout reads are listed on stderr, and with --strict fail", async () => {
  const items = labelGen.compose([
    {
      id: "misspelt",
      text: {
        title: "Heat Wave",
        artist: "The Sundown Players",
        subtitel: "Live",
      },
      params: { speed: 45 },
      data: { anything: true },
    },
  ]).collection;
  const cwd = seriesIn(items);
  const run = (command, ...more) =>
    cli(
      command === "draw"
        ? [
            "draw",
            LABEL,
            "--items",
            "items.json",
            "--item",
            "misspelt",
            "--layout",
            "disc",
            ...more,
          ]
        : [
            command,
            LABEL,
            "--items",
            "items.json",
            "-o",
            `${command}-out`,
            ...more,
          ],
      { cwd },
    );
  for (const command of ["draw", "render", "gallery"]) {
    const warned = await run(command);
    assert.equal(warned.code, 0, warned.err);
    assert.equal(
      warned.err,
      `moquette ${command}: warning: fields no layout reads:\n  item "misspelt": text.subtitel, params.speed\n`,
    );
    const strict = await run(command, "--strict");
    assert.equal(strict.code, 1, command);
    assert.match(
      strict.err,
      /--strict: fields no layout reads; nothing was written:\n {2}item "misspelt": text\.subtitel, params\.speed/,
    );
  }
  assert.equal(readdirSync(join(cwd, "render-out")).length, 3);
});

test("items the CLI makes are drawn with placeholders: gallery samples, ids as arguments, and draw --design", async () => {
  const [{ design }] = labelGen.compose([{ id: "x" }]).collection;
  const placeholder = (id, layout) =>
    labelGen.draw({ id, design }, layout, { placeholders: true }).svg;
  const drawn = await cli([
    "draw",
    LABEL,
    "--design",
    JSON.stringify(design),
    "--layout",
    "disc",
  ]);
  assert.equal(drawn.code, 0, drawn.err);
  assert.equal(drawn.err, "");
  assert.equal(drawn.out.trim(), placeholder("cli", "disc"));
  const rendered = await cli(["render", LABEL, "x", "-o", "out"]);
  assert.equal(rendered.code, 0, rendered.err);
  assert.equal(
    readFileSync(join(rendered.cwd, "out", "x-disc.svg"), "utf8").trim(),
    placeholder("x", "disc"),
  );
  for (const args of [["--count", "2"], ["x"]]) {
    const page = await cli(["gallery", LABEL, ...args]);
    assert.equal(page.code, 0, page.err);
    assert.match(page.out, /<svg/);
  }
});

test("a JS config gives the same output as its JSON", async () => {
  const dir = mkdtempSync(join(tmpdir(), "cc-"));
  writeFileSync(
    join(dir, "gen.mjs"),
    `export default ${JSON.stringify(config)};\n`,
  );
  const fromJs = await cli(
    [
      "draw",
      "gen.mjs",
      "--design",
      JSON.stringify(S.design),
      "--layout",
      "badge",
    ],
    { cwd: dir },
  );
  assert.equal(
    fromJs.out,
    (
      await cli([
        "draw",
        EXAMPLE,
        "--design",
        JSON.stringify(S.design),
        "--layout",
        "badge",
      ])
    ).out,
  );
});

test("mistakes give a readable message and exit code 1", async () => {
  const cases = [
    [
      [
        "draw",
        EXAMPLE,
        "--design",
        JSON.stringify(S.design),
        "--layout",
        "nope",
      ],
      /"nope" is not one of this config's layouts/,
    ],
    [
      ["draw", EXAMPLE, "--layout", "poster"],
      /give --items with --item, or --design/,
    ],
    [
      [
        "draw",
        EXAMPLE,
        "--design",
        JSON.stringify(S.design),
        "--layout",
        "poster",
        "--size",
        "big",
      ],
      /--size must look like 300x420/,
    ],
    [
      ["draw", EXAMPLE, "--design", '{"base":"teel"}', "--layout", "poster"],
      /"teel" is not a colour/,
    ],
    [["compose", "missing.json", "a"], /no config at missing.json/],
    [["compose", EXAMPLE], /give some ids, or --items/],
    [["draw", EXAMPLE, "--bogus"], /Unknown option '--bogus'/],
    [["frobnicate"], /"frobnicate" is not a command/],
  ];
  for (const [args, message] of cases) {
    const r = await cli(args);
    assert.equal(r.code, 1, args.join(" "));
    assert.match(r.err, message);
  }
});

test("help is there for the CLI and each command", async () => {
  assert.match((await cli(["--help"])).out, /^Usage: moquette <command>/m);
  for (const c of [
    "init",
    "vocabulary",
    "compose",
    "draw",
    "render",
    "gallery",
    "changes",
    "refit",
  ])
    assert.match(
      (await cli([c, "--help"])).out,
      new RegExp(`Usage: moquette ${c}`),
    );
});

test("help asked for goes to stdout; with no command, help goes to stderr and the exit code is 1", async () => {
  for (const args of [["--help"], ["-h"], ["help"]]) {
    const asked = await cli(args);
    assert.equal(asked.code, 0);
    assert.match(asked.out, /^Usage: moquette <command>/m);
    assert.equal(asked.err, "");
  }
  const bare = await cli([]);
  assert.equal(bare.code, 1);
  assert.equal(bare.out, "");
  assert.match(bare.err, /^Usage: moquette <command>/m);
});

// the installed command itself: its shebang, its exit code, its output (Node only; other engines run the in-process tests above)
test("the moquette executable runs", {
  skip: !!(globalThis.Bun || globalThis.Deno),
}, () => {
  const bin = fileURLToPath(new URL("../bin/moquette.js", import.meta.url));
  // run through node, as npm's shim does on Windows, where a file's #! line isn't honoured
  const ok = spawnSync(
    process.execPath,
    [
      bin,
      "draw",
      EXAMPLE,
      "--design",
      JSON.stringify(S.design),
      "--layout",
      "favicon",
    ],
    { encoding: "utf8" },
  );
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /^<svg /);
  const bad = spawnSync(process.execPath, [bin, "draw", EXAMPLE], {
    encoding: "utf8",
  });
  assert.equal(bad.status, 1);
  assert.ok(existsSync(bin));
});

// `moquette compose … | head -1`: the reader closes the pipe after the first chunk, and the command stops without a stack trace
test("the moquette executable stops quietly when its output pipe is closed", {
  skip: !!(globalThis.Bun || globalThis.Deno),
}, async () => {
  const bin = fileURLToPath(new URL("../bin/moquette.js", import.meta.url));
  const ids = Array.from({ length: 3000 }, (_, i) => `s${i}`);
  const child = spawn(process.execPath, [bin, "compose", EXAMPLE, ...ids], {
    stdio: ["ignore", "pipe", "pipe"],
  });
  let err = "";
  child.stderr.on("data", (d) => {
    err += d;
  });
  child.stdout.once("data", () => child.stdout.destroy());
  const code = await new Promise((done) => child.on("close", done));
  assert.equal(err, "");
  assert.equal(code, 0);
});

// a write to a closed pipe fails with EPIPE, or on macOS, where a pipe Node makes is a socket, sometimes with ENOTCONN:
// which one is a race, so the write's error is made here
test("the moquette executable stops quietly on either error a closed output gives, and reports any other", {
  skip: !!(globalThis.Bun || globalThis.Deno),
}, () => {
  const bin = fileURLToPath(new URL("../bin/moquette.js", import.meta.url));
  const run = (code, syscall) => {
    const error = `Object.assign(new Error("${syscall} ${code}"), { code: "${code}", syscall: "${syscall}" })`;
    const preload = `process.stdout.write = () => { process.stdout.destroy(${error}); return false; };`;
    return spawnSync(
      process.execPath,
      [
        "--import",
        `data:text/javascript,${encodeURIComponent(preload)}`,
        bin,
        "compose",
        EXAMPLE,
        "a",
      ],
      { encoding: "utf8" },
    );
  };
  for (const code of ["EPIPE", "ENOTCONN"]) {
    const { status, stderr } = run(code, "write");
    assert.equal(stderr, "", code);
    assert.equal(status, 0, code);
  }
  for (const [code, syscall] of [
    ["EIO", "write"],
    ["ENOSPC", "write"],
    ["ENOTCONN", "read"],
  ]) {
    const { status, stderr } = run(code, syscall);
    assert.match(stderr, new RegExp(`${syscall} ${code}`));
    assert.notEqual(status, 0, code);
  }
});

test("render checks every layout and file name before writing, and reports what it wrote", async () => {
  const bad = await cli([
    "render",
    EXAMPLE,
    "a",
    "b",
    "--layouts",
    "poster,nope",
    "-o",
    "out",
  ]);
  assert.equal(bad.code, 1);
  assert.match(bad.err, /"nope" is not one of this config's layouts/);
  assert.ok(!existsSync(join(bad.cwd, "out")), "nothing written");
  const clash = await cli([
    "render",
    EXAMPLE,
    "a/b",
    "a b",
    "--layouts",
    "poster",
    "-o",
    "out",
  ]);
  assert.equal(clash.code, 1);
  assert.match(
    clash.err,
    /items "a\/b" and "a b" would both be written to a-b-poster\.svg/,
  );
  const ok = await cli([
    "render",
    EXAMPLE,
    "a",
    "b",
    "--layouts",
    "poster,badge",
    "-o",
    "out",
  ]);
  assert.match(ok.out, /wrote 4 SVG files/);
  assert.equal(
    readdirSync(join(ok.cwd, "out")).filter((f) => f.endsWith(".svg")).length,
    4,
  );
  // file names keep ASCII letters, digits, _ . and -
  const accented = await cli([
    "render",
    EXAMPLE,
    "carte-été",
    "--layouts",
    "poster",
    "-o",
    "out",
  ]);
  assert.ok(existsSync(join(accented.cwd, "out", "carte--t-poster.svg")));
});

test("ids and --items together are refused; help works per command; missing folders are reported plainly", async () => {
  const both = await cli(["compose", EXAMPLE, "a", "--items", "-"], {
    stdin: '[{"id": "b"}]',
  });
  assert.match(both.err, /not both/);
  const help = await cli(["help", "draw"]);
  assert.equal(help.code, 0);
  assert.match(help.out, /^Usage: moquette draw/);
  const nowhere = await cli([
    "draw",
    EXAMPLE,
    "--design",
    JSON.stringify(S.design),
    "--layout",
    "badge",
    "-o",
    "no/such/dir/x.svg",
  ]);
  assert.match(
    nowhere.err,
    /can't write no\/such\/dir\/x\.svg: its folder doesn't exist/,
  );
  assert.doesNotMatch(nowhere.err, /ENOENT/);
});

test("a .cjs config is loaded as a module", async () => {
  const dir = mkdtempSync(join(tmpdir(), "cc-"));
  writeFileSync(
    join(dir, "gen.cjs"),
    `module.exports = ${JSON.stringify(config)};`,
  );
  const r = await cli(["vocabulary", "gen.cjs", "--json"], { cwd: dir });
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(JSON.parse(r.out), {
    ...gen.vocabulary,
    roles: gen.roles(),
  });
});

test("an item is named in messages by its id, or by its place from 0, as the library names it", async () => {
  const r = await cli(["compose", EXAMPLE, "--items", "-"], {
    stdin: JSON.stringify([{ id: "a" }, { text: {} }]),
  });
  assert.match(r.err, /stdin: the item at place 1 has no id/);
  const d = await cli(["compose", EXAMPLE, "--items", "-"], {
    stdin: JSON.stringify([{ id: "a", design: { base: "teel" } }]),
  });
  assert.match(
    d.err,
    /item "a": its design doesn't fit this generator: "teel" is not a colour/,
  );
});

// changes and refit (#161) on the records series, in a scratch folder: records.json (its fonts found from there),
// records.next.json without the petals pattern, and items.json. The look is without its picture layout, whose cutout
// names its image with `content`, which moquette 0.3 can't read, and the items without the photo only it reads
const RECORDS_LOOK = (() => {
  const look = JSON.parse(
    readFileSync(new URL("../examples/records.json", import.meta.url), "utf8"),
  );
  delete look.layouts.picture;
  delete look.sizes.picture;
  for (const [k, f] of Object.entries(look.fonts))
    look.fonts[k] = fileURLToPath(new URL(`../examples/${f}`, import.meta.url));
  return look;
})();
const RECORDS_TEXT = formatCollection(
  parseCollection(
    readFileSync(
      new URL("../examples/records.collection.json", import.meta.url),
      "utf8",
    ),
  ).map(({ content, ...item }) => item),
);
const withoutPetals = (look) => {
  const next = structuredClone(look);
  delete next.patterns.petals;
  next.slots.primary = next.slots.primary.filter((p) => p !== "petals");
  return next;
};
const PREVIOUS = fileURLToPath(
  new URL("../node_modules/moquette-0.3", import.meta.url),
);
function recordsIn(look = RECORDS_LOOK, next = withoutPetals(look)) {
  const cwd = mkdtempSync(join(tmpdir(), "cc-"));
  writeFileSync(join(cwd, "records.json"), JSON.stringify(look));
  writeFileSync(join(cwd, "records.next.json"), JSON.stringify(next));
  writeFileSync(join(cwd, "items.json"), RECORDS_TEXT);
  return cwd;
}
const recordsGen = (look) => {
  const loaded = { ...look, fonts: {} };
  for (const [k, f] of Object.entries(look.fonts))
    loaded.fonts[k] = loadFont(readFileSync(f));
  return createGenerator(loaded);
};

test("changes and refit refuse what they can't run, with their help", async () => {
  const cwd = recordsIn();
  const cases = [
    [["changes"], /give a config file/],
    [
      ["changes", "records.json", "--items", "items.json"],
      /give a new config or --since/,
    ],
    [
      [
        "changes",
        "records.json",
        "records.next.json",
        "--since",
        PREVIOUS,
        "--items",
        "items.json",
      ],
      /give a new config or --since, not both/,
    ],
    [
      [
        "changes",
        "records.json",
        "records.next.json",
        "records.json",
        "--items",
        "items.json",
      ],
      /give a config and a new config, or a config and --since/,
    ],
    [
      ["changes", "records.json", "records.next.json"],
      /give the series with --items/,
    ],
    [
      [
        "changes",
        "records.json",
        "records.next.json",
        "--items",
        "items.json",
        "--sizes",
        "sleeve",
      ],
      /--sizes must look like sleeve=300x300, not "sleeve"/,
    ],
    [
      [
        "changes",
        "records.json",
        "records.next.json",
        "--items",
        "items.json",
        "--sizes",
        "cover=10x10",
      ],
      /"cover" is not one of this config's layouts/,
    ],
    [["refit", "records.next.json"], /give the series with --items/],
    [
      ["refit", "records.json", "records.next.json", "--items", "items.json"],
      /give one config: the new one/,
    ],
    [["refit", "--items", "items.json"], /give a config file/],
  ];
  for (const [args, message] of cases) {
    const r = await cli(args, { cwd });
    assert.equal(r.code, 1, args.join(" "));
    assert.match(r.err, message, args.join(" "));
    assert.match(
      r.err,
      new RegExp(`Usage: moquette ${args[0]}`),
      args.join(" "),
    );
  }
  // nothing was written
  assert.equal(readFileSync(join(cwd, "items.json"), "utf8"), RECORDS_TEXT);
  assert.deepEqual(readdirSync(cwd).sort(), [
    "items.json",
    "records.json",
    "records.next.json",
  ]);
  // an installed copy that isn't there
  const missing = await cli(
    [
      "changes",
      "records.json",
      "--items",
      "items.json",
      "--since",
      "moquette-0.0",
    ],
    { cwd },
  );
  assert.equal(missing.code, 1);
  assert.match(
    missing.err,
    /--since moquette-0\.0: no installed package "moquette-0\.0" found from the working folder; the CLI installs nothing/,
  );
  const nowhere = await cli(
    ["changes", "records.json", "--items", "items.json", "--since", "./old"],
    { cwd },
  );
  assert.equal(nowhere.code, 1);
  assert.match(nowhere.err, /--since \.\/old: no copy of moquette there/);
});

test("changes prints the library's result in lines, or with --json as it is", async () => {
  const cwd = recordsIn();
  const expected = recordsGen(RECORDS_LOOK).changes(
    parseCollection(RECORDS_TEXT),
    recordsGen(withoutPetals(RECORDS_LOOK)),
  );
  const json = await cli(
    [
      "changes",
      "records.json",
      "records.next.json",
      "--items",
      "items.json",
      "--json",
    ],
    { cwd },
  );
  assert.equal(json.code, 0, json.err);
  assert.deepEqual(JSON.parse(json.out), expected);
  assert.equal(expected.items.length, 1);
  // from stdin, in lines; a problem on an indented line
  const text = RECORDS_TEXT.replace(
    '"artist":"Clarice Odom"',
    '"artist":"Clarice Odom","label":"Stax"',
  );
  const lines = await cli(
    ["changes", "records.json", "records.next.json", "--items", "-"],
    { cwd, stdin: text },
  );
  assert.equal(lines.code, 0, lines.err);
  assert.equal(
    lines.out,
    `second-shift\n  unread: text.label\nfor-auntie-lorna  error: the new look can't draw its design: "petals" is not a pattern here\n`,
  );
  // nothing listed: no page
  const none = await cli(
    [
      "changes",
      "records.json",
      "records.json",
      "--items",
      "items.json",
      "-o",
      "page.html",
    ],
    { cwd },
  );
  assert.equal(none.code, 0, none.err);
  assert.equal(none.out, "no item draws differently\n");
  assert.equal(existsSync(join(cwd, "page.html")), false);
});

test("--sizes gives changes and changesSince sizes, and a layout with none is listed as not compared", async () => {
  const { sizes, ...unsized } = RECORDS_LOOK;
  const cwd = recordsIn(unsized, unsized);
  const since = [
    "changes",
    "records.json",
    "--items",
    "items.json",
    "--since",
    PREVIOUS,
  ];
  const r = await cli(since, { cwd });
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /^second-shift {2}not compared: sleeve, disc$/m);
  const sized = await cli(
    [...since, "--sizes", "sleeve=600x600", "--sizes", "disc=300x300"],
    { cwd },
  );
  assert.equal(sized.code, 0, sized.err);
  assert.equal(sized.out, "no item draws differently\n");
  // between two configs, a layout with no size isn't compared
  const two = [
    "changes",
    "records.json",
    "records.next.json",
    "--items",
    "items.json",
  ];
  const unlisted = await cli(two, { cwd });
  assert.equal(unlisted.code, 0, unlisted.err);
  assert.match(unlisted.out, /^second-shift {2}not compared: sleeve, disc$/m);
  const listed = await cli(
    [
      ...two,
      "--sizes",
      "sleeve=600x600",
      "--sizes",
      "sleeve=300x300",
      "--sizes",
      "disc=600x600",
    ],
    { cwd },
  );
  assert.equal(listed.out, "no item draws differently\n");
  // the previous version's own refusal is named as its
  const inner = JSON.parse(
    readFileSync(
      new URL("./fixtures/records-inner.json", import.meta.url),
      "utf8",
    ),
  );
  const fixedIn = recordsIn({
    ...RECORDS_LOOK,
    layouts: { ...RECORDS_LOOK.layouts, ...inner.layouts },
    sizes: { ...RECORDS_LOOK.sizes, ...inner.sizes },
    fixed: inner.fixed,
  });
  const theirs = await cli(since, { cwd: fixedIn });
  assert.equal(theirs.code, 1);
  assert.match(
    theirs.err,
    /^moquette changes: the previous version: the look has "fixed"/,
  );
});

test("refit writes the new look's designs into the file, or from stdin prints them", async () => {
  const cwd = recordsIn();
  const expected = recordsGen(withoutPetals(RECORDS_LOOK)).refit(
    parseCollection(RECORDS_TEXT),
  );
  const piped = await cli(["refit", "records.next.json", "--items", "-"], {
    cwd,
    stdin: RECORDS_TEXT,
  });
  assert.equal(piped.code, 0, piped.err);
  assert.equal(
    piped.out,
    formatCollection(expected.collection).replace(/\n?$/, "\n"),
  );
  assert.equal(piped.err, 'moquette refit: renewed "for-auntie-lorna"\n');
  assert.equal(readFileSync(join(cwd, "items.json"), "utf8"), RECORDS_TEXT);
  // a file whose designs all fit as stored isn't written
  const same = await cli(["refit", "records.json", "--items", "items.json"], {
    cwd,
  });
  assert.equal(same.code, 0, same.err);
  assert.match(same.out, /nothing to write/);
  assert.equal(readFileSync(join(cwd, "items.json"), "utf8"), RECORDS_TEXT);
  // a new slot: only the filled-in choices are stored
  const badge = structuredClone(RECORDS_LOOK);
  badge.slots.badge = ["field"];
  badge.layouts.badge = { type: "fill", slot: "badge" };
  badge.sizes.badge = [100, 100];
  writeFileSync(join(cwd, "badge.json"), JSON.stringify(badge));
  const filled = await cli(["refit", "badge.json", "--items", "items.json"], {
    cwd,
  });
  assert.equal(filled.code, 0, filled.err);
  assert.equal(
    filled.out,
    "no design renewed; stored the filled-in choices in items.json\n",
  );
  const stored = parseCollection(readFileSync(join(cwd, "items.json"), "utf8"));
  assert.ok(stored.every((item) => item.design.patterns.badge === "field"));
});

test("refit fails in a look without a palette, with the library's message", async () => {
  const { palette, ...sketch } = RECORDS_LOOK;
  const cwd = recordsIn(sketch, sketch);
  const r = await cli(["refit", "records.next.json", "--items", "items.json"], {
    cwd,
  });
  assert.equal(r.code, 1);
  assert.equal(r.err, "moquette refit: the look has no palette\n");
  assert.equal(readFileSync(join(cwd, "items.json"), "utf8"), RECORDS_TEXT);
});

test("changes --since lists an item this version can't draw for a missing field, and the page shows the previous version's drawing", async () => {
  const dir = recordsIn();
  const items = join(dir, "notitle.json");
  writeFileSync(items, RECORDS_TEXT.replace('"title":"Second Shift",', ""));
  const page = join(dir, "changes.html");
  // from the repository, where the moquette-0.3 alias is installed
  const r = await cli(
    [
      "changes",
      join(dir, "records.json"),
      "--items",
      items,
      "--since",
      "moquette-0.3",
      "-o",
      page,
    ],
    { cwd: fileURLToPath(new URL("../", import.meta.url)) },
  );
  assert.equal(r.code, 0, r.err);
  assert.equal(
    r.out,
    `second-shift  error: this version can't draw it in "sleeve" at 600 x 600: item "second-shift": layout "sleeve" (alternative "right") needs text "title"\nsecond-shift  error: this version can't draw it in "disc" at 600 x 600: item "second-shift": layout "disc" needs text "title"\n`,
  );
  const shown = [
    ...readFileSync(page, "utf8").matchAll(
      /<h2>([^<]*)<\/h2>((?:<figure.*?<\/figure>)*)/g,
    ),
  ].map(([, label, figures]) => [
    label,
    [...figures.matchAll(/<figcaption>([^<]*)<\/figcaption>/g)].map(
      (m) => m[1],
    ),
  ]);
  assert.deepEqual(shown, [
    ["second-shift  sleeve", ["the previous version"]],
    ["second-shift  disc", ["the previous version"]],
  ]);
});

test("changes -o shows only the current look for a design a new look without a palette can't draw, as refit can't renew it", async () => {
  const { palette, ...sketch } = RECORDS_LOOK;
  const next = structuredClone(sketch);
  delete next.layouts.sleeve.right;
  const cwd = recordsIn(RECORDS_LOOK, next);
  const r = await cli(
    [
      "changes",
      "records.json",
      "records.next.json",
      "--items",
      "items.json",
      "-o",
      "page.html",
    ],
    { cwd },
  );
  assert.equal(r.code, 0, r.err);
  assert.match(
    r.out,
    /^second-shift {2}error: the new look can't draw its design: "right" is not an alternative of layout "sleeve"$/m,
  );
  const page = readFileSync(join(cwd, "page.html"), "utf8");
  const captions = [...page.matchAll(/<figcaption>([^<]*)<\/figcaption>/g)].map(
    (m) => m[1],
  );
  assert.ok(captions.length > 0);
  assert.ok(captions.every((c) => c === "current"));
});

test("changes -o draws a fixed layout only an item sizes, and the renewed design where neither look can draw the stored one", async () => {
  const inner = JSON.parse(
    readFileSync(
      new URL("./fixtures/records-inner.json", import.meta.url),
      "utf8",
    ),
  );
  const look = {
    ...RECORDS_LOOK,
    layouts: { ...RECORDS_LOOK.layouts, ...inner.layouts },
    fixed: inner.fixed,
  };
  const next = structuredClone(look);
  next.fixed.inner.seed = 2;
  next.fixed.inner.patterns.sleevelabel = "grille";
  const cwd = recordsIn(look, next);
  const items = parseCollection(RECORDS_TEXT);
  const [first, second] = items;
  writeFileSync(
    join(cwd, "two.json"),
    formatCollection([
      { ...first, sizes: { inner: [300, 300] } },
      { ...second, design: { ...second.design, base: "lilac" } },
    ]),
  );
  const r = await cli(
    [
      "changes",
      "records.json",
      "records.next.json",
      "--items",
      "two.json",
      "-o",
      "page.html",
    ],
    { cwd },
  );
  assert.equal(r.code, 0, r.err);
  const because = `error: the %s look can't draw its design: "lilac" is not a colour in this palette`;
  const lines = r.out.trimEnd().split("\n");
  assert.equal(lines[0], "fixed  inner");
  assert.equal(lines.length, 3);
  ["current", "new"].forEach((side, i) => {
    assert.ok(
      lines[i + 1].startsWith(`${second.id}  ${because.replace("%s", side)}`),
    );
  });
  const rows = [
    ...readFileSync(join(cwd, "page.html"), "utf8").matchAll(
      /<h2>([^<]*)<\/h2>((?:<figure.*?<\/figure>)*)/g,
    ),
  ].map(([, label, figures]) => [
    label,
    [...figures.matchAll(/<figcaption>([^<]*)<\/figcaption>/g)].map(
      (m) => m[1],
    ),
  ]);
  assert.deepEqual(rows, [
    ["fixed  inner", ["current", "new"]],
    [`${second.id}  sleeve`, ["renewed"]],
    [`${second.id}  disc`, ["renewed"]],
  ]);
});
