// An image as a relief (#266): its darkness is measured once, by toDarkness, and kept with the item; a look's patterns read
// it as a relief, and thicken their pieces to it. The drawings are in test/perturb.snapshot.json, whose names begin with
// engrave, lift or darkness, and the browser job compares them too.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as moquette from "../src/index.js";
import { darknessOver } from "../src/darkness.js";
import { gridFor, measuredAgain } from "../src/to-darkness.js";
import {
  BALL,
  MEASURED,
  darknessOf,
  fine,
  photograph,
  printed,
  shade,
} from "./darkness-cases.js";
import { cmyk, gif, png } from "./made-images.js";
import { darkDigestCases } from "./perturb-render.js";
import { pixelRows } from "./pixel.js";

const {
  PATTERNS,
  around,
  checkCollection,
  createGenerator,
  cutout,
  darkness,
  each,
  fill,
  formatCollection,
  ground,
  layers,
  line,
  lookup,
  multiply,
  over,
  param,
  perturb,
  range,
  ref,
  repeat,
  row,
  shape,
  toDarkness,
  toPng,
  use,
  wrap,
} = moquette;
const engrave = (child, settings) =>
  perturb("engrave", { image: "inset", ...settings }, child);
const { stripes, dots, lines, checker } = fine(moquette);
const draw = (pattern, ...rest) => printed(moquette, pattern, ...rest);
const NONE = { item: { content: {} } },
  BARE = { image: "ball.png" };

const pinned = JSON.parse(
  readFileSync(new URL("./perturb.snapshot.json", import.meta.url), "utf8"),
);
const darkCases = darkDigestCases();
test("the pinned snapshot holds each drawing that reads an image, and no other", () => {
  assert.deepEqual(
    darkCases.map(([name]) => name).sort(),
    Object.keys(pinned)
      .filter((name) => /^(engrave|lift|darkness): /.test(name))
      .sort(),
  );
});
for (const [name, digested] of darkCases)
  test(`drawings that read an image match the pinned snapshot: ${name}`, () => {
    assert.equal(digested(), pinned[name]);
  });

test("toDarkness gives an image's darkness, cell by cell", async () => {
  assert.deepEqual(
    await toDarkness(photograph(), { across: 16 }),
    MEASURED,
    "the numbers every engine gives",
  );
  // black, half of it see-through below, fading to white; see-through is white
  const fades = (x, y) => [x * 17, x * 17, x * 17, y < 4 ? 255 : 0],
    eight = await toDarkness(png(16, 8, fades), { across: 8 });
  assert.deepEqual([eight.size, eight.columns], [[16, 8], 16]);
  assert.equal(eight.cells.slice(0, 16), "_xtokgcYTPLHD840");
  assert.equal(eight.cells.slice(64), "0".repeat(64));
  // 16 bits a channel are read as 8
  assert.deepEqual(
    await toDarkness(png(16, 8, fades, 16), { across: 8 }),
    eight,
  );
  assert.equal(
    (
      await toDarkness(
        gif(16, 8, (x) => x >> 2),
        { across: 8 },
      )
    ).cells,
    "____ggggLLLL0000".repeat(8),
  );
  // a cell is the mean of the pixels it covers, each by the share of it that it covers
  const halves = await toDarkness(
    png(12, 12, (x) => (x < 6 ? [0, 0, 0, 255] : [255, 255, 255, 255])),
    { across: 9 },
  );
  assert.equal(halves.cells.slice(0, 9), "____W0000");
  const dot = await toDarkness(png(1, 1, () => [0, 0, 0, 255]));
  assert.deepEqual(
    [dot.size, dot.columns, dot.cells],
    [[1, 1], 64, "_".repeat(64 * 64)],
  );
});

test("toDarkness lays its cells along the shorter side, and no more than it may", () => {
  assert.deepEqual(gridFor([1000, 909], 64), [70, 64]);
  assert.deepEqual(gridFor([909, 1000], 64), [64, 70]);
  assert.deepEqual(gridFor([3000, 1000], 64), [192, 64]);
  for (const size of [
    [10000, 1000],
    [1, 70000],
  ]) {
    const [columns, rows] = gridFor(size, 128);
    assert.ok(columns * rows <= 32768, `${columns} × ${rows}`);
    assert.ok(columns * rows > 30000, `${columns} × ${rows}`);
  }
});

test("toDarkness refuses what it can't measure", async () => {
  const image = photograph();
  const corrupt = image.slice(0, 80);
  const cases = [
    ["ball.png", {}, /takes an image's bytes, a Uint8Array; got string/],
    [Uint8Array.of(1, 2, 3), {}, /can't measure the image: /],
    [corrupt, {}, /resvg draws nothing from it/],
    [
      cmyk([
        [0, 0, 0, 0],
        [0, 0, 0, 255],
      ]),
      {},
      /as a JPEG in CMYK can't/,
    ],
    [png(8, 8, () => [0, 0, 0, 0]), {}, /all of it is transparent/],
    [image, { across: 7 }, /across must be a whole number from 8 to 128/],
    [image, { across: 129 }, /from 8 to 128; got 129/],
    [image, { across: 9.5 }, /whole number/],
    [image, { cells: 9 }, /toDarkness has no option "cells"|"cells"/],
  ];
  for (const [bytes, opts, message] of cases)
    await assert.rejects(toDarkness(bytes, opts), message);
});

test("numbers no more than a step out are kept", async () => {
  const image = photograph(),
    step = (by) => ({
      ...MEASURED,
      cells: String.fromCharCode(MEASURED.cells.charCodeAt(0) + by).concat(
        MEASURED.cells.slice(1),
      ),
    });
  const near = step(1);
  assert.equal(await measuredAgain(image, near), near);
  assert.deepEqual(await measuredAgain(image, step(2)), MEASURED);
  assert.equal(
    (await measuredAgain(image, MEASURED, 24)).columns,
    24,
    "a number of cells asked for",
  );
  // an image of another size is measured anew, about as finely
  const wide = await measuredAgain(
    png(80, 40, () => [0, 0, 0, 255]),
    MEASURED,
  );
  assert.deepEqual([wide.size, wide.columns], [[80, 40], 32]);
});

test("an image of another size is measured anew, at the counts it had", async () => {
  const shade = (w) => (x) => {
      const grey = Math.floor((250 * (x + 0.5)) / w);
      return [grey, grey, grey, 255];
    },
    stored = await toDarkness(png(60, 40, shade(60)), { across: 16 }),
    larger = await measuredAgain(png(120, 80, shade(120)), stored);
  assert.deepEqual(
    [larger.size, larger.columns, larger.cells.length],
    [[120, 80], stored.columns, stored.cells.length],
  );
});

test("a malformed darkness is refused, naming the item and the image", () => {
  const { cells } = BALL;
  const cases = [
    [
      { ...BALL, tone: 1 },
      'has darkness with the key "tone"; it is { size, columns, cells }',
    ],
    [
      { ...BALL, cells: cells.slice(1) },
      "has darkness.cells of 2303 characters, which isn't a whole number of rows of 48",
    ],
    [
      { ...BALL, cells: `${cells.slice(0, 12)}+${cells.slice(13)}` },
      'has the character "+" at place 12 of darkness.cells; a cell is one of 0-9, A-Z, a-z, - and _',
    ],
    [
      { ...BALL, size: [0, 10] },
      "has darkness.size [0,10]; it is [width, height], the image's size in pixels, whole numbers above 0",
    ],
    [
      { ...BALL, columns: 1.5 },
      "has darkness.columns 1.5; it is a whole number above 0",
    ],
    [
      { ...BALL, columns: 1, cells: "0".repeat(32769) },
      "has darkness.cells of 32769 characters; the most is 32768",
    ],
    [[], "has darkness []; it is { size, columns, cells }"],
  ];
  const gen = lookOf({ cover: fill({ pattern: "portrait" }) }),
    [item] = gen.compose([{ id: "tide" }]).collection;
  for (const [wrong, message] of cases) {
    const content = { inset: { src: "a.png", darkness: wrong } },
      said = (e) =>
        e.message.includes('image "inset"') && e.message.includes(message);
    assert.throws(() => checkCollection([{ id: "tide", content }]), said);
    assert.throws(() => gen.draw(item, "cover", { content }), said);
    assert.throws(() => gen.geometry(item, "cover", { content }), said);
  }
  const value = (inset) => () =>
    checkCollection([{ id: "tide", content: { inset } }]);
  assert.throws(
    value({ src: "", darkness: BALL }),
    /has a darkness but no image: its src is ""/,
  );
  assert.throws(
    value({ src: "a.png", tone: 1 }),
    /has the key "tone"; an image is a string or \{ src, show, darkness \}/,
  );
  value({ src: "https://example.com/a.png", darkness: BALL })();
  value({ src: "a.png", darkness: null })();
});

test("a collection keeps the numbers after the image", () => {
  const inset = { darkness: BALL, show: [0, 0, 0.5, 0.5], src: "a.png" };
  const [line] = formatCollection([{ id: "tide", content: { inset } }]).match(
    /\{"id".*/,
  );
  assert.ok(
    line.includes(
      `{"src":"a.png","show":[0,0,0.5,0.5],"darkness":{"size":[480,480],"columns":48,"cells":"`,
    ),
    line.slice(0, 200),
  );
});

const REGION = { x: 0, y: 0, w: 100, h: 100, side: 100 };
const PLAIN = { levels: 0, contrast: 0 };
test("the relief is laid over the region as an image covers a cutout", () => {
  // black at the left of the image, white at the right; the region shows its middle half
  const wide = { size: [20, 10], columns: 4, cells: "__00".repeat(2) },
    at = (options, show = null, region = REGION) =>
      darknessOver(wide, show, region, { ...PLAIN, ...options }).at;
  const seen = at();
  assert.ok(seen(0, 50) > 0.9 && seen(99, 50) < 0.1);
  assert.equal(seen(50, 50).toFixed(6), "0.500000");
  // the part an item names is laid over it instead
  assert.equal(at({ levels: [0, 1] }, [0, 0, 0.25, 0.5])(50, 50), 1);
  // beyond the image its edge goes on
  assert.equal(seen(-1000, -1000), 1);
  assert.equal(at({ invert: true })(-1000, 50), 0);
  // one cell, and an image of one darkness, are a half
  const flat = { size: [1, 1], columns: 1, cells: "k" };
  assert.equal(
    darknessOver(flat, null, REGION, {}).at(3, 4).toFixed(9),
    "0.500000000",
  );
  // a region smaller than a cell reads the image there
  const small = { x: 0, y: 0, w: 1, h: 1, side: 1 };
  assert.ok(Number.isFinite(at({}, null, small)(0.5, 0.5)));
});

test("the relief climbs no faster than `steepest`, in cells of any shape", () => {
  for (const columns of [12, 40]) {
    const image = { ...darknessOf(columns, 24), size: [100, 100] };
    for (const steepest of [2, 5]) {
      const { at } = darknessOver(image, null, REGION, { steepest });
      for (let y = 1; y < 99; y += 3)
        for (let x = 1; x < 99; x += 3)
          for (const [dx, dy] of [
            [1, 0],
            [0, 1],
          ]) {
            const climb = Math.abs(at(x + dx, y + dy) - at(x, y));
            assert.ok(
              climb <= steepest / 100 + 1e-9,
              `${climb} at ${x}, ${y} of ${columns} columns`,
            );
          }
    }
  }
});

/** how much of each square of a grid over the drawing isn't its ground */
async function inkOf(svg, squares = 6, ground = [0xf2, 0xee, 0x6a]) {
  const rows = pixelRows(await toPng(svg)).map((bytes) =>
      Array.from({ length: bytes.length / 4 }, (_, i) =>
        bytes.subarray(i * 4, i * 4 + 3),
      ),
    ),
    side = rows.length / squares,
    ink = Array(squares * squares).fill(0);
  rows.forEach((pixels, y) => {
    pixels.forEach((p, x) => {
      const far = Math.max(...ground.map((n, k) => Math.abs(n - p[k])));
      ink[Math.floor(y / side) * squares + Math.floor(x / side)] +=
        Math.min(1, far / (0x6a - 0x1c)) / side ** 2;
    });
  });
  return ink;
}
const correlation = (a, b) => {
  const mean = (list) => list.reduce((x, y) => x + y) / list.length,
    [ma, mb] = [mean(a), mean(b)],
    sum = (f) => a.reduce((n, _, i) => n + f(a[i] - ma, b[i] - mb), 0);
  return (
    sum((x, y) => x * y) / Math.sqrt(sum((x) => x * x) * sum((_, y) => y * y))
  );
};
test("engrave prints the image: as much ink as it is dark", async () => {
  const wanted = Array.from({ length: 36 }, (_, i) => {
    let sum = 0;
    for (let k = 0; k < 100; k++)
      sum += shade(
        ((i % 6) + ((k % 10) + 0.5) / 10) / 6,
        (Math.floor(i / 6) + (Math.floor(k / 10) + 0.5) / 10) / 6,
      );
    return sum / 100;
  });
  for (const [name, pattern] of Object.entries({
    stripes,
    dots,
    lines,
    checker,
  })) {
    const ink = await inkOf(draw(engrave(pattern), [240, 240])),
      light = await inkOf(draw(engrave(pattern, { invert: true }), [240, 240]));
    assert.ok(
      correlation(ink, wanted) > 0.93,
      `${name}: ${correlation(ink, wanted)}`,
    );
    assert.ok(correlation(light, wanted) < -0.9, `${name}, inverted`);
  }
  // a flat tone is the share asked for, of what is drawn
  for (const tone of [0.25, 0.5]) {
    const svg = draw(
      perturb("grey", {}, stripes),
      [240, 240],
      {},
      {
        perturbations: {
          grey: {
            moves: [
              moquette.thicken({ by: 1, to: tone, lightest: 0, darkest: 1 }),
            ],
          },
        },
      },
    );
    const [share] = await inkOf(svg, 1);
    assert.ok(Math.abs(share - tone) < 0.03, `${share} for ${tone}`);
  }
});

test("at a strength of 0 the child's own bytes are written, and no image is read", () => {
  const weigh = { strength: param("weight", 0) };
  for (const child of [stripes, dots, lines, PATTERNS.seigaiha])
    for (const name of ["engrave", "lift"])
      for (const given of [undefined, BARE, NONE])
        assert.equal(
          draw(
            perturb(name, { image: "inset", ...weigh }, child),
            undefined,
            given,
          ),
          draw(child, undefined, given),
        );
  // a strength that is 0 by chance alone still reads it
  assert.throws(
    () => draw(engrave(dots, { strength: range(0, 0) }), undefined, BARE),
    /has no darkness/,
  );
});

test("what engrave can't weigh is refused by name", () => {
  const at = 'layout "one": engrave at patterns.drawn ';
  const cases = [
    [
      shape("circle", { colour: "a", size: 0.4 }),
      "needs a ground: nothing its child draws covers the region",
    ],
    [ground("a"), "needs ink: its child draws only a ground"],
    [
      layers(
        ground("b"),
        cutout(
          { shape: "circle", size: 0.5, colour: "a", overprint: "all" },
          undefined,
        ),
      ),
      "can't weigh an overprinting node inside its child",
    ],
  ];
  for (const [child, message] of cases)
    assert.throws(
      () => draw(engrave(child)),
      (e) => e.message.startsWith(at + message),
    );
  // whatever the colours are, one that is the ground's included
  const heavy =
    /^Error: layout "one": engrave at patterns\.drawn can't weigh pieces that cover \d+(\.\d+)? times the region; the most is 1\.25$/;
  for (const name of ["seigaiha", "scales", "carpet", "target", "sunrise"])
    assert.throws(() => draw(engrave(PATTERNS[name])), heavy, name);
  const twin = {
    palette: {
      colours: Object.fromEntries(
        ["base", "a", "b", "c", "under", "ink"].map((n) => [n, "#1d2a6b"]),
      ),
    },
  };
  const same = (child) => draw(engrave(child), undefined, {}, twin);
  assert.throws(() => same(PATTERNS.seigaiha), heavy);
  same(dots);
});

test("rosette-12 can be weighed, and fine diagonal stripes aren't taken for ground", () => {
  const names = ["base", "a", "b", "c", "ink"],
    gen = createGenerator({
      palette: {
        colours: Object.fromEntries(
          names.map((n, i) => [n, `#${i}2${i}4${i}6`]),
        ),
      },
      roles: Object.fromEntries(names.map((n) => [n, { from: [n] }])),
      patterns: { portrait: engrave(PATTERNS["rosette-12"]) },
      layouts: { one: fill({ pattern: "portrait" }) },
      sizes: { one: [160, 160] },
    });
  const [item] = gen.compose([
    { id: "x", content: { inset: { src: "ball.png", darkness: BALL } } },
  ]).collection;
  assert.ok(gen.draw(item, "one").svg.includes("<path"));
  for (const across of [48, 96, 400])
    assert.ok(draw(engrave(fine(moquette, across).stripes), [160, 160]));
});

test("a second thicken, and one in the cells of each, are refused when the generator is made", () => {
  const mine = (...moves) => ({
    perturbations: { mine: { settings: { image: null }, moves } },
  });
  const inner = use("engrave", { image: "image" }),
    child = perturb("mine", { image: "inset" }, dots);
  assert.throws(
    () => draw(child, undefined, {}, mine(inner, inner)),
    /^Error: perturbations\.mine\.moves\[1\]: a list of moves holds one thicken, and this is a second$/,
  );
  assert.throws(
    () => draw(child, undefined, {}, mine(each({ across: 2 }, inner))),
    /thicken can't be made in the cells of each/,
  );
  assert.throws(() => draw(engrave(engrave(dots))), /one thicken/);
  // moves of other kinds go before it and after it, in one list as in several
  draw(child, undefined, {}, mine(use("stir"), inner, use("comb")));
});

test("a thicken and a wrap in one list of moves are refused when the generator is made, in either order", () => {
  const rolled = (child) => perturb("wrap", { round: 2, inner: 0.1 }, child),
    why =
      "a wrap and a thicken can't be made in one list of moves; leave one of them out, or show the image with lift, which goes with a wrap";
  const refused = (make, message) =>
    assert.throws(make, (e) => e.message === `${message}; ${why}`, message);

  // one perturb inside another, with others or a table between them
  const at = (inner, outer, path) =>
    `patterns.portrait${path}: "${inner}" is inside "${outer}" (patterns.portrait)`;
  refused(
    () => lookOf(COVER, engrave(rolled(dots))),
    at("wrap", "engrave", ".child"),
  );
  refused(
    () => lookOf(COVER, rolled(engrave(dots))),
    at("engrave", "wrap", ".child"),
  );
  refused(
    () => lookOf(COVER, engrave(perturb("comb", {}, rolled(dots)))),
    at("wrap", "engrave", ".child.child"),
  );
  refused(
    () => lookOf(COVER, rolled(lookup("n", { 1: engrave(dots) }, dots))),
    at("engrave", "wrap", '.child.values["1"]'),
  );

  // round a fill, in a layout, whose pattern may be the other
  const cover = (node) => ({ cover: node(fill({ pattern: "portrait" })) });
  refused(
    () => lookOf(cover(rolled), engrave(dots)),
    'patterns.portrait: "engrave" is inside "wrap" (layouts.cover)',
  );
  refused(
    () => lookOf(cover(engrave), rolled(dots)),
    'patterns.portrait: "wrap" is inside "engrave" (layouts.cover)',
  );
  assert.throws(
    () => lookOf(cover(engrave), engrave(dots)),
    /^Error: patterns\.portrait: "engrave" is inside "engrave" \(layouts\.cover\), .*one thicken$/,
  );

  // in a perturbation of the look's own, and in one it uses
  const own = (...moves) => ({ settings: { image: null }, moves }),
    print = use("engrave", { image: "image" }),
    mine = perturb("mine", { image: "inset" }, dots),
    made = (perturbations) => () => lookOf(COVER, mine, { perturbations });
  const place = "perturbations.mine.moves";
  for (const roll of [wrap(), use("wrap")]) {
    refused(
      made({ mine: own(roll, print) }),
      `${place}[1]: a thicken follows a wrap (${place}[0])`,
    );
    refused(
      made({ mine: own(print, roll) }),
      `${place}[1]: a wrap follows a thicken (${place}[0])`,
    );
  }
  refused(
    () => lookOf(COVER, rolled(mine), { perturbations: { mine: own(print) } }),
    at("mine", "wrap", ".child"),
  );
});

test("with a node between them, a thicken and a wrap are drawn, the inner first", () => {
  const { dots } = fine(moquette, 16),
    rolled = (child) => perturb("wrap", { round: 1, inner: 0.1 }, child);
  for (const pattern of [
    rolled(layers(engrave(dots))),
    engrave(layers(rolled(dots))),
  ])
    assert.ok(draw(pattern).includes("<path"));
});

test("a wrap scales what is printed in it, each piece about its own place", async () => {
  const { dots } = fine(moquette, 16),
    rolled = (child) =>
      draw(perturb("wrap", { round: 2, inner: 0.1 }, layers(child)));
  // a dot thickened to what it was is the dot it was
  const same = rolled(
    perturb("engrave", { image: "inset", strength: 0.0001 }, dots),
  );
  const pixels = async (svg) => pixelRows(await toPng(svg, { width: 240 })),
    [drawn, plain] = [await pixels(same), await pixels(rolled(dots))];
  let off = 0;
  drawn.forEach((row, y) => {
    row.forEach((n, x) => {
      if (Math.abs(n - plain[y][x]) > 100) off++;
    });
  });
  assert.ok(off < 0.01 * 4 * 240 * 240, `${off} apart`);
});

test("the size of printed dots grows evenly with how many there are", () => {
  const dot = shape("circle", { colour: "a", size: 0.6 });
  let last = Infinity;
  // as far apart as they are 20 to 72 across a region of 160, in a small one
  for (let across = 20; across <= 72; across++) {
    const cells = repeat({ lattice: "hex", cell: 160 / across }, dot),
      { length } = draw(engrave(layers(ground("b"), cells)), [30, 30]);
    assert.ok(length < 1.5 * last, `${across} across: ${length} after ${last}`);
    last = length;
  }
});

test("a shape nearly a circle isn't printed as one", () => {
  // two arcs that meet in a corner at each end, a tenth narrower than long
  const almond = [
    ["M", -0.5, 0],
    ["A", 0.505, 0, 1, 0.5, 0],
    ["A", 0.505, 0, 1, -0.5, 0],
    ["Z"],
  ];
  const svg = draw(
    engrave(
      layers(
        ground("b"),
        repeat({ across: 4 }, shape("almond", { colour: "a", size: 0.8 })),
      ),
    ),
    undefined,
    {},
    { userShapes: { almond } },
  );
  assert.doesNotMatch(svg, /stroke-linecap="round"/);
});

test("the options of an image's relief are checked", () => {
  const cases = [
    [{ blur: 0.3 }, "engrave's blur must be from 0 to 0.25, not 0.3"],
    [{ levels: 0.5 }, "must be 0 or more and less than 0.5, not 0.5"],
    [{ levels: [0.8, 0.2] }, "must be [white, black] with white below black"],
    [{ darkest: 1.2 }, "engrave's darkest must be from 0 to 1, not 1.2"],
    [{ image: param("which") }, "must be an image's name, written plainly"],
    [{ image: undefined }, '"engrave" needs "image"'],
  ];
  for (const [settings, message] of cases)
    assert.throws(
      () => draw(engrave(dots, settings)),
      (e) => e.message.includes(message),
      message,
    );
  assert.throws(
    () =>
      draw(perturb("comb", { strength: darkness("inset", { blr: 1 }) }, dots)),
    /darkness has no option "blr"/,
  );
});

test("a lightest above the darkest is refused when the generator is made, where both are constants", () => {
  const refused = (child, message, perturbations) =>
    assert.throws(
      () => lookOf(COVER, child, { perturbations }),
      (e) => e.message.includes(message),
      message,
    );
  const problem = (a, b) =>
    `thicken's lightest must be no more than its darkest, not ${a} and ${b}`;
  refused(engrave(dots, { lightest: 0.9, darkest: 0.2 }), problem(0.9, 0.2));
  // a default counts
  refused(engrave(dots, { lightest: 0.97 }), problem(0.97, 0.94));
  refused(layers(engrave(dots, { darkest: 0.01 })), problem(0.06, 0.01));

  // a perturbation that uses engrave: what it gives, and what it leaves to its own settings
  const mine = (settings, given) => ({
    mine: {
      settings: { image: null, ...settings },
      moves: [use("engrave", { image: "image", ...given })],
    },
  });
  const inset = (settings) =>
    perturb("mine", { image: "inset", ...settings }, dots);
  refused(
    inset(),
    `perturbations.mine.moves[0]: ${problem(0.97, 0.94)}`,
    mine({}, { lightest: 0.97 }),
  );
  const low = mine({ low: 0.5 }, { lightest: "low" });
  refused(inset({ low: 0.95 }), problem(0.95, 0.94), low);
  refused(
    inset(),
    problem(0.95, 0.94),
    mine({ low: 0.95 }, { lightest: "low" }),
  );
  lookOf(COVER, inset({ low: 0.9 }), { perturbations: low });
  lookOf(COVER, engrave(dots, { lightest: 0.94 }));

  // one that a param gives is known when the item is drawn
  lookOf(COVER, engrave(dots, { lightest: param("low", 0.97) }));
  assert.throws(
    () => draw(engrave(dots, { lightest: param("low", 0.97) })),
    (e) => e.message.includes(problem(0.97, 0.94)),
  );
});

const COVER = { cover: fill({ pattern: "portrait" }) };
/** a look with one pattern printed from an image, or `portrait` */
function lookOf(layouts, portrait = engrave(ref("fine", { depth: 1 })), extra) {
  const colours = { base: "#1d2a6b", a: "#ff9f1c", b: "#f2ee6a" };
  return createGenerator({
    palette: { colours },
    roles: Object.fromEntries(
      Object.keys(colours).map((n) => [n, { from: [n] }]),
    ),
    patterns: { fine: dots, portrait },
    layouts,
    sizes: Object.fromEntries(Object.keys(layouts).map((k) => [k, [100, 100]])),
    ...extra,
  });
}

test("an image without numbers is refused, and one that isn't there may be optional", () => {
  const cover = { cover: fill({ pattern: "portrait" }) },
    gen = lookOf(cover),
    [item] = gen.compose([
      { id: "tide", content: { inset: "a.png" } },
    ]).collection,
    without = { ...item, content: {} };
  const unmeasured =
    'item "tide": layout "cover" reads image "inset" as a relief, and it has no darkness; make it with toDarkness, or with moquette darkness';
  assert.throws(() => gen.draw(item, "cover"), { message: unmeasured });
  assert.throws(() => gen.draw(without, "cover"), {
    message: 'item "tide": layout "cover" needs content "inset"',
  });
  const problem = {
    item: "tide",
    layout: "cover",
    kind: "content",
    field: "inset",
  };
  assert.deepEqual(gen.problems(item), [{ ...problem, problem: "darkness" }]);
  const placed = gen.draw(item, "cover", { placeholders: true });
  assert.deepEqual(placed.problems, [{ ...problem, problem: "darkness" }]);
  assert.deepEqual(
    gen.draw(without, "cover", { placeholders: true }).problems,
    [{ ...problem, problem: "missing" }],
  );
  // where it isn't there and needn't be, the child is drawn as it is
  const may = lookOf(
      cover,
      engrave(ref("fine", { depth: 1 }), { optional: true }),
    ),
    plain = lookOf(cover, ref("fine", { depth: 1 }));
  const drawnBy = (g, it) => g.draw(it, "cover", { id: "x" }).svg;
  assert.equal(drawnBy(may, without), drawnBy(plain, without));
  assert.equal(
    gen.draw(without, "cover", { id: "x", placeholders: true }).svg,
    drawnBy(plain, without),
  );
  assert.throws(() => may.draw(item, "cover"), { message: unmeasured });
  assert.equal(may.reads.cover.content.inset.required, false);
  // geometry needs no numbers
  assert.deepEqual(gen.geometry(item, "cover").problems, []);
});

const measured = (cells = BALL) => ({
  inset: { src: "a.png", darkness: cells },
});
test("reads says which images are read as reliefs", () => {
  const gen = lookOf({
    cover: fill({ pattern: "portrait" }),
    frame: cutout({ shape: "circle", content: "inset", size: 0.5 }),
  });
  assert.deepEqual(gen.reads.cover.content, {
    inset: { required: true, darkness: true },
  });
  assert.deepEqual(gen.reads.frame.content, { inset: { required: true } });
});

test("numbers change the ids and the picture only of a drawing that reads them", () => {
  const gen = lookOf({
    cover: fill({ pattern: "portrait" }),
    frame: cutout({ shape: "circle", content: "inset", size: 0.5 }),
  });
  const [item] = gen.compose([
      { id: "tide", content: { inset: "a.png" } },
    ]).collection,
    svg = (layout, content) =>
      gen.draw({ ...item, content }, layout, {
        images: () => "https://example.com/a.png",
      }).svg;
  assert.equal(svg("frame", measured()), svg("frame", item.content));
  const idOf = (s) => /id="([^"]+)-0"/.exec(s)[1];
  assert.notEqual(
    idOf(svg("cover", measured())),
    idOf(svg("cover", measured(darknessOf(20)))),
  );
});

test("changes lists a changed blur, and nothing for a changed image", () => {
  const cover = { cover: fill({ pattern: "portrait" }) },
    gen = lookOf(cover),
    items = gen.compose([{ id: "tide", content: measured() }]).collection;
  const blurred = lookOf(
    cover,
    engrave(ref("fine", { depth: 1 }), { blur: 0.05 }),
  );
  assert.deepEqual(
    gen.changes(items, blurred).items.map(({ id, layouts }) => [id, layouts]),
    [["tide", ["cover"]]],
  );
  const again = [{ ...items[0], content: measured(darknessOf(20)) }];
  assert.deepEqual(gen.changes(again, lookOf(cover)).items, []);
});

test("a layout with a fixed design reads no image", () => {
  const { design } = lookOf({ cover: fill({ pattern: "fine" }) }).compose([
    { id: "tide" },
  ]).collection[0];
  assert.throws(
    () =>
      lookOf({ cover: fill({ pattern: "portrait" }) }, undefined, {
        fixed: { cover: design },
      }),
    /"engrave" reads the item's image "inset"; layout "cover" has a fixed design, which reads nothing of the item/,
  );
});

test("inks that overprint are weighed as the pattern is drawn in all of them", () => {
  const two = layers(
      ground("base"),
      row({ size: 1 / 40 }, ground(moquette.cycle("a", "c"))),
    ),
    widths = (svg) =>
      [...svg.matchAll(/stroke-width="([\d.]+)"/g)].map(([, n]) => n);
  const plates = widths(
    draw(engrave(two), undefined, { node: { overprint: "inks" } }),
  );
  assert.deepEqual(new Set(plates), new Set(widths(draw(engrave(two)))));
});

test("a dashed line keeps its dashes, and only its width changes", () => {
  const dashed = layers(
    ground("b"),
    row(
      { size: 1 / 20 },
      moquette.line(
        [
          [0.5, 0],
          [0.5, 1],
        ],
        { colour: "a", width: 0.4, dash: [0.8, 0.6] },
      ),
    ),
  );
  const dash = (svg) =>
    new Set([...svg.matchAll(/stroke-dasharray="([^"]+)"/g)].map(([, d]) => d));
  assert.deepEqual(dash(draw(engrave(dashed))), dash(draw(dashed)));
});

test("a picture of 240 by 240 stays within its recorded size", () => {
  const photo = { image: { src: "a.png", darkness: darknessOf(64) } };
  for (const [name, [pattern, bytes]] of Object.entries(SIZES)) {
    const { length } = draw(pattern, [240, 240], photo);
    assert.ok(length <= bytes, `${name}: ${length} bytes, of ${bytes}`);
  }
});

test("what a hole inside engrave holds is printed, and what one round it holds isn't", () => {
  const drop = (holds, child) => perturb("drop", { size: 0.6, holds }, child),
    held = layers(
      ground("c"),
      row({ size: 1 / 32 }, ground(moquette.cycle(null, "base"))),
    ),
    inside = draw(engrave(drop(held, stripes))),
    round = draw(drop(held, engrave(stripes))),
    plain = draw(drop(held, stripes)),
    // the paths of the colour only the hole holds
    ink = (svg) =>
      [...svg.matchAll(/<path d="([^"]*)" fill="#1d2a6b"/g)].map((m) => m[1]);
  assert.equal(ink(plain).length > 0, true);
  assert.deepEqual(ink(round), ink(plain));
  assert.notDeepEqual(ink(inside), ink(plain));

  // a plain colour has no pieces to thicken; a pattern with no ground can't be weighed, there as in the child
  draw(engrave(drop(ground("c"), stripes)));
  assert.throws(
    () =>
      draw(engrave(drop(shape("circle", { size: 0.4, colour: "c" }), stripes))),
    /engrave at patterns\.drawn needs a ground/,
  );
});

test("a printed image parts round a layout's sheet", async () => {
  const sheet = cutout({ shape: "square", size: [0.5, 0.3], colour: "a" }),
    sleeve = (layout, portrait) => {
      const gen = lookOf({ sleeve: layout }, portrait),
        [item] = gen.compose([
          { id: "tide", content: { inset: { src: "a.png", darkness: BALL } } },
        ]).collection;
      return gen.draw(item, "sleeve", { id: "x" }).svg;
    },
    printed = engrave(ref("fine", { depth: 1 })),
    parted = sleeve(around({}, fill({ pattern: "portrait" }), sheet), printed);
  // the image is read whether the pattern or the fill is printed
  assert.equal(
    sleeve(
      around({}, engrave(fill({ pattern: "fine" })), sheet),
      ground("base"),
    ),
    parted,
  );
  assert.equal(
    sleeve(
      around({ strength: 0 }, fill({ pattern: "portrait" }), sheet),
      printed,
    ),
    sleeve(over(fill({ pattern: "portrait" }), sheet), printed),
  );
  // none of the picture lies in the sheet, where a faded one would show it
  const bare = sleeve(
      around({}, fill({ pattern: "portrait" }), { ...sheet, colour: null }),
      printed,
    ),
    rows = pixelRows(await toPng(bare, { width: 100 })),
    each = rows[0].length / 100;
  for (let y = 38; y < 62; y += 3)
    for (let x = 28; x < 72; x += 3) {
      const at = [...rows[y].subarray(x * each, x * each + 3)];
      assert.deepEqual(at, [...rows[50].subarray(50 * each, 50 * each + 3)]);
    }
});

test("only what a hole moves is written as outlines", () => {
  const drop = (reach, child) => perturb("drop", { size: 0.2, reach }, child),
    strokes = (svg) =>
      [...svg.matchAll(/<path d="([^"]*)"[^>]* stroke-width="[^"]*"/g)]
        .flatMap(([, d]) => d.match(/[Mm][^Mm]*/g))
        .filter((line) => line.endsWith("h0")).length,
    [none, near, far] = [
      engrave(dots),
      engrave(drop(0.05, dots)),
      engrave(drop(2, dots)),
    ].map((pattern) => draw(pattern));
  assert.ok(strokes(near) > strokes(none) * 0.8, `${strokes(near)} dots`);
  assert.ok(strokes(far) < strokes(near) / 2, `${strokes(far)} dots`);
  assert.ok(near.length < none.length * 1.5);
  // nothing is moved in the child's own bytes when the hole is out of sight
  const away = perturb("drop", { at: [4, 4], size: 0.2, reach: 0.05 }, dots);
  assert.equal(strokes(draw(engrave(away))), strokes(none));
});

test("strokes of one width that meet are written as one line", () => {
  const outlines = layers(
      ground("b"),
      repeat(
        { lattice: "square", across: 8 },
        line(
          [
            [0.2, 0.2],
            [0.8, 0.2],
            [0.5, 0.8],
            [0.2, 0.2],
          ],
          { colour: "a", width: 0.1 },
        ),
      ),
    ),
    white = { ...BALL, cells: "0".repeat(BALL.cells.length) },
    svg = draw(engrave(outlines), [240, 240], {
      image: { src: "a.png", darkness: white },
    }),
    strokes = svg.match(/<path[^>]*stroke-linejoin="round"[^>]*>/g);
  assert.match(svg, /stroke-linecap="round"/);
  assert.doesNotMatch(svg, /stroke-width="0"/);
  // each of the triangles is one line, begun once
  assert.equal(strokes.length, 1);
  assert.equal(/ d="([^"]+)"/.exec(strokes[0])[1].match(/m/gi).length, 81);
});
const lift = (child) => perturb("lift", { image: "inset" }, child);
const SIZES = {
  stripes: [engrave(stripes), 15_000],
  dots: [engrave(dots), 18_000],
  lines: [engrave(lines), 9_500],
  checker: [engrave(checker), 22_000],
  "lines, lifted": [lift(lines), 5_600],
  "lines, combed where it is dark": [
    perturb("comb", { strength: multiply(0.2, darkness("inset")) }, lines),
    10_000,
  ],
};
