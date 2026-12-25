// A wrap rolls a strip of pattern round a point: what goes round joins, nothing is mirrored, the rings stay as they are when the
// region grows, and equal cells and rings are written once. The drawings are pinned with those of the other perturbations, in
// test/perturb.snapshot.json, and their sizes in test/perturb.test.js.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as moquette from "../src/index.js";
import { ownPerturbations } from "../src/own-perturbations.js";
import { fit, paint, region } from "../src/patterns.js";
import { cellsRepeat, cutTo, rolling, stepOf, stripFor } from "../src/wrap.js";
import { pixelRows } from "./pixel.js";
import { drawn, NONE, SIZE, svgOf } from "./small-cases.js";

const {
  around,
  createGenerator,
  cutout,
  cycle,
  cycleBy,
  fill,
  ground,
  layers,
  line,
  lookup,
  over,
  param,
  PATTERNS,
  perturb,
  pick,
  range,
  ref,
  repeat,
  row,
  shape,
  skew,
  subdivide,
  turn,
} = moquette;
const wrap = (settings, child) => perturb("wrap", settings, child);
const MAGENTA = [255, 0, 255];
const colours = { a: [233, 162, 59], b: [243, 236, 220], c: [217, 69, 43] };
const checks = ground(cycleBy("checker", "a", "b"));
/** a drawing's pixels, and the colour at a place */
const seen = async (body, width = SIZE) => {
  const rows = pixelRows(await moquette.toPng(svgOf(body), { width }));
  return ([x, y]) => [
    ...rows[Math.floor(y)].slice(4 * Math.floor(x)).slice(0, 3),
  ];
};
/** the place at a turn, in degrees clockwise from the right, and a distance from the middle */
const at = (degrees, r) => [
  SIZE / 2 + r * Math.cos((degrees * Math.PI) / 180),
  SIZE / 2 + r * Math.sin((degrees * Math.PI) / 180),
];
const isNear = (p, q) => p.every((n, i) => Math.abs(n - q[i]) <= 12);
const nameOf = (rgb) =>
  Object.keys(colours).find((k) => isNear(rgb, colours[k])) ?? "none";
/** the colours met going once round at a distance, each once */
const round = (colourAt, r) => {
  const met = [];
  for (let k = 0; k < 720; k++) {
    const name = nameOf(colourAt(at(k / 2 + 0.25, r)));
    if (name !== "none" && name !== met.at(-1)) met.push(name);
  }
  return met.length > 1 && met[0] === met.at(-1) ? met.slice(1) : met;
};

test("cells go round a whole number of times, a multiple of the cycles in them", async () => {
  const cells = (options, colour) => repeat(options, ground(colour));
  for (const [settings, child, count] of [
    [{ round: 1 }, cells({ across: 3 }, cycleBy("checker", "a", "b")), 4],
    [{ round: 1 }, cells({ across: 4 }, cycle("a", "b", "c")), 3],
    [{ round: 1.3 }, cells({ across: 4 }, cycle("a", "b", "c")), 6],
    [{ round: 1 }, cells({ lattice: "brick", across: 3 }, cycle("a", "b")), 4],
    [{ round: 2 }, row({ size: 0.3 }, ground(cycle("a", "b", "c"))), 6],
    [{ round: 2 }, skew(20, cells({ across: 3 }, cycle("a", "b"))), 6],
  ]) {
    const met = round(await seen(drawn(wrap(settings, child))), 60);
    assert.equal(met.length, count);
    const cycled = met.length % 3 === 0 && met.includes("c") ? 3 : 2;
    met.forEach((name, i) => {
      assert.equal(name, met[(i + cycled) % met.length]);
    });
  }
});

test("what lies across the strip's ends is drawn whole", async () => {
  // every other row of these lattices has a disc there
  for (const lattice of ["brick", "hex"]) {
    const spots = repeat(
      { lattice, across: 2 },
      shape("circle", { size: 0.6, colour: pick("a", "b") }),
    );
    const colourAt = await seen(drawn(wrap({ from: 30 }, spots)));
    let discs = 0;
    for (let r = 16; r < 118; r++) {
      const [before, after] = [28, 32].map((n) => nameOf(colourAt(at(n, r))));
      if (before === after && after !== "none") discs++;
    }
    assert.ok(discs > 10, `${discs} of ${lattice}`);
  }
});

test("nothing is mirrored, and the strip's top lies outward", async () => {
  // an L: its upright to the left, its foot to the right
  const letter = layers(
    line(
      [
        [-0.25, -0.35],
        [-0.25, 0.35],
      ],
      { width: 0.12, colour: "a" },
    ),
    line(
      [
        [-0.25, 0.35],
        [0.25, 0.35],
      ],
      { width: 0.12, colour: "c" },
    ),
  );
  const colourAt = await seen(
    drawn(wrap({ round: 4, from: -90 - 45 }, repeat({ across: 1 }, letter))),
  );
  // the cell at the top runs from -135 to -45 degrees, and from radius 12 or so outward, by e^(2π/4) a row
  const inner = 0.05 * SIZE * Math.exp((2 * Math.PI) / 4),
    r = (up) => inner * Math.exp((2 * Math.PI * up) / 4);
  assert.equal(nameOf(colourAt(at(-90 - 22.5, r(0.5)))), "a");
  assert.equal(nameOf(colourAt(at(-90 + 15, r(0.15)))), "c");
  assert.deepEqual(colourAt(at(-90 + 22.5, r(0.5))), MAGENTA);
});

test("a flat ground in a wrap has no joins, and is written once", async () => {
  const flat = ground("a"),
    dots = shape("circle", { size: 0.4, colour: "b" });
  for (const [name, pattern] of Object.entries({
    upright: wrap({}, flat),
    turned: turn(15, wrap({}, flat)),
    layers: turn(15, wrap({}, layers(ground("b"), flat))),
    bent: turn(15, wrap({}, perturb("stir", {}, flat))),
    "bent after": perturb("stir", {}, wrap({}, flat)),
    "cut after": turn(15, perturb("rings", {}, wrap({}, flat))),
    "cut before": turn(15, wrap({}, perturb("rings", {}, flat))),
    "by its name": turn(15, wrap({}, ref("flat", { depth: 1 }))),
  })) {
    const svg = drawn(pattern, { patterns: { ...PATTERNS, flat } }),
      rows = pixelRows(await moquette.toPng(svgOf(svg), { width: SIZE }));
    for (const line of rows)
      for (let x = 0; x < SIZE; x++)
        assert.ok(isNear([...line.slice(4 * x, 4 * x + 3)], colours.a), name);
    if (!name.startsWith("cut")) assert.ok(!svg.includes("<use"), name);
  }
  // under what doesn't repeat, which is still drawn once to a square
  const under = drawn(wrap({}, layers(flat, dots)));
  assert.equal(under.split('fill="#e9a23b"').length, 2);
  assert.ok(under.includes("<use"));
  // a ground whose colour goes by its square is still in squares
  const colourAt = await seen(drawn(wrap({}, ground(cycle("a", "b")))));
  assert.deepEqual(round(colourAt, 60).length, 4);
});

test("a larger region has the same rings, and more outside them", async () => {
  const wide = (pattern) =>
    paint(fit(pattern, 2 * SIZE, SIZE), region(0, 0, 2 * SIZE, SIZE), {
      ...options,
      id: "r",
    });
  const options = {
    seed: "s",
    patterns: PATTERNS,
    budget: { n: 0 },
    colours: { base: "#22356b", a: "#e9a23b", b: "#f3ecdc", c: "#d9452b" },
  };
  const middle = async (body, left) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${left} 0 ${SIZE} ${SIZE}" width="${SIZE}" height="${SIZE}">${body}</svg>`;
    return pixelRows(await moquette.toPng(svg, { width: SIZE }));
  };
  const spots = layers(
    ground("base"),
    repeat(
      { across: 3 },
      shape("circle", { size: range(0.4, 0.9), colour: pick("a", "b", "c") }),
    ),
  );
  for (const child of [
    spots,
    perturb("comb", { along: 90, spacing: 0.5, at: [0.1, 0.4] }, spots),
    perturb("curls", { across: 2 }, spots),
  ]) {
    const [p, q] = await Promise.all([
      middle(drawn(wrap({}, child)), 0),
      middle(wide(wrap({}, child)), SIZE / 2),
    ]);
    let differ = 0;
    p.forEach((line, y) => {
      line.forEach((n, i) => {
        if (Math.abs(n - q[y][i]) > 40) differ++;
      });
    });
    assert.ok(differ < 40, `${differ} differ`);
  }
});

test("equal cells and rings are written once, and cells that differ in place", () => {
  const body = drawn(wrap({}, PATTERNS.checker));
  assert.match(
    body,
    /<use href="#[^"]+" transform="rotate\([^)]+\)scale\([^)]+\)"[^>]*\/>/,
  );
  // each cell's size is its own
  const unlike = drawn(
    wrap({}, repeat({ across: 3 }, shape("circle", { size: range(0.4, 0.9) }))),
  );
  assert.doesNotMatch(unlike, /<use/);
  // a shape's child is clipped to it, by a clip of each cell's own
  const clipped = drawn(
    wrap({}, repeat({ across: 3 }, shape("circle", {}, PATTERNS.stripes))),
  );
  assert.match(clipped, /<use/);
  // another perturbation leaves no two alike
  for (const bent of [
    perturb("stir", {}, wrap({}, PATTERNS.checker)),
    wrap({}, perturb("stir", {}, PATTERNS.checker)),
  ])
    assert.doesNotMatch(drawn(bent), /<use/);
});

test("lines are finer towards the centre", async () => {
  const widths = drawn(
    wrap(
      {},
      repeat(
        { across: 3 },
        line(
          [
            [0, -0.5],
            [0, 0.5],
          ],
          { width: 0.1, colour: "a" },
        ),
      ),
    ),
    { leftOut: NONE },
  )
    .match(/stroke-width="[^"]+"/g)
    .map((w) => Number(w.slice(14, -1)));
  assert.ok(Math.max(...widths) > 8 * Math.min(...widths));
});

test("squares of one colour meet with no line between them", async () => {
  const colourAt = await seen(
    drawn(wrap({}, subdivide({ depth: 1 }, ground("a")))),
    SIZE * 2,
  );
  for (let y = 1; y < 2 * SIZE; y += 3)
    for (let x = 1; x < 2 * SIZE; x += 1)
      assert.ok(isNear(colourAt([x, y]), colours.a), `${x}, ${y}`);
});

test("a seam is half a unit on the page at every size, and says so on each copy; a line's is scaled", async () => {
  const cells = repeat({ across: 3 }, ground("a")),
    body = drawn(wrap({ round: 8 }, cells)),
    copies = [
      ...body.matchAll(
        /<use [^>]*scale\(([^)]+)\)"(?: stroke-width="([^"]+)")?/g,
      ),
    ];
  assert.ok(copies.length > 4);
  // what is written once and drawn at several sizes says no width of its own
  assert.doesNotMatch(body, /<path [^>]*stroke-width="\d/);
  // the smallest, near the centre, have less
  for (const [, size, width] of copies)
    assert.ok(
      size > 0.2
        ? Math.abs(size * width - 0.5) < 0.01
        : size * width > 0.2 && size * width < 0.51,
      `${size} × ${width}`,
    );
  // with few cells round, the outer ring's stands no farther over what it meets
  const widths = [
    ...drawn(wrap({ round: 2 }, cells), { leftOut: NONE }).matchAll(
      /stroke-width="([^"]+)"/g,
    ),
  ].map(([, w]) => Number(w));
  assert.equal(Math.max(...widths), 0.5);
  // a shape too small for that has a twelfth of its shorter side at most
  const small = drawn(wrap({}, repeat({ across: 20 }, ground("a"))), {
    leftOut: NONE,
  });
  assert.match(small, /stroke-width="\.1"/);
  // what lies beneath hardly shows between cells of one colour, away from the centre
  const colourAt = await seen(drawn(wrap({}, cells)), SIZE);
  for (let y = 1; y < SIZE; y += 2)
    for (let x = 0; x < SIZE; x++) {
      const colour = colourAt([x, y]);
      assert.ok(
        colour.every((n, i) => Math.abs(n - colours.a[i]) < 40),
        `${x}, ${y}: ${colour}`,
      );
    }
});

test("an inner circle that holds the whole region shows the innermost ring's wedges", async () => {
  for (const inner of [0.9, 1.2, 5]) {
    const colourAt = await seen(
      drawn(wrap({ inner }, repeat({ across: 3 }, checks))),
    );
    for (let k = 0; k < 12; k++)
      assert.ok(
        isNear(colourAt(at(30 * k + 15, 90)), k % 2 ? colours.b : colours.a),
        `${inner}: ${k}`,
      );
  }
});

test("a move before a wrap leaves nothing bare where the strip's ends meet", async () => {
  const cells = repeat({ across: 3 }, checks);
  for (const child of [
    perturb("drift", {}, cells),
    perturb("stir", { at: [0.02, 0.3] }, cells),
    perturb("tilt", {}, cells),
    perturb("drift", {}, row({ size: 0.2 }, checks)),
    perturb("drift", {}, layers(ground("a"))),
  ]) {
    const colourAt = await seen(drawn(wrap({}, child)), SIZE);
    // the ends meet along the line to the right of the middle
    for (let y = SIZE / 2 - 25; y < SIZE / 2 + 25; y++)
      for (let x = SIZE / 2; x < SIZE; x++)
        assert.ok(!isNear(colourAt([x, y]), MAGENTA), `${x}, ${y}`);
  }
});

test("a hole before a wrap goes round with the strip, and one after it is cut in the region", async () => {
  const drop = (settings, child) =>
      perturb("drop", { size: 0.4, holds: ground("c"), ...settings }, child),
    stripes = repeat({ across: 3 }, checks);
  // a third of the way round, and as far out as the scale there says
  const inStrip = await seen(
    drawn(wrap({}, drop({ at: [1 / 3, 0.9] }, stripes))),
  );
  const out = SIZE * 0.05 * Math.exp((2 * Math.PI * 0.9) / 4);
  assert.equal(nameOf(inStrip(at(120, out))), "c");
  for (const degrees of [0, 60, 180, 240, 300])
    assert.notEqual(nameOf(inStrip(at(degrees, out))), "c", `${degrees}`);
  // larger where it lies farther out
  const wide = async (y) => {
    const colourAt = await seen(
      drawn(wrap({}, drop({ at: [0.5, y] }, stripes))),
    );
    let n = 0;
    for (let x = 0; x < SIZE; x++)
      if (nameOf(colourAt([x, SIZE / 2])) === "c") n++;
    return n;
  };
  assert.ok((await wide(1)) > 1.5 * (await wide(0.6)));
  const after = await seen(drawn(drop({ at: [0.75, 0.5] }, wrap({}, stripes))));
  assert.equal(nameOf(after([SIZE * 0.75, SIZE / 2])), "c");
  assert.equal(nameOf(after([SIZE * 0.58, SIZE / 2 + 1])), "c");
  assert.notEqual(nameOf(after([SIZE * 0.25, SIZE / 2 + 2])), "c");
});

test("a hole with no strength, in a wrap or round it, changes nothing", () => {
  const closed = (child) =>
    perturb("drop", { strength: 0, holds: ground("c") }, child);
  const plain = drawn(wrap({}, PATTERNS.checker));
  assert.equal(drawn(wrap({}, closed(PATTERNS.checker))), plain);
  assert.equal(drawn(closed(wrap({}, PATTERNS.checker))), plain);
});

{
  const cells = repeat({ across: 3 }, checks),
    slanted = skew(20, repeat({ across: 3, clip: true }, checks)),
    columns = row({ size: 0.2 }, ground(cycle("a", "b"))),
    drop = (child) => perturb("drop", { holds: ground("a") }, child);
  for (const [name, settings, child] of [
    ["stir", {}, perturb("stir", {}, slanted)],
    ["comb", { round: 2, from: -90 }, perturb("comb", {}, cells)],
    ["drift", {}, perturb("drift", {}, cells)],
    ["wave", { round: 6, from: 40 }, perturb("wave", {}, columns)],
    ["curls", {}, perturb("curls", {}, cells)],
    ["drop", {}, drop(cells)],
    ["drop, skewed", {}, skew(15, drop(slanted))],
    // with no ground of their own, so that a stripe that is missing shows
    ["comb of diagonals", {}, perturb("comb", {}, skew(-45, columns))],
    ["two bends", {}, perturb("comb", {}, perturb("stir", {}, cells))],
    // cells that don't go round are cut at the strip's ends with no bend at all
    [
      "cells turned",
      {},
      turn(90, repeat({ lattice: "hex", across: 3 }, checks)),
    ],
    ["comb, turned", { round: 2 }, turn(90, perturb("comb", {}, cells))],
  ])
    test(`none of the ground under it is bare in a wrap: ${name}`, async () => {
      const svg = drawn(wrap(settings, layers(ground("c"), child))),
        ids = new Set([...svg.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id));
      for (const [, id] of svg.matchAll(/<use href="#([^"]+)"/g))
        assert.ok(ids.has(id), `nothing is ${id}`);
      const rows = pixelRows(await moquette.toPng(svgOf(svg), { width: SIZE }));
      let bare = 0;
      for (const line of rows)
        for (let x = 0; x < SIZE; x++)
          if (isNear([...line.slice(4 * x, 4 * x + 3)], colours.c)) bare++;
      assert.ok(bare <= 10, `${bare} pixels of the ground show`);
    });
}

test("a bend before a wrap brings in what lies past where the strip goes out of sight", async () => {
  const cells = repeat({ across: 3 }, checks);
  for (const [name, settings] of [
    ["comb", { strength: 1 }],
    ["tine", { strength: 1 }],
  ]) {
    const colourAt = await seen(
      drawn(wrap({}, perturb(name, settings, cells))),
    );
    for (let y = 0; y < SIZE; y += 2)
      for (let x = 0; x < SIZE; x += 2)
        assert.ok(!isNear(colourAt([x, y]), MAGENTA), `${name}: ${x}, ${y}`);
  }
});

test("what a bend before a wrap leaves far out of sight takes little work", () => {
  const cells = repeat({ across: 3 }, checks),
    workOf = (strength) => {
      const budget = { n: 0 };
      drawn(wrap({}, perturb("tilt", { strength }, cells)), { budget });
      return budget.work;
    };
  // of the limit of 40,000,000, which one cell moved far out passed by itself
  for (const strength of [1.2, 2.4]) {
    const work = workOf(strength);
    assert.ok(work < 5_000_000, `${strength}: ${work}`);
  }
});

test("nothing reaches far outside the picture, so toPng can draw it", async () => {
  for (const [settings, child] of [
    [{ round: 1 }, PATTERNS.carpet],
    [{ round: 0.7 }, PATTERNS["hankin-8"]],
    [{ round: 1 }, turn(30, PATTERNS.stripes)],
    [{}, PATTERNS.target],
    [{ at: [0, 0], round: 3 }, PATTERNS.mondrian],
  ])
    for (const pattern of [
      wrap(settings, child),
      turn(30, wrap(settings, child)),
    ])
      for (const [, x, y] of drawn(pattern).matchAll(
        /M(-?\d*\.?\d+)[ ,]?(-?\d*\.?\d+)/g,
      ))
        assert.ok(Math.max(Math.abs(x), Math.abs(y)) < 4 * SIZE, `${x}, ${y}`);
  await moquette.toPng(
    svgOf(drawn(turn(30, wrap({}, PATTERNS["rosette-12"])))),
    { width: 960 },
  );
});

const look = (layout, patterns = {}, extra = {}) =>
  createGenerator({
    palette: {
      colours: { cream: "#f3ecdc", navy: "#22356b", red: "#d9452b" },
    },
    roles: Object.fromEntries(
      [
        ["base", "cream"],
        ["a", "navy"],
        ["b", "red"],
      ].map(([k, n]) => [k, { from: [n] }]),
    ),
    patterns: {
      checks: repeat({ across: 3 }, ground(cycle("a", "b"))),
      ...patterns,
    },
    layouts: { one: layout },
    sizes: { one: [160, 160] },
    ...extra,
  });
const drawing = (gen, item = { id: "x" }) =>
  gen.draw(gen.compose([item]).collection[0], "one", { id: "x" }).svg;

test("a wrap in a wrap's strip is refused, however it is reached, but not in a lattice's cells", () => {
  const f = fill({ pattern: "checks" });
  const refused = (layout, patterns, where) =>
    assert.throws(
      () => look(layout, patterns),
      new RegExp(
        `^Error: ${where}: a wrap can't be drawn in the strip of another`,
      ),
    );
  refused(wrap({}, wrap({}, f)), {}, "layouts\\.one\\.child");
  refused(
    wrap({}, perturb("comb", {}, lookup("n", { 1: wrap({}, f) }, f))),
    {},
    'layouts\\.one\\.child\\.child\\.values\\["1"\\]',
  );
  const rolled = wrap({}, PATTERNS.stripes);
  refused(wrap({}, fill("cover")), { rolled }, "patterns\\.rolled");
  refused(
    f,
    { rolled, outer: wrap({}, layers(ref("rolled", { depth: 1 }))) },
    "patterns\\.rolled",
  );
  refused(
    f,
    {
      outer: wrap({}, cutout({ shape: "circle" }, fill({ pattern: "rolled" }))),
      rolled,
    },
    "patterns\\.rolled",
  );
  drawing(
    look(fill({ pattern: "outer" }), {
      rolled,
      outer: wrap({}, repeat({ across: 2 }, ref("rolled", { depth: 1 }))),
    }),
  );
});

test("in an around, a wrapped pattern is rolled and then parted, so none of it is under the sheet", async () => {
  // the sheet is off the centre, and faded away: what is drawn under it shows
  const sheet = cutout({
      shape: "square",
      size: [0.3, 0.2],
      at: [0.75, 0.5],
      opacity: 0,
    }),
    laid = async (node) =>
      seen(
        drawing(
          look(
            node,
            { drawn: wrap({}, PATTERNS.checker) },
            { sizes: { one: [SIZE, SIZE] } },
          ),
        ),
      ),
    pattern = fill({ pattern: "drawn" }),
    [covered, parted] = [
      await laid(over(pattern, sheet)),
      await laid(around({ strength: 1, reach: 0.2 }, pattern, sheet)),
    ];
  const inside = [0.62, 0.7, 0.75, 0.8, 0.88].flatMap((x) =>
    [0.42, 0.5, 0.58].map((y) => [x * SIZE, y * SIZE]),
  );
  for (const p of inside) {
    assert.ok(!isNear(covered(p), MAGENTA), `${p}`);
    assert.ok(isNear(parted(p), MAGENTA), `${p}`);
  }
  // beyond its reach, on the other side of the centre, the rings are as they were
  for (const degrees of [155, 170, 190, 205])
    for (const r of [60, 80, 100])
      assert.deepEqual(
        parted(at(degrees, r)),
        covered(at(degrees, r)),
        `${degrees}, ${r}`,
      );
});

test("a wrap round a fill with a grid is refused", () => {
  const blocks = subdivide({ depth: 2 }, ground(pick("a", "b")));
  const gridded = fill({ pattern: "blocks", grid: [2, 2] });
  for (const [layout, where] of [
    [wrap({}, gridded), "layouts\\.one\\.child\\.grid"],
    [
      wrap({}, perturb("wave", {}, gridded)),
      "layouts\\.one\\.child\\.child\\.grid",
    ],
  ])
    assert.throws(
      () => look(layout, { blocks }),
      new RegExp(
        `^Error: ${where}: a wrap \\(layouts\\.one\\) can't roll a fill with a grid`,
      ),
    );
  look(gridded, { blocks });
});

const own = (moves, settings = {}) => ({ settings, moves });

test("in a definition, a wrap is the library's, and the moves before it work in the strip", () => {
  const { use } = moquette;
  const mine = {
    // an option left out is as the library's
    plain: own([moquette.wrap()]),
    vortex: own(
      [
        use("comb", { along: 90, spacing: 0.5, strength: "strength" }),
        moquette.wrap({ round: "turns", from: -90 }),
        use("stir", { strength: 40 }),
      ],
      { turns: 5, strength: 0.1 },
    ),
    through: own([use("vortex", { turns: 3 })]),
  };
  const nested = (round) => (x) =>
    perturb(
      "stir",
      { strength: 40 },
      wrap(
        { round, from: -90 },
        perturb("comb", { along: 90, spacing: 0.5, strength: 0.1 }, x),
      ),
    );
  const child = PATTERNS.checker,
    perturbations = ownPerturbations(
      mine,
      () => {},
      () => {},
    );
  for (const [name, same] of [
    ["plain", (x) => wrap({}, x)],
    ["vortex", nested(5)],
    ["through", nested(3)],
  ])
    assert.equal(
      drawn(perturb(name, {}, child), { perturbations }),
      drawn(same(child)),
      name,
    );
  assert.deepEqual(moquette.wrap(), { move: "wrap" });
  assert.deepEqual(moquette.wrap({ round: "turns" }), {
    move: "wrap",
    round: "turns",
  });
});

test("curls inside a wrap join where the strip's ends meet", async () => {
  const pattern = wrap({}, perturb("curls", { across: 2 }, PATTERNS.checker));
  // turned by one of its two-coloured halves, the picture is itself: eight cells go round, in pairs
  const colourAt = await seen(drawn(pattern));
  let differ = 0;
  for (let r = 20; r < 116; r += 4)
    for (let a = 0.5; a < 360; a += 3)
      if (!isNear(colourAt(at(a, r)), colourAt(at(a + 90, r)))) differ++;
  assert.ok(differ < 40, `${differ} differ`);
});

test("a definition with two wraps, or one at an each's cells, is refused, and so is a wrap it is used in or round a grid", () => {
  const { each, use } = moquette;
  const blocks = subdivide({ depth: 2 }, ground(pick("a", "b")));
  const refused = (perturbations, layout, message) =>
    assert.throws(() => look(layout, { blocks }, { perturbations }), message);
  const f = fill({ pattern: "checks" });
  const w = moquette.wrap();
  refused(
    { mine: own([w, use("wrap")]) },
    f,
    /^Error: perturbations\.mine\.moves\[1\]: a wrap can't be drawn in the strip of another \(perturbations\.mine\.moves\[0\]\)/,
  );
  for (const move of [w, use("wrap"), use("other")])
    refused(
      { mine: own([each({}, move)]), other: own([w]) },
      f,
      /^Error: perturbations\.mine\.moves\[0\]\.moves\[0\]: a wrap can't be made at the cells of an each/,
    );
  const mine = { mine: own([use("other")]), other: own([w]) };
  refused(
    mine,
    wrap({}, perturb("mine", {}, f)),
    /^Error: layouts\.one\.child: a wrap can't be drawn in the strip of another/,
  );
  refused(
    mine,
    perturb("mine", {}, fill({ pattern: "blocks", grid: [2, 2] })),
    /^Error: layouts\.one\.child\.grid: a wrap/,
  );
  refused(
    { mine: own([moquette.wrap({ round: 65 })]) },
    f,
    /^Error: perturbations\.mine\.moves\[0\]\.round: must be 64 or less, not 65/,
  );
  refused(
    {
      mine: own([moquette.wrap({ round: moquette.beside(0, [0, 0]) })]),
    },
    f,
    /round: must be one number for the whole region, not a relief/,
  );
  // the pattern its layout draws is rolled
  assert.equal(
    drawing(look(perturb("mine", {}, f), {}, { perturbations: mine })),
    drawing(look(wrap({}, f))),
  );
});

test("settings out of range are refused, those of a param when it is drawn", () => {
  const refused = (settings, message) =>
    assert.throws(() => look(wrap(settings, fill("cover"))), message);
  refused(
    { round: 0 },
    /layouts\.one\.settings\.round: wrap's round must be above 0, not 0/,
  );
  refused({ round: 65 }, /round must be 64 or less, not 65/);
  refused({ round: pick(4, 65) }, /round must be 64 or less, not 65/);
  refused({ inner: 0 }, /inner must be 0\.001 or more, not 0/);
  refused({ strength: 1 }, /"wrap" has no setting "strength"/);
  const gen = look(wrap({ round: param("n", 4) }, fill("cover")));
  drawing(gen);
  assert.throws(
    () => drawing(gen, { id: "x", params: { n: 80 } }),
    /round must be 64 or less, not 80/,
  );
  assert.throws(
    () =>
      drawing(
        look(wrap({ round: 64 }, fill({ pattern: "checks" })), {
          checks: repeat({ across: 12 }, ground("a")),
        }),
      ),
    /a lattice in a wrap would draw more than 20000 cells; lower round or across, or raise inner/,
  );
});

test("round a fill, a wrap rolls the pattern the design chose, one to each square of a long region that doesn't repeat", () => {
  // a wrap in a square is the same as in the next, and is drawn there again
  const again = (spot) =>
    drawing(
      look(
        wrap({}, fill({ pattern: "spot" })),
        { spot },
        { sizes: { one: [480, 80] } },
      ),
    ).match(/<use [^>]*x="/g)?.length ?? 0;
  const disc = shape("circle", { colour: "a" });
  assert.equal(again(disc), 5);
  assert.equal(again(repeat({ across: 2 }, disc)), 0);
});

test("the strip: its map, its height and its turns", () => {
  const w = { at: [0.5, 0.5], round: 4, inner: 0.05, from: 0 },
    move = rolling(w, 0);
  // the bottom edge goes to the centre; a quarter of the way round is a quarter turn, clockwise
  assert.deepEqual(move([1, 0]), [0.5, 0.5]);
  const [x, y] = move([1, -1]);
  assert.ok(Math.abs(x - 0.5) < 1e-9);
  assert.ok(Math.abs(y - 0.5 - 0.05 * Math.exp(Math.PI / 2)) < 1e-9);
  // a step in the strip is a turn and a scaling, wherever it begins
  const [a, b, c, d, e, f] = stepOf(w, [0.7, -0.4]);
  for (const p of [
    [0.2, -0.3],
    [3, -1.5],
  ]) {
    const [px, py] = move(p),
      to = move([p[0] + 0.7, p[1] - 0.4]);
    assert.ok(Math.abs(a * px + c * py + e - to[0]) < 1e-9);
    assert.ok(Math.abs(b * px + d * py + f - to[1]) < 1e-9);
  }
  // rings enough to pass the farthest corner, and no more
  const { tall } = stripFor(w, [0, 0, 1, 1], []);
  const far = Math.SQRT1_2,
    reach = (n) => 0.05 * Math.exp((Math.PI / 2) * n);
  assert.ok(reach(tall) >= far && reach(tall - 1) < far);
});

test("how many cells come round again: cycles by column and by checker, not those of what numbers its own", () => {
  const of = (cell) => cellsRepeat(cell, () => []);
  assert.equal(of(ground("a")), 1);
  assert.equal(of(ground(cycle("a", "b", "c"))), 3);
  assert.equal(
    of(
      layers(
        ground(cycle("a", "b", "c")),
        ground(cycleBy("checker", "a", "b")),
      ),
    ),
    6,
  );
  assert.equal(of(ground(cycleBy("row", "a", "b"))), 1);
  assert.equal(of(repeat({}, ground(cycle("a", "b", "c")))), 1);
});

test("an outline is cut to a box: a line loses what lies outside, a shape keeps what it fills", () => {
  const box = [0, 0, 10, 10];
  assert.deepEqual(
    cutTo(
      [
        ["M", -5, 5],
        ["L", 15, 5],
      ],
      box,
      false,
    ).map((c) =>
      c.map((n) => (n.toFixed ? Math.abs(Number(n.toFixed(6))) : n)),
    ),
    [
      ["M", 0, 5],
      ["L", 10, 5],
    ],
  );
  // a disc about the box's corner: a quarter of it is inside, bounded by the box
  const area = (commands) => {
    let sum = 0,
      here = [0, 0],
      start = here;
    for (const [letter, ...n] of commands) {
      const to = letter === "Z" ? start : n.slice(-2);
      if (letter === "M") start = to;
      else sum += here[0] * to[1] - to[0] * here[1];
      here = to;
    }
    return Math.abs(sum / 2);
  };
  const disc = [
    ["M", 6, 0],
    ["A", 6, 0, 1, 0, 6],
    ["A", 6, 0, 1, -6, 0],
    ["A", 6, 0, 1, 0, -6],
    ["A", 6, 0, 1, 6, 0],
    ["Z"],
  ];
  const cut = cutTo(disc, box, true);
  // the two parts of a curve that lie in the box begin and end at its side
  const parts = cutTo(
    [
      ["M", 2, 5],
      ["C", 2, 20, 8, 20, 8, 5],
    ],
    box,
    false,
  );
  assert.deepEqual(
    parts.map(([letter]) => letter),
    ["M", "C", "M", "C"],
  );
  const [, to, from, last] = parts.map((c) => c.slice(-2));
  assert.ok(Math.abs(to[1] - 10) < 1e-6 && Math.abs(from[1] - 10) < 1e-6);
  assert.ok(Math.abs(to[0] + from[0] - 10) < 1e-6);
  assert.deepEqual(last, [8, 5]);
  assert.ok(parts[3].slice(1).every((n) => n < 10 + 1e-6));
  // the triangle under the arc that is left, whose chord the area takes
  assert.ok(Math.abs(area(cut) - 18) < 1e-6);
  assert.ok(cut.some(([letter]) => letter === "A"));
  assert.ok(
    cut.every(([, ...n]) => n.slice(-2).every((v) => v > -1e-9 && v < 10)),
  );
});
