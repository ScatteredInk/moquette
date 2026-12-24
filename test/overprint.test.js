import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  createGenerator,
  loadFont,
  toPng,
  param,
  lookup,
  byVariant,
  byChoice,
  cycle,
  repeat,
  layers,
  ground,
  shape,
  rays,
  turn,
  subdivide,
  ref,
  over,
  solid,
  fill,
  box,
  split,
  cutout,
  panels,
  border,
  text,
} from "../src/index.js";
import { readFileSync } from "node:fs";
import { pixel, pixelRows } from "./pixel.js";
import { accentRoles } from "./look-roles.js";

// `overprint` prints a node's inks over each other: every colour slot but the base is a plate, and plates multiply
const CREAM = [241, 233, 214],
  PINK = [255, 72, 176],
  BLUE = [0, 120, 191],
  WHITE = [255, 255, 255],
  INK = [27, 27, 31];
const times = (...inks) =>
  inks.reduce((p, c) => p.map((x, i) => (x * c[i]) / 255));
const make = (layout, patterns, extra = {}) =>
  createGenerator({
    palette: {
      colours: {
        pink: "#ff48b0",
        blue: "#0078bf",
        cream: "#f1e9d6",
        teal: "#00838a",
        gold: "#bb8b41",
      },
    },
    roles: accentRoles(2, {
      ink: "#1b1b1f",
      white: "#ffffff",
      paper: "#f6f0e1",
    }),
    patterns,
    slots: { s: ["p"] },
    layouts: { tile: layout },
    sizes: { tile: [200, 200] },
    ...extra,
  });
const item = {
  id: "x",
  design: {
    base: "cream",
    accents: ["pink", "blue"],
    contrast: "gold",
    seed: 3,
    patterns: { s: "p" },
  },
};
const draw = (layout, p, more = {}, given = {}) =>
  make(layout, { p, ...more }).draw({ ...item, ...given }, "tile", {
    id: "t",
  }).svg;
/** the colour at each point is the one expected, within 2 levels in 255 */
const looks = async (svg, points) => {
  const png = await toPng(svg);
  for (const [what, [x, y], want] of points) {
    const got = pixel(png, x, y).slice(0, 3);
    assert.ok(
      got.every((c, i) => Math.abs(c - want[i]) <= 2),
      `${what} at ${x}, ${y}: ${got} is not ${want.map(Math.round)}`,
    );
  }
};
const count = (svg, what) => svg.split(what).length - 1;
const square = (colour, at, size) => shape("square", { colour, at, size });
// two squares of an ink each, overlapping in the middle, on the base
const two = layers(
  ground("base"),
  square("a", [0.35, 0.35], 0.6),
  square("b", [0.65, 0.65], 0.6),
);
const TWO = [
  ["a", [30, 30], PINK],
  ["b", [170, 170], BLUE],
  ["both", [100, 100], times(PINK, BLUE)],
  ["the base", [170, 30], CREAM],
];

test("inks multiply where they overlap; an ink alone, and the base, keep their colours", async () => {
  const inks = fill("s", { overprint: "inks" });
  await looks(draw(inks, two), TWO);
  // over another colour, the node covers it as it does without overprint, and only its base shows between the inks
  await looks(draw(over(solid("contrast"), inks), two), TWO);
  // without a ground, what is under the node shows round the inks, which don't multiply with it
  const bare = layers(...two.children.slice(1));
  await looks(draw(over(solid("contrast"), inks), bare), [
    ...TWO.slice(0, 3),
    ["what is under", [170, 30], [187, 139, 65]],
  ]);
});

test("a plate is a rectangle behind a mask, a pixel larger than the region; a group holds the plates apart from the stock", () => {
  const svg = draw(
    box(
      { at: [0.25, 0.25], size: [0.5, 0.5] },
      fill("s", { overprint: "inks" }),
    ),
    two,
  );
  const at = 'x="49" y="49" width="102" height="102"';
  assert.equal(count(svg, `<mask id="`), 2);
  assert.equal(count(svg, `maskUnits="userSpaceOnUse" ${at}>`), 2);
  assert.equal(count(svg, `<rect ${at} fill=`), 2);
  assert.deepEqual(
    [...svg.matchAll(/ style="([^"]+)"/g)].map((m) => m[1]),
    ["isolation:isolate", "mix-blend-mode:multiply"],
  );
  const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, "every id is its own");
});

test("every slot but the base is an ink, joined into one plate; a base shape covers every plate drawn before it", async () => {
  const p = layers(
    ground("base"),
    square("a", [0.5, 0.5], 0.9),
    square("a", [0.3, 0.3], 0.4), // the same ink twice
    square("ink", [0.8, 0.2], 0.2),
    square("white", [0.2, 0.8], 0.2),
    square("contrast", [0.8, 0.8], 0.2),
    square("base", [0.5, 0.5], 0.2),
    square("b", [0.5, 0.5], 0.1), // an ink over the base shape is alone
  );
  const svg = draw(fill("s", { overprint: "inks" }), p);
  // a plate for each ink, and the mask of the base, which lies on inks
  assert.equal(count(svg, "<rect "), 5);
  assert.equal(count(svg, "<mask "), 6);
  await looks(svg, [
    ["an ink on itself", [60, 60], PINK],
    ["ink", [160, 40], times(PINK, INK)],
    ["white", [40, 160], times(PINK, WHITE)],
    ["contrast", [160, 160], times(PINK, [187, 139, 65])],
    ["a base shape", [85, 85], CREAM],
    ["an ink on the base shape", [100, 100], BLUE],
  ]);
});

test("with one ink a node looks as without overprint: a base piece covers it to its edge, and gaps stay open", async () => {
  const circle = (colour, more) =>
    shape("circle", { colour, size: 0.6, ...more });
  const patterns = {
    "a base shape on an ink": layers(ground("a"), circle("base")),
    "a faded one": layers(ground("a"), { ...circle("base"), opacity: 0.5 }),
    "one half off the ink": layers(
      circle("a"),
      circle("base", { size: 0.4, at: [0.6, 0.6] }),
    ),
    "a faded ink on one": layers(ground("a"), circle("base", { size: 0.8 }), {
      ...circle("a", { size: 0.5 }),
      opacity: 0.4,
    }),
    "a faded ink on nothing": { ...circle("a"), opacity: 0.5 },
    "cells of both": turn(
      20,
      repeat(
        { across: 3 },
        layers(ground("base"), circle("a", { size: 1.2 }), circle("base")),
      ),
    ),
  };
  for (const [what, p] of Object.entries(patterns))
    for (const under of ["ink", "white"]) {
      const [plain, inks] = await Promise.all(
        [{}, { overprint: "inks" }].map(async (o) =>
          pixelRows(await toPng(draw(over(solid(under), fill("s", o)), p))),
        ),
      );
      let off = 0;
      for (let y = 0; y < 200; y++)
        for (let x = 0; x < 200; x++) {
          const at = [0, 1, 2].map((i) => x * 4 + i);
          if (at.some((i) => Math.abs(inks[y][i] - plain[y][i]) > 4)) off++;
        }
      // where the edges of the ink and of the base cross
      assert.ok(off <= 20, `${what} over ${under}: ${off} pixels differ`);
    }
  // over nothing, the node is as solid as it is without overprint
  const alone = pixelRows(
    await toPng(
      draw(
        fill("s", { overprint: "inks" }),
        patterns["a base shape on an ink"],
      ),
    ),
  );
  for (let y = 0; y < 200; y++)
    for (let x = 0; x < 200; x++) assert.ok(alone[y][x * 4 + 3] >= 252);
});

test("the order of the inks makes no difference", async () => {
  const back = layers(ground("base"), two.children[2], two.children[1]);
  await looks(draw(fill("s", { overprint: "inks" }), back), TWO);
});

test("overprint reaches outlines, child regions, refs, reused and clipped cells, and the layout nodes in regions", async () => {
  const inks = fill("s", { overprint: "inks" });
  const at = [100, 100];
  const both = times(PINK, BLUE);
  const over_a = (...nodes) => layers(ground("a"), ...nodes);
  const cases = {
    "an outline in another ink than its fill's": over_a(
      shape("square", {
        colour: "a",
        stroke: "b",
        size: 0.4,
        strokeWidth: 0.4,
      }),
    ),
    "a shape's child": over_a(shape("circle", {}, ground("b"))),
    "a shape's edge": over_a(
      shape(
        "square",
        { stroke: "b", size: 0.4, strokeWidth: 0.4 },
        ground("a"),
      ),
    ),
    "a ref": over_a(ref("other", { depth: 1 })),
    "a layout node in a region": over_a(shape("circle", {}, solid("b"))),
    "a slot's pattern in a region": over_a(
      shape("circle", {}, cutout({ shape: "circle", colour: "b" })),
    ),
    "a rule": over_a(
      subdivide({ depth: 1, rule: 0.2, ruleColour: "b" }, ground("a")),
    ),
    "a wedge": over_a(rays({ count: 3, at: [0, 0.5], colour: "b" })),
  };
  for (const [what, p] of Object.entries(cases))
    await looks(draw(inks, p, { other: ground("b") }), [
      [what, what === "a wedge" ? [60, 170] : at, both],
    ]);
  for (const clip of [false, true]) {
    const cells = over_a(
      repeat(
        { across: 4, clip },
        layers(square("b", [0.3, 0.3], 0.5), square("ink", [0.8, 0.8], 0.2)),
      ),
    );
    const svg = draw(inks, cells);
    assert.match(svg, /<use /);
    await looks(svg, [
      ["a reused cell", [165, 165], both],
      ["between shapes", [190, 165], PINK],
      ["a reused cell's third ink", [190, 190], times(PINK, INK)],
    ]);
  }
});

test("neighbouring pieces of one ink don't darken where they join", async () => {
  const joined = subdivide({ depth: 3, min: 3 }, ground("a"));
  const svg = draw(fill("s", { overprint: "inks" }), joined);
  await looks(
    svg,
    Array.from({ length: 40 }, (_, i) => ["a join", [80 + i, 100], PINK]),
  );
});

test("panels, border and cutout take it; a fill in a cutout does too, and one inside another isn't read", async () => {
  const inks = { overprint: "inks" };
  await looks(
    draw(panels({ slots: ["s"], count: { 0: 1 }, ...inks }), two),
    TWO,
  );
  const both = layers(ground("a"), square("b", [0.5, 0.5], 0.8));
  for (const join of ["mitre", "butt"])
    await looks(
      draw(border({ thickness: 50, slot: "s", join, ...inks }), both),
      [[`a ${join} border`, [75, 25], times(PINK, BLUE)]],
    );
  await looks(
    draw(cutout({ shape: "square", size: 0.9, ...inks }, fill("s")), both),
    [["a cutout", [100, 100], times(PINK, BLUE)]],
  );
  const kid = draw(
    cutout({ shape: "square", size: 0.9 }, fill("s", inks)),
    both,
  );
  await looks(kid, [["a cutout's fill", [100, 100], times(PINK, BLUE)]]);
  const once = draw(
    cutout({ shape: "square", size: 0.9, ...inks }, fill("s", inks)),
    both,
  );
  assert.equal(count(once, "<mask "), 2, "the cutout's plates only");
});

test("a cutout's plates cover its outline and its edge, wherever they reach", async () => {
  const layout = cutout({
    shape: "square",
    at: [0.5, 0.5],
    size: 0.5,
    colour: "a",
    stroke: "b",
    strokeWidth: 40,
    overprint: "inks",
  });
  const svg = draw(layout, two);
  await looks(svg, [
    ["the edge outside the outline", [40, 100], BLUE],
    ["its corner", [35, 35], BLUE],
    ["the edge over the fill", [60, 100], times(PINK, BLUE)],
    ["the fill", [100, 100], PINK],
  ]);
  // a rule wider than its panels, and strips thicker than their region, aren't cut at the region
  const inBox = (node) => box({ at: [0.4, 0.25], size: [0.2, 0.5] }, node);
  const wide = panels({
    slots: ["s"],
    count: { 0: 2 },
    rule: 80,
    ruleColour: "b",
    overprint: "inks",
  });
  await looks(draw(inBox(wide), ground("a")), [
    ["a rule", [100, 65], times(PINK, BLUE)],
  ]);
  const thick = border({ slot: "s", thickness: 60, join: "butt" });
  const alike = [
    draw(inBox(thick), ground("a")),
    draw(inBox({ ...thick, overprint: "inks" }), ground("a")),
  ];
  const [before, after] = await Promise.all(alike.map((s) => toPng(s)));
  for (const x of [50, 65, 90, 110, 135, 150])
    assert.deepEqual(pixel(after, x, 100), pixel(before, x, 100), `at ${x}`);
});

test("a turned cutout's plates turn with it, and cover it whole; so does a fill's in one, and one in a cell", async () => {
  // a square turned 45°: its corners reach past its size box
  const turned = { shape: "square", size: 0.6, rotate: 45 };
  const inks = { overprint: "inks" };
  const p = layers(ground("a"), square("b", [0.5, 0.5], 0.5));
  const points = [
    ["its corner", [100, 20], PINK],
    ["its side corner", [180, 100], PINK],
    ["both inks", [100, 100], times(PINK, BLUE)],
    ["outside", [50, 50], WHITE],
  ];
  const on = (node, pattern = p) =>
    draw(over(solid("white"), node), pattern, {
      other: p,
    });
  const whole = on(cutout({ ...turned, ...inks }, fill("s")));
  await looks(whole, points);
  assert.match(whole, /<rect x="14\.15" y="14\.15" width="171\.71" /);
  await looks(on(cutout(turned, fill("s", inks))), points);
  const cell = layers(
    ground("white"),
    repeat(
      { across: 1 },
      cutout(
        { ...turned, ...inks },
        over(solid("a"), cutout({ shape: "square", size: 0.5, colour: "b" })),
      ),
    ),
  );
  await looks(on(fill("s"), cell), points);
});

test("faded pieces are tints of their ink, and a faded node is faded whole", async () => {
  const tint = layers(ground("a"), { ...ground("b"), opacity: 0.5 });
  const half = times(
    PINK,
    BLUE.map((c) => (c + 255) / 2),
  );
  await looks(draw(fill("s", { overprint: "inks" }), tint), [
    ["a tint", [100, 100], half],
  ]);
  const layout = over(
    solid("white"),
    fill("s", { overprint: "inks", opacity: 0.5 }),
  );
  await looks(
    draw(layout, two),
    TWO.map(([what, at, c]) => [what, at, c.map((x) => (x + 255) / 2)]),
  );
});

test("an overprinting node in repeated cells is drawn in each, its counters with it", async () => {
  const cells = repeat(
    { across: 2 },
    cutout(
      { shape: "square", size: 0.8, overprint: "inks" },
      over(solid("a"), cutout({ shape: "square", size: 0.5, colour: "b" })),
    ),
  );
  const svg = draw(fill("s"), layers(ground("base"), cells));
  assert.equal(count(svg, "<use "), 0);
  await looks(svg, [
    ...[
      [50, 50],
      [150, 50],
      [150, 150],
    ].map((at) => ["a cell", at, times(PINK, BLUE)]),
    ["its outer ink", [15, 50], PINK],
    ["between cells", [100, 100], CREAM],
  ]);
});

test("false, null and a value that gives them draw as without it; a value is resolved for the item, and counts as a read", () => {
  const plain = draw(fill("s"), two);
  for (const overprint of [false, null, undefined])
    assert.equal(draw(fill("s", { overprint }), two), plain);
  const gen = make(
    fill("s", { overprint: lookup("kind", { flat: false }, "inks") }),
    { p: two },
  );
  const svg = (params) =>
    gen.draw({ ...item, params }, "tile", { id: "t" }).svg;
  assert.equal(svg({ kind: "flat" }), plain);
  assert.equal(svg({}), draw(fill("s", { overprint: "inks" }), two));
  assert.deepEqual(gen.reads.tile.params, {
    kind: { required: false, values: ["flat"] },
  });
  // a layout the variants share, not overprinted in one
  const variants = make(
    fill("s", { overprint: byVariant({ art: false }, "inks") }),
    { p: two },
    { variants: { art: {}, tools: {} } },
  );
  const as = (variant) =>
    variants.draw({ ...item, variant }, "tile", { id: "t" }).svg;
  assert.equal(as("art"), plain);
  assert.equal(as("tools"), draw(fill("s", { overprint: "inks" }), two));
  // geometry gives the same with and without it
  const without = make(fill("s"), { p: two });
  assert.deepEqual(gen.geometry(item, "tile"), without.geometry(item, "tile"));
});

test("other values, other nodes, and text or an image in a cutout that overprints are refused", () => {
  const made = (layout) =>
    make(layout, { p: two }, { choices: { print: ["bold", "flat"] } });
  const refused = (layout, message) =>
    assert.throws(() => made(layout), message);
  for (const overprint of [true, "ink", 1, ["inks"]])
    for (const node of [
      fill("s", { overprint }),
      cutout({ shape: "circle", overprint }),
      panels({ slots: ["s"], overprint }),
      border({ slot: "s", overprint }),
    ])
      refused(
        node,
        /layouts\.tile\.overprint: .* is not a choice for \w+'s overprint; use one of inks, all/,
      );
  refused(
    { ...solid("a"), overprint: "inks" },
    /"solid" has no option "overprint"/,
  );
  assert.throws(
    () =>
      draw(
        fill("s", { overprint: param("o") }),
        two,
        {},
        { params: { o: true } },
      ),
    /layout "tile": true is not a choice for fill's overprint/,
  );
  const held = {
    text: text({ field: "t" }),
    "another cutout with content": cutout({ shape: "circle", content: "i" }),
  };
  const values = [
    "inks",
    "all",
    param("o"),
    param("o", false),
    lookup("o", { x: "inks" }, false),
    byChoice("print", { bold: "inks" }, false),
    cycle(false, "inks"),
  ];
  for (const [what, node] of Object.entries(held))
    for (const child of [
      node,
      over(solid("a"), node),
      split("x", [["*", box({ at: [0, 0], size: [1, 1] }, node)]]),
      cutout({ shape: "circle" }, node),
      lookup("k", { a: solid("a") }, node),
      byChoice("print", { bold: node }, solid("a")),
    ]) {
      for (const overprint of values)
        refused(
          cutout({ shape: "circle", overprint }, child),
          new RegExp(`a cutout that overprints can't hold ${what} \\(layouts`),
        );
      made(cutout({ shape: "circle", overprint: false }, child));
      made(
        cutout(
          { shape: "circle", overprint: lookup("o", { x: null }, false) },
          child,
        ),
      );
    }
});

const sheetFont = loadFont(
  readFileSync(new URL("../examples/fonts/Anton-Regular.ttf", import.meta.url)),
);

test("a sheet cut round its text can't overprint, but a fill in it can", async () => {
  const words = text({ field: "t", font: "d", size: 0.2, pad: 0.2 });
  const sheet = (more, child) =>
    cutout({ shape: "square", size: "auto", ...more }, child);
  const fonts = { fonts: { d: sheetFont } };
  for (const child of [words, over(solid("a"), words)])
    assert.throws(
      () => make(sheet({ overprint: "inks" }, child), { p: two }, fonts),
      /a cutout that overprints can't hold text \(layouts\.tile\.child.*\); give the text its own overprint, or a fill in the cutout, instead/,
    );
  const gen = make(
    sheet({}, over(fill("s", { overprint: "inks" }), words)),
    { p: two },
    fonts,
  );
  const given = { ...item, text: { t: "L" } };
  const { svg } = gen.draw(given, "tile", { id: "t" });
  assert.equal(count(svg, "<mask "), 2);
  const seen = new Set(
    pixelRows(await toPng(svg)).flatMap((row) =>
      Array.from({ length: row.length / 4 }, (_, x) =>
        [...row.subarray(4 * x, 4 * x + 3)].join(),
      ),
    ),
  );
  for (const c of [PINK, BLUE, times(PINK, BLUE).map(Math.round)])
    assert.ok(seen.has(c.join()), `no ${c}`);
});

test("overprint by a named choice or a variant, on a pattern placed directly, on a grid and in a contained cutout", async () => {
  const by = (overprint, extra, given = {}) =>
    make(fill("s", { overprint }), { p: two }, extra).draw(
      { ...item, ...given },
      "tile",
      { id: "t" },
    ).svg;
  const printed = draw(fill("s", { overprint: "inks" }), two),
    plain = draw(fill("s"), two);
  const choices = { choices: { print: ["bold", "flat"] } };
  for (const [print, want] of [
    ["bold", printed],
    ["flat", plain],
  ])
    assert.equal(
      by(byChoice("print", { bold: "inks", flat: false }), choices, {
        design: { ...item.design, choices: { print } },
      }),
      want,
    );
  const variants = { variants: { art: {}, tools: {} } };
  for (const [variant, want] of [
    ["tools", printed],
    ["art", plain],
  ])
    assert.equal(
      by(byVariant({ art: false }, "inks"), variants, { variant }),
      want,
    );
  await looks(draw(fill({ pattern: "p" }, { overprint: "inks" }), two), TWO);
  // each cell of the grid holds both inks, overlapping in its middle
  const cells = subdivide(
    { depth: 2 },
    layers(
      ground("base"),
      square("a", [0.4, 0.4], 0.8),
      square("b", [0.6, 0.6], 0.8),
    ),
  );
  const gridded = draw(fill("s", { grid: [2, 2], overprint: "inks" }), cells);
  await looks(gridded, [
    ["both in the first cell", [50, 50], times(PINK, BLUE)],
    ["both in the last", [150, 150], times(PINK, BLUE)],
  ]);
  const contained = (overprint, content) =>
    draw(
      cutout(
        { shape: "square", size: 1, content: "i", fit: "contain", overprint },
        fill("s"),
      ),
      two,
      {},
      { content },
    );
  await looks(contained("inks", {}), TWO);
  const i =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  assert.equal(contained("inks", { i }), contained(undefined, { i }));
});

test("the PNG of a strip has every plate whole, however far the shapes reach", async () => {
  const far = layers(
    ground("base"),
    repeat(
      { across: 1 },
      layers(
        { ...shape("circle", { colour: "a", size: 1.6 }), opacity: 0.5 },
        square("b", [0.9, 0.9], 1.2),
      ),
    ),
    shape("circle", { colour: "b", size: 4 }),
  );
  for (const size of [
    [800, 100],
    [100, 800],
  ]) {
    const { svg } = make(
      fill("s", { overprint: "inks" }),
      { p: far },
      { sizes: { tile: size } },
    ).draw(item, "tile", { id: "t" });
    // the last circle covers the strip, so every pixel is blue, alone or over pink
    const png = pixelRows(await toPng(svg));
    for (const row of png)
      for (let x = 0; x < row.length; x += 4)
        assert.ok(
          row[x + 3] === 255 && row[x + 1] <= 122 && row[x] <= 2,
          `${size}: ${row.subarray(x, x + 4)}`,
        );
  }
});

test("a cutout showing its image is as without overprint; showing its child, it overprints", () => {
  const image =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  const cut = (overprint) =>
    draw(
      cutout({ shape: "circle", content: "i", overprint }, fill("s")),
      two,
      {},
      { content: { i: image } },
    );
  assert.equal(cut("inks"), cut(undefined));
  const child = draw(
    cutout({ shape: "circle", content: "i", overprint: "inks" }, fill("s")),
    two,
  );
  assert.equal(count(child, "<mask "), 2);
});

test("the nodes of every plate count towards the drawing's limits", () => {
  // 100,000 nodes, drawn once for the base and once for each ink
  const many = layers(
    ...two.children,
    ...Array(100_000).fill({ ...ground("a"), when: false }),
  );
  draw(fill("s"), many);
  assert.throws(
    () => draw(fill("s", { overprint: "inks" }), many),
    /more than 250000 pattern nodes/,
  );
});

const GOLD = [187, 139, 65];
const all = { overprint: "all" };
/** an image of one grey, a GIF of one pixel as a data URL */
const grey = (g) =>
  `data:image/gif;base64,${Buffer.from([
    ...Buffer.from("GIF89a"),
    ...[1, 0, 1, 0, 0x80, 0, 0, g, g, g, 0, 0, 0],
    ...[0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 0x44, 1, 0, 0x3b],
  ]).toString("base64")}`;

test("'all' multiplies the inks with everything under the node too; the base's pieces only clear them", async () => {
  const under = (node) => draw(over(solid("contrast"), node), two);
  const svg = under(fill("s", all));
  await looks(svg, [
    ["a", [30, 30], times(PINK, GOLD)],
    ["b", [170, 170], times(BLUE, GOLD)],
    ["both", [100, 100], times(PINK, BLUE, GOLD)],
    ["the base", [170, 30], GOLD],
  ]);
  assert.ok(!svg.includes("#f1e9d6"), "no base is painted");
  const hole = layers(ground("a"), square("base", [0.5, 0.5], 0.4));
  await looks(draw(over(solid("contrast"), fill("s", all)), hole), [
    ["a base shape", [100, 100], GOLD],
    ["round it", [20, 20], times(PINK, GOLD)],
  ]);
  // through splits and boxes, which hold no group
  await looks(
    under(
      box({ at: [0, 0], size: [1, 1] }, split("x", [["*", fill("s", all)]])),
    ),
    [["both, in a split", [100, 100], times(PINK, BLUE, GOLD)]],
  );
});

test("a cutout with 'all' prints what it holds over what is under it; its fill with 'all' reaches only its outline", async () => {
  const cut = (outer, inner) =>
    draw(
      over(
        solid("contrast"),
        cutout({ shape: "square", size: 0.9, ...outer }, fill("s", inner)),
      ),
      layers(ground("a"), square("b", [0.5, 0.5], 0.5)),
    );
  await looks(cut(all, {}), [
    ["one ink", [30, 30], times(PINK, GOLD)],
    ["both", [100, 100], times(PINK, BLUE, GOLD)],
  ]);
  // alone in the outline, its inks have nothing under them but each other, as in a box there
  const inBox = draw(
    over(
      solid("contrast"),
      cutout(
        { shape: "square", size: 0.9 },
        box({ at: [0, 0], size: [1, 1] }, fill("s", all)),
      ),
    ),
    layers(ground("a"), square("b", [0.5, 0.5], 0.5)),
  );
  for (const svg of [cut({}, all), inBox, cut({}, { ...all, opacity: 0.5 })]) {
    const half = svg.includes("opacity=");
    const seen = (c) => (half ? c.map((x, i) => (x + GOLD[i]) / 2) : c);
    await looks(svg, [
      ["one ink of a fill in the cutout", [30, 30], seen(PINK)],
      ["both", [100, 100], seen(times(PINK, BLUE))],
    ]);
  }
  await looks(
    draw(
      over(
        solid("contrast"),
        cutout(
          { shape: "square", size: 0.9 },
          over(
            solid("white"),
            cutout({ shape: "circle", colour: "a", ...all }),
          ),
        ),
      ),
      two,
    ),
    [["over the cutout's own white", [100, 100], PINK]],
  );
});

test("a cutout's image prints as one piece with 'all': white changes nothing and black prints black", async () => {
  const cut = (g, more) =>
    draw(
      over(
        fill("s"),
        cutout({
          shape: "square",
          size: 1,
          content: "i",
          stroke: "b",
          strokeWidth: 20,
          ...all,
          ...more,
        }),
      ),
      ground("a"),
      {},
      { content: { i: grey(g) } },
    );
  const at = [100, 100];
  const svg = cut(255);
  assert.equal(count(svg, "<mask "), 0);
  assert.match(svg, /<g style="mix-blend-mode:multiply"><clipPath/);
  await looks(svg, [
    ["white", at, PINK],
    ["the edge", [100, 5], times(PINK, BLUE)],
  ]);
  await looks(cut(0), [["black", at, [0, 0, 0]]]);
  const duotone = ["ink", "white"];
  await looks(cut(255, { duotone }), [["white in a duotone", at, PINK]]);
  await looks(cut(0, { duotone }), [
    ["black in a duotone", at, times(PINK, INK)],
  ]);
  const faded = cut(0, { opacity: 0.5 });
  assert.equal(count(faded, "opacity="), 1);
  await looks(faded, [["black, faded", at, PINK.map((c) => c / 2)]]);
});

test("'all' never reaches the page behind the drawing: a group isolates it, on the whole drawing", () => {
  const svg = draw(fill("s", all), two);
  assert.match(svg, /^<svg [^>]+><g style="isolation:isolate">.*<\/g><\/svg>$/);
  const styles = new Set(
    [...svg.matchAll(/ style="([^"]+)"/g)].map((m) => m[1]),
  );
  assert.deepEqual(
    styles,
    new Set(["isolation:isolate", "mix-blend-mode:multiply"]),
  );
  // the hashes a content policy allows them by, as the guide gives them
  const guide = readFileSync(
    new URL("../docs/guide/drawing.md", import.meta.url),
    "utf8",
  );
  for (const text of styles)
    assert.ok(
      guide.includes(
        `'sha256-${createHash("sha256").update(text).digest("base64")}'`,
      ),
    );
});

test("'all' with opacity is a thinner ink, on the group that multiplies", async () => {
  const layout = over(solid("contrast"), fill("s", { ...all, opacity: 0.5 }));
  const svg = draw(layout, two);
  assert.equal(
    count(svg, '<g opacity="0.5" style="mix-blend-mode:multiply">'),
    1,
  );
  const thin = (c) => c.map((x, i) => (x + GOLD[i]) / 2);
  await looks(svg, [
    ["a", [30, 30], thin(times(PINK, GOLD))],
    ["both", [100, 100], thin(times(PINK, BLUE, GOLD))],
    ["the base", [170, 30], GOLD],
  ]);
  // at 0 nothing is painted
  const none = draw(
    over(solid("contrast"), fill("s", { ...all, opacity: 0 })),
    two,
  );
  assert.equal(none, draw(solid("contrast"), two));
});

test("'all' in repeated cells multiplies with the pattern under each cell", async () => {
  const p = layers(
    ground("a"),
    repeat(
      { across: 2 },
      cutout({ shape: "square", size: 0.6, colour: "b", ...all }),
    ),
  );
  await looks(draw(over(solid("contrast"), fill("s")), p), [
    ...[
      [50, 50],
      [150, 50],
      [150, 150],
    ].map((at) => ["a cell", at, times(PINK, BLUE)]),
    ["between cells", [100, 100], PINK],
  ]);
});

test("a turned cutout prints over what is under it with 'all', as an image and as inks", async () => {
  const turned = { shape: "square", size: 0.6, rotate: 45, ...all };
  const on = (node, content) =>
    draw(over(solid("contrast"), node), ground("a"), {}, { content });
  await looks(on(cutout(turned, fill("s"))), [
    ["its corner", [100, 20], times(PINK, GOLD)],
    ["outside", [50, 50], GOLD],
  ]);
  const photo = { ...turned, content: "i", duotone: ["b", "white"] };
  await looks(on(cutout(photo), { i: grey(0) }), [
    ["its corner", [100, 20], times(BLUE, GOLD)],
    ["outside", [50, 50], GOLD],
  ]);
  await looks(on(cutout(photo), { i: grey(255) }), [
    ["white", [100, 100], GOLD],
  ]);
});
