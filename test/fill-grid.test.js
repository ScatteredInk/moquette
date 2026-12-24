// A fill's grid (#199 L9): `grid: [columns, rows]` divides the region evenly, a subdivide that divides the region cuts along
// its lines, and geometry gives it, so what shares the region can be placed on the same lines by fractions.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createGenerator,
  split,
  fill,
  solid,
  over,
  cutout,
  panels,
  border,
  box,
  anchor,
  param,
  byVariant,
  lookup,
  cycle,
  once,
  pick,
  range,
  chance,
  ground,
  shape,
  layers,
  repeat,
  turn,
  subdivide,
  ref,
} from "../src/index.js";
import { accentRoles } from "./look-roles.js";

const INK = "#111111";
const colours = {
  red: "#dd3333",
  blue: "#3366cc",
  sand: "#eeeedd",
  teal: "#008888",
  plum: "#663366",
};
// blocks ruled in ink, so every cut can be read from the drawing
const ruled = (depth, opts = {}) =>
  subdivide(
    { depth, min: depth, rule: 0.003, ruleColour: "ink", ...opts },
    ground("a"),
  );
const blocks = (depth, opts) => layers(ground("base"), ruled(depth, opts));
const spots = repeat(
  { across: 4 },
  shape("circle", { colour: "a", size: 0.5 }),
);

const make = (layout, patterns, { size = [740, 714], ...extra } = {}) =>
  createGenerator({
    palette: { colours },
    roles: accentRoles(2, { ink: INK }),
    patterns,
    layouts: { page: layout },
    sizes: { page: size },
    ...extra,
  });
const items = (gen, n = 6) =>
  gen.compose(Array.from({ length: n }, (_, i) => ({ id: `i${i}` })))
    .collection;
const drawn = (gen, item, opts) => gen.draw(item, "page", { id: "x", ...opts });
/** the cuts of a drawing's ruled blocks: { x: whether the cut is on x, at, from, to }, in px */
const cutsOf = (svg) =>
  [
    ...svg.matchAll(
      /<path d="M([\d.-]+) ([\d.-]+)L([\d.-]+) [\d.-]+L[\d.-]+ ([\d.-]+)L[^"]*Z" fill="#111111"\/>/g,
    ),
  ].map((m) => {
    const [x0, y0, x1, y1] = m.slice(1).map(Number);
    return x1 - x0 < y1 - y0
      ? { x: true, at: (x0 + x1) / 2, from: y0, to: y1 }
      : { x: false, at: (y0 + y1) / 2, from: x0, to: x1 };
  });
/** the cuts in cells of the grid over [x, y, w, h]: those off its lines, and of them those reaching beyond one cell */
const offGrid = (cuts, [x, y, w, h], [columns, rows]) => {
  const across = (v) => ((v - x) / w) * columns,
    down = (v) => ((v - y) / h) * rows;
  const off = cuts.filter((c) => {
    const at = c.x ? across(c.at) : down(c.at);
    return Math.abs(at - Math.round(at)) * (c.x ? w / columns : h / rows) > 0.1;
  });
  const beyond = off.filter((c) => {
    const f = c.x ? down : across;
    return Math.floor(f(c.from) + 0.02) + 1 < Math.ceil(f(c.to) - 0.02);
  });
  return { off, beyond };
};
/** the grid lines cut, on x and on y, as whole numbers */
const linesCut = (cuts, [, , w, h], [columns, rows]) => {
  const lines = (x, n, len) =>
    [
      ...new Set(
        cuts.filter((c) => c.x === x).map((c) => Math.round((c.at / len) * n)),
      ),
    ].sort((a, b) => a - b);
  return [lines(true, columns, w), lines(false, rows, h)];
};
const SIZES = [
  [740, 714],
  [370, 357],
  [740, 2100],
  [1600, 540],
  [540, 3000],
  [90, 86],
];

test("every cut is on a grid line or inside one cell, at any size, shape and ratio", () => {
  const patterns = {
    even: blocks(8, { min: 5, stop: chance(0.2) }),
    uneven: blocks(7, { ratio: 0.35 }),
    random: blocks(7, { min: 2, stop: chance(0.2), ratio: range(0.2, 0.8) }),
    extreme: blocks(7, { ratio: pick(0, 1, 0.5) }),
  };
  for (const grid of [
    [8, 4],
    [6, 5],
    [1, 7],
    [3, 1],
  ])
    for (const pattern of Object.keys(patterns)) {
      const gen = make(fill({ pattern, grid }), patterns);
      for (const size of SIZES)
        for (const item of items(gen)) {
          const cuts = cutsOf(drawn(gen, item, { size }).svg);
          assert.ok(cuts.length, `${pattern} ${size}`);
          assert.deepEqual(
            offGrid(cuts, [0, 0, ...size], grid).beyond,
            [],
            `${pattern}, ${grid}, ${size}, ${item.id}`,
          );
        }
    }
});

test("without the grid the same blocks cut off its lines, so the test above can fail", () => {
  const gen = make(fill({ pattern: "p" }), { p: blocks(5) }),
    [item] = items(gen, 1),
    size = [740, 2100];
  const { beyond } = offGrid(
    cutsOf(drawn(gen, item, { size }).svg),
    [0, 0, ...size],
    [8, 4],
  );
  assert.ok(beyond.length);
});

test("a block is cut on the line nearest its ratio, the nearer to its start of two as near", () => {
  // one cut of a row of cells
  const first = (columns, ratio) => {
    const gen = make(
      fill({ pattern: "p", grid: [columns, 1] }),
      { p: blocks(1, { ratio }) },
      { size: [columns * 100, 100] },
    );
    const [cut] = cutsOf(drawn(gen, items(gen, 1)[0]).svg);
    assert.equal(cut.x, true);
    return Math.round(cut.at) / 100;
  };
  assert.equal(first(8, 0.5), 4);
  assert.equal(first(5, 0.5), 2);
  assert.equal(first(3, 0.5), 1);
  assert.equal(first(5, 0.52), 3);
  assert.equal(first(8, 0.3), 2);
  // 0.07 × 50 is a hair over 3.5 in floating point, and still a tie
  assert.equal(first(50, 0.07), 3);
  // never on the block's own edges
  assert.equal(first(8, 0), 1);
  assert.equal(first(8, 1), 7);
});

test("a cut crosses the longer side in px, except a side one cell long while the other has a line", () => {
  const cut = (grid, size, depth = 1) => {
    const gen = make(
      fill({ pattern: "p", grid }),
      { p: blocks(depth) },
      { size },
    );
    return cutsOf(drawn(gen, items(gen, 1)[0]).svg);
  };
  assert.equal(cut([2, 8], [400, 100])[0].x, true);
  assert.equal(cut([8, 2], [100, 400])[0].x, false);
  // the longer side is one cell long
  assert.equal(cut([1, 4], [400, 100])[0].x, false);
  assert.equal(cut([4, 1], [100, 400])[0].x, true);
  // one cell both ways: as without a grid
  assert.equal(cut([1, 1], [400, 100])[0].x, true);
  // equal sides are cut on x at every size, whatever rounding makes of them
  for (const s of [90, 100, 333, 1234.5]) {
    const cuts = cut([3, 3], [s, s], 4);
    assert.deepEqual(
      cuts.map((c) => c.x),
      cut([3, 3], [600, 600], 4).map((c) => c.x),
      `${s}`,
    );
  }
});

test("depth is unchanged: enough levels reach every line, fewer leave some uncut, and nothing is refused", () => {
  const at = (depth, grid) => {
    const gen = make(fill({ pattern: "p", grid }), { p: blocks(depth) });
    const cuts = cutsOf(drawn(gen, items(gen, 1)[0]).svg);
    assert.equal(cuts.length, 2 ** depth - 1);
    return linesCut(cuts, [0, 0, 740, 714], grid);
  };
  const upTo = (n) => Array.from({ length: n - 1 }, (_, i) => i + 1);
  assert.deepEqual(at(5, [8, 4]), [upTo(8), upTo(4)]);
  assert.deepEqual(at(5, [16, 16]), [
    [2, 4, 6, 8, 10, 12, 14],
    [4, 8, 12],
  ]);
});

test("a grid on the cuts a pattern makes already draws the same SVG; without a grid nothing changes", () => {
  const patterns = {
    bitmap: blocks(8, { min: 5, stop: chance(0.15) }),
    chips: blocks(5, { min: 2, stop: chance(0.35) }),
  };
  const plain = make(over(fill("d"), solid("a", { when: false })), patterns);
  const all = items(plain);
  for (const [pattern, grid] of [
    ["bitmap", [16, 16]],
    ["chips", [8, 4]],
    // a grid of one cell has no line to cut along
    ["chips", [1, 1]],
  ]) {
    const gen = make(fill("d", { grid }), patterns);
    for (const item of all) {
      const same = {
        ...item,
        design: { ...item.design, patterns: { d: pattern } },
      };
      assert.equal(drawn(gen, same).svg, drawn(plain, same).svg);
    }
  }
});

test("the grid keeps a pattern's random values: the same blocks stop dividing", () => {
  const p = { p: blocks(6, { min: 1, stop: chance(0.4) }) };
  const plain = make(fill("d"), p),
    gridded = make(fill("d", { grid: [6, 5] }), p);
  for (const item of items(plain))
    assert.equal(
      cutsOf(drawn(gridded, item).svg).length,
      cutsOf(drawn(plain, item).svg).length,
    );
});

test("a subdivide in layers, through ref or chosen by a lookup among layers keeps to the grid", () => {
  const patterns = {
    p: blocks(6, { ratio: range(0.2, 0.8) }),
    viaRef: layers(ground("base"), ref("p", { depth: 1 })),
    chosen: layers(
      ground("base"),
      lookup("x", { a: ruled(6, { ratio: 0.3 }) }, spots),
    ),
  };
  for (const pattern of ["p", "viaRef", "chosen"]) {
    const gen = make(fill({ pattern, grid: [6, 5] }), patterns);
    for (const item of items(gen)) {
      const cuts = cutsOf(drawn(gen, item, { params: { x: "a" } }).svg);
      assert.ok(cuts.length, pattern);
      assert.deepEqual(offGrid(cuts, [0, 0, 740, 714], [6, 5]).beyond, []);
    }
  }
});

test("in a long region a subdivide a lookup chooses keeps to the grid, and any other entry draws as without one", () => {
  const p = layers(
    ground("base"),
    lookup(
      "x",
      { a: ruled(6, { ratio: 0.3 }), b: spots },
      shape("circle", { colour: "a" }),
    ),
  );
  const grid = [6, 5];
  const plain = make(fill("d"), { p }),
    gridded = make(fill("d", { grid }), { p });
  const [item] = items(plain, 1);
  for (const size of [
    [1600, 500],
    [500, 1600],
    [1600, 200],
  ]) {
    const svg = (gen, x) => drawn(gen, item, { size, params: { x } }).svg;
    const cuts = cutsOf(svg(gridded, "a"));
    const { off, beyond } = offGrid(cuts, [0, 0, ...size], grid),
      on = cuts.filter((c) => !off.includes(c));
    assert.deepEqual(linesCut(on, [0, 0, ...size], grid), [
      [1, 2, 3, 4, 5],
      [1, 2, 3, 4],
    ]);
    assert.deepEqual(beyond, []);
    // without a grid it is tiled in square cells
    assert.notEqual(svg(plain, "a"), svg(gridded, "a"));
    assert.match(svg(plain, "a"), /clip-path="url\(#x-0-/);
    for (const x of ["b", "other"])
      assert.equal(svg(gridded, x), svg(plain, x), `${size} ${x}`);
  }
});

test("a long cutout's own fill keeps to its grid, a looked-up subdivide included", () => {
  const p = layers(
    ground("base"),
    lookup("x", { a: ruled(6, { ratio: 0.3 }) }),
  );
  const grid = [6, 5];
  const gen = make(
    cutout({ shape: "square", size: [1, 0.2] }, fill("d", { grid })),
    { p },
  );
  const [item] = items(gen, 1),
    params = { x: "a" };
  const region = gen.geometry(item, "page", { params }).regions.at(-1);
  assert.ok(region.box[2] > 3 * region.box[3]);
  assert.deepEqual(region.grid, grid);
  const cuts = cutsOf(drawn(gen, item, { params }).svg);
  const { off, beyond } = offGrid(cuts, region.box, grid);
  assert.ok(cuts.length > off.length);
  assert.deepEqual(beyond, []);
});

test("byVariant gives a grid, and each variant's layouts are checked for a pattern that can use it", () => {
  const patterns = { p: blocks(6, { ratio: 0.3 }), spots };
  const variants = { wide: {}, tall: {} };
  const [composed] = items(make(fill({ pattern: "p" }), patterns), 1);
  for (const grid of [
    byVariant({ wide: [8, 3] }, [3, 8]),
    [byVariant({ wide: 8 }, 3), byVariant({ wide: 3 }, 8)],
  ]) {
    const gen = make(fill({ pattern: "p", grid }), patterns, { variants });
    for (const [variant, want] of [
      ["wide", [8, 3]],
      ["tall", [3, 8]],
    ]) {
      const item = { ...composed, variant };
      assert.deepEqual(gen.geometry(item, "page").regions[0].grid, want);
      const cuts = cutsOf(drawn(gen, item).svg);
      assert.ok(cuts.length);
      assert.deepEqual(offGrid(cuts, [0, 0, 740, 714], want).beyond, []);
    }
  }
  // a wrong entry, and a variant whose slot holds no pattern that can cut along the grid
  assert.throws(
    () =>
      make(
        fill({ pattern: "p", grid: byVariant({ wide: [8, 0] }, [3, 8]) }),
        patterns,
        { variants },
      ),
    /layouts\.page\.grid\[1\]: the rows of a fill's grid .* not 0/,
  );
  const slotted = (layout) =>
    make(layout, patterns, {
      slots: { d: ["p"] },
      variants: { wide: {}, tall: { slots: { d: ["spots"] } } },
    });
  assert.throws(
    () => slotted(fill("d", { grid: [8, 3] })),
    /layouts\.page\.grid: no pattern the slot "d" can choose divides the region/,
  );
  assert.doesNotThrow(() =>
    slotted(over(byVariant({ wide: fill("d", { grid: [8, 3] }) }, fill("d")))),
  );
});

test("a subdivide in a frame of its own, and other patterns, draw as without the grid", () => {
  const inner = ruled(4, { ratio: 0.3 });
  const patterns = {
    cell: layers(ground("base"), repeat({ across: 1 }, inner)),
    whole: layers(
      ground("base"),
      shape("square", { size: 1, stretch: true }, inner),
    ),
    turned: layers(ground("base"), turn(0, inner)),
    halved: layers(
      ground("base"),
      subdivide({ depth: 1, min: 0, stop: true }, inner),
    ),
    spots,
  };
  // beside a pattern that uses the grid, so the slot is accepted
  patterns.p = blocks(3);
  const plain = make(fill("d"), patterns),
    gridded = make(fill("d", { grid: [5, 7] }), patterns);
  const [item] = items(plain, 1);
  for (const d of ["cell", "whole", "turned", "halved", "spots"]) {
    const it = { ...item, design: { ...item.design, patterns: { d } } };
    assert.equal(drawn(gridded, it).svg, drawn(plain, it).svg, d);
  }
  const it = { ...item, design: { ...item.design, patterns: { d: "p" } } };
  assert.notEqual(drawn(gridded, it).svg, drawn(plain, it).svg);
});

test("a grid lies over the fill's own region: a split's part, a cutout's larger box, a pattern's frame", () => {
  const patterns = { p: blocks(6, { ratio: 0.3 }) };
  const grid = [6, 5];
  const part = make(
    split("y", [
      [0.32, solid("base")],
      ["*", fill({ pattern: "p", grid })],
    ]),
    patterns,
  );
  const within = make(
    cutout({ shape: "square", size: 0.5 }, fill({ pattern: "p", grid })),
    patterns,
  );
  for (const gen of [part, within]) {
    const [item] = items(gen, 1);
    const region = gen
      .geometry(item, "page")
      .regions.find((r) => r.type === "fill");
    assert.deepEqual(region.grid, grid);
    const cuts = cutsOf(drawn(gen, item).svg);
    assert.ok(cuts.length);
    assert.deepEqual(offGrid(cuts, region.box, grid).beyond, []);
  }
  assert.deepEqual(
    within.geometry(items(within, 1)[0], "page").regions.at(-1).box,
    [155.8, 142.8, 428.4, 428.4],
  );
  // in a pattern's region: the left half of the page
  const framed = make(fill({ pattern: "outer" }), {
    ...patterns,
    outer: layers(
      ground("base"),
      split("x", [
        [0.5, fill({ pattern: "p", grid })],
        ["*", solid("base")],
      ]),
    ),
  });
  const cuts = cutsOf(drawn(framed, items(framed, 1)[0]).svg);
  assert.ok(cuts.length);
  assert.deepEqual(offGrid(cuts, [0, 0, 370, 714], grid).beyond, []);
});

test("a box and an anchor placed by fractions of the region sit on the grid's lines", () => {
  const grid = [8, 4];
  const gen = make(
    split("y", [
      [0.2, anchor("title")],
      [
        "*",
        over(
          fill({ pattern: "p", grid }),
          box({ at: [1 / 8, 1 / 4], size: [6 / 8, 2 / 4] }, anchor("picture")),
        ),
      ],
    ]),
    { p: blocks(5, { ratio: range(0.2, 0.8) }) },
  );
  const [item] = items(gen, 1);
  for (const size of SIZES) {
    const { regions, anchors } = gen.geometry(item, "page", { size });
    const { box: b, grid: g } = regions.find((r) => r.type === "fill");
    const line = (i, n) => b[i] + (b[i + 2] * n) / g[i];
    const { x, y, w, h } = anchors.picture;
    for (const [got, want] of [
      [x, line(0, 1)],
      [x + w, line(0, 7)],
      [y, line(1, 1)],
      [y + h, line(1, 3)],
    ])
      assert.ok(Math.abs(got - want) < 0.05, `${size}: ${got}, ${want}`);
  }
});

test("the pair, or either number, can be a value, in draw and in geometry alike", () => {
  const patterns = { p: blocks(6) };
  const grids = {
    pair: [lookup("k", { wide: [8, 2] }, [3, 5]), { k: "wide" }, [8, 2]],
    otherwise: [lookup("k", { wide: [8, 2] }, [3, 5]), {}, [3, 5]],
    entry: [
      lookup("k", { wide: [param("n"), 2] }),
      { k: "wide", n: 7 },
      [7, 2],
    ],
    param: [param("g"), { g: [4, 9] }, [4, 9]],
    number: [[param("n", 5), 3], {}, [5, 3]],
  };
  for (const [name, [grid, params, want]] of Object.entries(grids)) {
    const gen = make(fill({ pattern: "p", grid }), patterns),
      as = make(fill({ pattern: "p", grid: want }), patterns);
    const [item] = items(gen, 1);
    const [region] = gen.geometry(item, "page", { params }).regions;
    assert.deepEqual(region.grid, want, name);
    assert.equal(drawn(gen, item, { params }).svg, drawn(as, item).svg, name);
  }
  // drawn at random: the drawing keeps to the grid geometry gives
  const gen = make(
    fill({
      pattern: "p",
      grid: [once(pick(3, 5, 7), "n"), pick(2, 6)],
    }),
    patterns,
  );
  const seen = new Set();
  for (const item of items(gen, 12)) {
    const [{ grid }] = gen.geometry(item, "page").regions;
    seen.add(String(grid));
    const cuts = cutsOf(drawn(gen, item).svg);
    assert.deepEqual(offGrid(cuts, [0, 0, 740, 714], grid).beyond, []);
  }
  assert.ok(seen.size > 1);
});

test("a wrong constant is refused when the generator is made, with its path", () => {
  const refused = (grid, message) =>
    assert.throws(
      () => make(fill({ pattern: "p", grid }), { p: blocks(3) }),
      message,
    );
  const pair =
    /^Error: layouts\.page\.grid: fill's grid must be \[columns, rows\]/;
  for (const grid of [8, "8x4", null, true, [8], [8, 4, 2], { columns: 8 }])
    refused(grid, pair);
  refused(range(1, 4), pair);
  refused(lookup("k", { a: [8, 4], b: 8 }), pair);
  for (const n of [0, -1, 2.5, 65, "8", null, true])
    refused(
      [8, n],
      /^Error: layouts\.page\.grid\[1\]: the rows of a fill's grid must be a whole number from 1 to 64/,
    );
  refused([0, 4], /grid\[0\]: the columns of a fill's grid/);
  refused([pick(4, 65), 4], /grid\[0\]: .*not 65/);
  refused([chance(0.5), 4], /grid\[0\]: .*not true/);
  refused(once(pick([8, 4], [8, 0])), /grid\[1\]: .*not 0/);
  assert.doesNotThrow(() =>
    make(fill({ pattern: "p", grid: [64, 1] }), { p: blocks(3) }),
  );
  for (const n of [range(1, 4), once(range(2, 8), "n"), pick(4, range(1, 2))])
    refused(
      [n, 2],
      /^Error: layouts\.page\.grid\[0\]: a range gives fractions/,
    );
  // counted by a counter a layout doesn't have
  refused(
    [cycle(2, 4), 4],
    /layouts\.page\.grid\[0\]\.by: cycle counts by "column"/,
  );
});

test("a value that gives a wrong grid is refused by draw and geometry", () => {
  const gen = make(fill({ pattern: "p", grid: param("g") }), { p: blocks(3) });
  const [item] = items(gen, 1);
  for (const [g, message] of [
    [
      8,
      /layout "page": layouts\.page\.grid: fill's grid must be \[columns, rows\], not 8/,
    ],
    [[8, 0], /layout "page": layouts\.page\.grid\[1\]: the rows .* not 0/],
    [
      ["8", 4],
      /layout "page": layouts\.page\.grid\[0\]: the columns .* not "8"/,
    ],
  ]) {
    assert.throws(() => drawn(gen, item, { params: { g } }), message);
    assert.throws(() => gen.geometry(item, "page", { params: { g } }), message);
  }
});

test("a grid no pattern of the fill can cut along is refused, except without a palette", () => {
  const patterns = {
    p: blocks(3),
    spots,
    framed: repeat({ across: 1 }, ruled(3)),
    viaRef: ref("p", { depth: 1 }),
  };
  const grid = [8, 4];
  const refused = (layout, message, extra) =>
    assert.throws(() => make(layout, patterns, extra), message);
  refused(
    fill({ pattern: "spots", grid }),
    /^Error: layouts\.page\.grid: no pattern it places \(spots\) divides the region with subdivide/,
  );
  refused(fill({ pattern: "framed", grid }), /\(framed\)/);
  refused(
    fill("d", { grid }),
    /^Error: layouts\.page\.grid: no pattern the slot "d" can choose divides/,
    { slots: { d: ["spots", "framed"] } },
  );
  // in a pattern's region
  assert.throws(
    () =>
      make(fill({ pattern: "outer" }), {
        ...patterns,
        outer: layers(ground("base"), fill({ pattern: "spots", grid })),
      }),
    /^Error: patterns\.outer\.children\[1\]\.grid: /,
  );
  // one that can is enough
  for (const layout of [
    fill("d", { grid }),
    fill({ pattern: lookup("k", { a: "spots" }, "viaRef"), grid }),
  ])
    assert.doesNotThrow(() => make(layout, patterns));
  assert.doesNotThrow(() =>
    createGenerator({
      layouts: { page: fill({ pattern: "spots", grid }) },
      sizes: { page: [100, 100] },
    }),
  );
});

test("panels, border and other nodes take no grid", () => {
  const p = { p: blocks(3) },
    grid = [8, 4];
  for (const node of [
    panels({ slots: ["d"], grid }),
    border({ slot: "d", thickness: 9, grid }),
    { ...solid("a"), grid },
  ])
    assert.throws(() => make(node, p), /has no option "grid"/);
  assert.throws(
    () => make(panels({ slots: [{ pattern: "p", grid }] }), p),
    /has no option "grid"/,
  );
});

test("geometry gives the grid with and without a palette, and only a constant one where nothing is drawn", () => {
  const layout = over(
    fill("d", { grid: [8, 4] }),
    fill("d", { grid: [8, 4], when: false }),
    fill("d", { grid: [param("n", 8), 4], when: false }),
    fill("d"),
    cutout(
      { shape: "square", content: "photo" },
      fill("d", { grid: [param("n"), 4] }),
    ),
  );
  const gen = make(layout, { p: blocks(5) }),
    plain = createGenerator({
      layouts: { page: layout },
      sizes: { page: [740, 714] },
    });
  const [item] = items(gen, 1);
  const grids = (g, opts) =>
    g
      .geometry(item, "page", opts)
      .regions.filter((r) => r.type === "fill")
      .map((r) => r.grid);
  for (const g of [gen, plain]) {
    assert.deepEqual(grids(g, { params: { n: 6 } }), [
      [8, 4],
      [8, 4],
      undefined,
      undefined,
      [6, 4],
    ]);
    // behind an image the fill isn't drawn, so its param isn't needed, nor refused
    const content = { photo: "a.png" };
    assert.equal(grids(g, { content })[4], undefined);
    assert.equal(grids(g, { content, params: { n: 0 } })[4], undefined);
    assert.deepEqual(grids(g, { content, params: { n: 6 } })[4], [6, 4]);
  }
  // a region's grid is its own copy
  const [region] = gen
    .geometry(item, "page", { params: { n: 6 } })
    .regions.slice(1);
  region.grid[0] = 99;
  assert.deepEqual(grids(gen, { params: { n: 6 } })[0], [8, 4]);
});

test("behind a contained image a fill keeps its grid, drawn and in geometry as without the image", () => {
  const gen = make(
    cutout(
      { shape: "square", size: 0.5, content: "photo", fit: "contain" },
      fill("d", { grid: [param("n"), 4] }),
    ),
    { p: blocks(5, { ratio: 0.3 }) },
  );
  const [item] = items(gen, 1);
  const content = { photo: "a.png" },
    images = () => ({ href: "a.png", size: [300, 200] });
  const params = { n: 6 };
  const { regions } = gen.geometry(item, "page", { params, content });
  assert.deepEqual(regions, gen.geometry(item, "page", { params }).regions);
  const { type, box: region, grid } = regions.at(-1);
  assert.equal(type, "fill");
  assert.deepEqual(grid, [6, 4]);
  // the child's box: 1.2 × the cutout's size about its centre
  const side = 714 * 0.5 * 1.2;
  [370 - side / 2, 357 - side / 2, side, side].forEach((want, i) => {
    assert.ok(Math.abs(region[i] - want) < 0.02, `${region}`);
  });
  const { svg } = drawn(gen, item, { params, content, images });
  assert.match(svg, /<image /);
  const cuts = cutsOf(svg);
  assert.ok(cuts.length > offGrid(cuts, region, grid).off.length);
  assert.deepEqual(offGrid(cuts, region, grid).beyond, []);
  assert.deepEqual(cuts, cutsOf(drawn(gen, item, { params }).svg));
  // the fill is drawn, so its param is needed, and a wrong one refused
  const wrong = /child\.grid\[0\]: the columns of a fill's grid .* not 0/;
  for (const call of [
    (more) => drawn(gen, item, { content, images, ...more }),
    (more) => gen.geometry(item, "page", { content, ...more }),
  ]) {
    assert.throws(() => call({}), /needs params "n"/);
    assert.throws(() => call({ params: { n: 0 } }), wrong);
  }
});

test("reads counts a grid's params, and problems and draw ask for them", () => {
  const gen = make(
    fill("d", { grid: lookup("k", { wide: [param("n"), 2] }) }),
    { p: blocks(3) },
  );
  assert.deepEqual(gen.reads.page.params, {
    k: { required: true, values: ["wide"], closed: true },
    n: { required: true },
  });
  const [item] = items(gen, 1);
  assert.throws(() => drawn(gen, item), /needs params "k"/);
  assert.throws(
    () => gen.geometry({ ...item, params: { k: "wide" } }, "page"),
    /needs params "n"/,
  );
});

test("a layout with a fixed design takes a grid, but not one that reads a param", () => {
  const fixed = {
    page: {
      base: "sand",
      accents: ["red", "blue"],
      contrast: "teal",
      patterns: { d: "p" },
      seed: 1,
    },
  };
  const patterns = { p: blocks(5) };
  const gen = make(fill("d", { grid: [8, 4] }), patterns, { fixed });
  assert.deepEqual(gen.geometry({ id: "a" }, "page").regions[0].grid, [8, 4]);
  assert.throws(
    () => make(fill("d", { grid: [param("n", 8), 4] }), patterns, { fixed }),
    /^Error: layouts\.page\.grid\[0\]: a param reads the item's param "n"; layout "page" has a fixed design/,
  );
});

test("a design records nothing for a grid, and changes lists the items whose cuts move", () => {
  const patterns = { p: blocks(5, { min: 0, stop: chance(0.4) }) };
  const plain = make(fill("d"), patterns),
    moved = make(fill("d", { grid: [5, 3] }), patterns),
    same = make(fill("d", { grid: [8, 4] }), patterns);
  const all = items(plain, 12);
  assert.deepEqual(items(moved, 12), all);
  const listed = plain.changes(all, moved).items.map((c) => c.id);
  const differ = all
    .filter((i) => drawn(plain, i).svg !== drawn(moved, i).svg)
    .map((i) => i.id);
  assert.ok(differ.length && differ.length < all.length);
  assert.deepEqual(listed, differ);
  assert.deepEqual(plain.changes(all, same).items, []);
});
