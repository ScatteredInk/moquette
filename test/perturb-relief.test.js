// A relief as a perturbation's setting: a strength that differs from point to point, so a bend fades across a region or
// gathers in one place. What it may hold, what it moves, and where it lays a drawing over itself.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as moquette from "../src/index.js";
import { foldedSquares } from "../src/folds.js";
import { frameOf, movePoint, movesOf } from "../src/moves.js";
import { PATTERN_SHAPES } from "../src/catalogue.js";
import { cellsIn, fit, paint, region } from "../src/patterns.js";
import { pixelRows } from "./pixel.js";
import { listed } from "./listed.js";
import { bend } from "./perturb-cases.js";

const {
  add,
  beside,
  bump,
  byVariant,
  createGenerator,
  cycleBy,
  distance,
  divide,
  dome,
  fill,
  ground,
  layers,
  lookup,
  multiply,
  param,
  PATTERNS,
  perturb,
  pick,
  ramp,
  range,
  repeat,
  shape,
  subtract,
  teeth,
  toPng,
  use,
} = moquette;

const dots = layers(
  ground("base"),
  repeat({ across: 4 }, shape("circle", { size: 0.7, colour: "a" })),
);
/** a pattern painted by itself, where a param is read from `params` */
const drawn = (pattern, params = {}) =>
  paint(fit(pattern, 160, 160), region(0, 0, 160, 160), {
    colours: { base: "#1d2a6b", a: "#ff9f1c", b: "#f2ee6a" },
    seed: "s",
    id: "r",
    patterns: PATTERNS,
    shapes: PATTERN_SHAPES,
    params,
  });
/** in a fill of a layout, which `node` adds options to */
const filled = (pattern, node) => bend(moquette, pattern, [160, 160], node);
const comb = (strength, child = dots) => perturb("comb", { strength }, child);
/** how far right of the region's left edge, and how far below its top, a point is */
const RIGHT = beside(270, [0, 0]),
  BELOW = beside(0, [0, 0]);

const frame = frameOf({ w: 200, h: 100, m: [1, 0, 0, 1, 0, 0] }),
  ctx = { key: "k", pkey: "k", idx: {}, params: {}, seed: "s" };
const fail = (message) => {
  throw new Error(message);
};
const movesFor = (name, settings, own = {}) =>
  movesOf([{ name, settings }], frame, { ...ctx, ...own }, fail, {
    cells: cellsIn,
  });
/** where a perturbation takes a point of a region 200 by 100 */
const moved = (name, settings, p, own) =>
  movePoint(
    frame,
    movesFor(name, settings, own).moves,
  )(p).map((n) => Math.round(n * 100) / 100);

test("a strength that is a relief is the strength at each point", () => {
  const tine = (strength, p) =>
    moved("tine", { along: 0, reach: 1000, strength }, p);
  const fade = multiply(0.2, ramp(RIGHT, 0.5, 1.5));
  // lengths are of the shorter side: 0 up to half of it, all of it from one and a half, smooth between
  assert.deepEqual(tine(fade, [40, 50]), [40, 50]);
  assert.deepEqual(tine(fade, [50, 50]), [50, 50]);
  assert.deepEqual(tine(fade, [100, 50]), [110, 50]);
  assert.deepEqual(tine(fade, [75, 50]), [78.13, 50]);
  assert.deepEqual(tine(fade, [150, 50]), [170, 50]);
  // the other way, when `from` is above `to`
  assert.deepEqual(
    tine(multiply(0.2, ramp(RIGHT, 1.5, 0.5)), [50, 50]),
    [70, 50],
  );
  // a place is a fraction of the width and the height
  const spot = multiply(0.2, dome(distance([0.25, 0.5]), 0.3));
  assert.deepEqual(tine(spot, [50, 50]), [70, 50]);
  assert.deepEqual(tine(spot, [50, 20]), [50, 20]);
  assert.deepEqual(
    tine(multiply(0.2, bump(distance([0.25, 0.5]), 0.3)), [50, 20]),
    [60, 20],
  );
});

test("a tilt's strength varies in a tall region, counted in the height as the tilt is", () => {
  const tall = frameOf({ w: 100, h: 400, m: [1, 0, 0, 1, 0, 0] });
  const to = (strength, p) =>
    movePoint(
      tall,
      movesOf([{ name: "tilt", settings: { strength } }], tall, ctx, fail)
        .moves,
    )(p);
  const down = ramp(beside(0, [0, 0], { whole: true }), 0.2, 0.8);
  for (const part of [0, 0.1, 0.35, 0.5, 0.65, 0.9, 1]) {
    const t = Math.min(1, Math.max(0, (part - 0.2) / 0.6)),
      plain = to(0.6 * t * t * (3 - 2 * t), [10, 400 * part]);
    to(multiply(0.6, down), [10, 400 * part]).forEach((n, i) => {
      assert.ok(Math.abs(n - plain[i]) < 1e-9, `${part}: ${n}, ${plain[i]}`);
    });
  }
  // the top is as it was, and the foot tilted as ever
  assert.deepEqual(to(multiply(0.6, down), [10, 40]), [10, 40]);
  assert.notDeepEqual(to(multiply(0.6, down), [10, 400]), [10, 400]);
});

test("a relief reaches the moves another perturbation uses, and those of a lattice's cells, as the region's own", () => {
  const calm = ramp(RIGHT, 0.9, 1),
    far = [150, 30],
    near = [40, 30];
  for (const [name, strength] of [
    ["curls", 250],
    ["drift", 0.08],
  ]) {
    const faded = { strength: multiply(strength, calm) };
    assert.deepEqual(moved(name, faded, near), near, name);
    assert.notDeepEqual(moved(name, faded, far), far, name);
  }
  // where the relief is 1 all round, it is the number
  assert.deepEqual(
    moved("curls", { strength: multiply(250, calm) }, far),
    moved("curls", { strength: 250 }, far),
  );
  const perturbations = {
    mine: {
      settings: { much: 0.1 },
      moves: [use("comb", { strength: "much" })],
    },
  };
  const across = multiply(0.14, ramp(RIGHT, 0.3, 0.9)),
    look = (pattern) =>
      bend(moquette, pattern, [160, 160], {}, { perturbations });
  assert.equal(
    look(perturb("mine", { much: across }, dots)),
    look(comb(across)),
  );
});

test("a relief whose amount is the number 0 writes the child's own bytes", () => {
  const fade = ramp(RIGHT, 0.3, 0.9);
  for (const strength of [
    multiply(0, fade),
    multiply(fade, param("calm", 0)),
    divide(0, fade),
    subtract(0.1, 0.1),
    add(multiply(0, fade), multiply(subtract(1, 1), RIGHT)),
  ])
    for (const wrap of [
      (x) => x,
      (x) => repeat({ across: 2 }, x),
      (x) => layers(ground("b"), x),
    ])
      assert.equal(drawn(wrap(comb(strength))), drawn(wrap(dots)));
  // one that comes to 0 all over the region is drawn as any bend is
  assert.notEqual(drawn(comb(multiply(0.1, ramp(RIGHT, 5, 6)))), drawn(dots));
});

test("a bend that fades leaves one side as it was and the other as bent as ever", async () => {
  const ground_ = PATTERNS.seigaiha,
    strength = 0.14;
  const rows = async (pattern) =>
    pixelRows(await toPng(filled(pattern), { width: 320 }));
  const [flat, faded, whole] = await Promise.all([
    rows(ground_),
    rows(comb(multiply(strength, ramp(RIGHT, 0.3, 0.8)), ground_)),
    rows(comb(strength, ground_)),
  ]);
  /** the share of the pixels that differ, from one column to another */
  const differ = (p, q, from, to) => {
    let n = 0;
    for (let y = 0; y < 320; y++)
      for (let x = from; x < to; x++)
        if (
          [0, 1, 2].some(
            (k) => Math.abs(p[y][4 * x + k] - q[y][4 * x + k]) > 64,
          )
        )
          n++;
    return n / (320 * (to - from));
  };
  assert.ok(differ(faded, flat, 0, 95) < 0.01);
  assert.ok(differ(faded, whole, 258, 320) < 0.01);
  assert.ok(differ(faded, flat, 258, 320) > 0.1);
});

test("a relief may hold any value, one number for the node", () => {
  const fade = (n) => comb(multiply(0.2, ramp(RIGHT, 0.2, n)));
  assert.equal(drawn(fade(param("n", 0.8))), drawn(fade(0.8)));
  assert.equal(drawn(fade(lookup("n", { a: 0.3 }, 0.8))), drawn(fade(0.8)));
  // a place, and a number in one
  const at = (place) => comb(multiply(0.2, dome(distance(place), 0.4)));
  assert.equal(drawn(at(param("place", [0.3, 0.6]))), drawn(at([0.3, 0.6])));
  assert.equal(drawn(at([param("x", 0.3), 0.6])), drawn(at([0.3, 0.6])));
  // by chance: the same each time, different in another cell, and one number however often a point is moved
  const chance = (key) =>
    moved(
      "tine",
      {
        along: 0,
        strength: multiply(range(0, 0.3), ramp(RIGHT, 0, range(0.1, 2))),
      },
      [100, 50],
      { key },
    );
  assert.deepEqual(chance("a"), chance("a"));
  assert.notDeepEqual(chance("a"), chance("b"));
  // each number of it is drawn by itself
  const two = (from, to) =>
    moved(
      "tine",
      { along: 0, strength: add(range(from, to), range(from, to)) },
      [100, 50],
    );
  const one = moved(
    "tine",
    { along: 0, strength: multiply(2, range(0, 0.3)) },
    [100, 50],
  );
  assert.notDeepEqual(two(0, 0.3), one);
  // in a lattice, by the cell's place
  const cells = (n) =>
    drawn(repeat({ across: 2 }, comb(multiply(n, ramp(RIGHT, 0.2, 0.8)))));
  assert.notEqual(cells(cycleBy("checker", 0.1, 0.3)), cells(0.1));
  assert.ok(cells(0.1).includes("<use"));
});

test("what a perturbation's random numbers are doesn't hang on what is round it", () => {
  const inner = comb(multiply(range(0.1, 0.3), ramp(RIGHT, 0.1, 0.9)));
  assert.equal(drawn(perturb("wave", { strength: 0 }, inner)), drawn(inner));
  assert.equal(
    drawn(perturb("wave", { strength: multiply(0, RIGHT) }, inner)),
    drawn(inner),
  );
});

test("a relief takes its lengths from the region it is given in, and bends films too", () => {
  const fade = multiply(0.3, ramp(BELOW, 0.2, 0.8));
  for (const overprint of ["inks", "all"]) {
    const svg = filled(comb(fade), { overprint });
    assert.notEqual(svg, filled(dots, { overprint }));
    assert.ok(svg.includes("<mask"));
  }
  assert.ok(!/NaN|Infinity/.test(bend(moquette, comb(fade), [3, 90])));
});

const look = (node, extra = {}) => ({
  palette: { colours: { base: "#1d2a6b", a: "#ff9f1c", b: "#f2ee6a" } },
  roles: { base: { from: ["base"] }, a: { from: ["a"] }, b: { from: ["b"] } },
  patterns: { p: node },
  layouts: { one: fill("s") },
  sizes: { one: [100, 100] },
  ...extra,
});
const refusal = (node) => {
  try {
    const gen = createGenerator(look(node)),
      [item] = gen.compose([{ id: "x" }]).collection;
    gen.draw(item, "one");
  } catch (e) {
    return e.message;
  }
  return null;
};

test("a setting that is one number for the region takes no relief, and says so by name", () => {
  const fade = multiply(0.1, ramp(RIGHT, 0, 1));
  const one = {
    tine: ["along", "reach"],
    comb: ["along", "spacing", "reach"],
    wave: ["along", "length"],
    stir: ["radius", "reach"],
    fisheye: ["radius"],
    tilt: [],
  };
  for (const [name, settings] of Object.entries(one)) {
    assert.equal(refusal(perturb(name, { strength: fade }, dots)), null, name);
    for (const s of settings)
      assert.equal(
        refusal(perturb(name, { [s]: fade }, dots)),
        `patterns.p.settings.${s}: ${name}'s ${s} must be one number for the whole region, not a relief`,
      );
    assert.match(
      refusal(perturb(name, { at: fade }, dots)),
      /'s at must be a place, \[x, y\], not/,
    );
  }
  assert.equal(
    refusal(perturb("stir", { at: [0.5, fade] }, dots)),
    "patterns.p.settings.at[1]: stir's at must be one number for the whole region, not a relief",
  );
});

test("a relief that can't be read is refused where it is wrong", () => {
  const at = "patterns.p.settings.strength";
  const cases = [
    [
      ramp("reach", 0, 1),
      `${at}.of: must be a number, not "reach": a relief given to a perturbation can't name its settings`,
    ],
    [
      ramp(RIGHT, 0.4, 0.4),
      `${at}: ramp's from and to must differ, not both be 0.4`,
    ],
    [multiply(1, dome(RIGHT, 0)), `${at}.of[1].reach: must be above 0, not 0`],
    [bump(RIGHT, pick(0.1, -1)), `${at}.reach: must be above 0, not -1`],
    [
      ramp(RIGHT, ramp(BELOW, 0, 1), 1),
      `${at}.from: must be one number for the whole region, not a relief (ramp)`,
    ],
    [
      { relief: "hill" },
      /"hill" is not a relief; use one of beside, distance, bump, dome, teeth, wave, ramp, darkness, add/,
    ],
    [
      { ...RIGHT, by: 1 },
      `${at}: beside has no option "by"; its options are along, at, whole`,
    ],
    [{ ...RIGHT, whole: 1 }, `${at}.whole: must be true or false, not 1`],
    [ramp(RIGHT, 0.1), `${at}: ramp needs "to"`],
    [multiply(1), `${at}: multiply needs two or more to work on`],
    [multiply(1, pick(1, "x")), `${at}.of[1]: must be a number, not "x"`],
    [distance([0.5]), `${at}.at: must be a place, [x, y], not [0.5]`],
    [
      multiply(2, { value: "rnge" }),
      `${at}.of[1]: must be a number or a relief, not {"value":"rnge"}`,
    ],
    [byVariant({ x: 1 }), /byVariant/],
    [
      lookup("n", { a: RIGHT }, 0.1),
      `${at}: a value can't give a relief; use the value inside the relief, or put a table of two perturb nodes where a child stands`,
    ],
    [
      multiply(1, param("n", RIGHT)),
      `${at}.of[1]: a value can't give a relief; use the value inside the relief, or put a table of two perturb nodes where a child stands`,
    ],
  ];
  // a word where a flag or a place stands isn't a setting's name gone astray
  cases.push(
    [
      teeth(RIGHT, { spacing: 0.2, reach: 0.1, alternate: "yes" }),
      `${at}.alternate: must be true or false, not "yes"`,
    ],
    [
      teeth(RIGHT, { spacing: 0.2, reach: 0.1, alternate: 1 }),
      `${at}.alternate: must be true or false, not 1`,
    ],
    [distance("middle"), `${at}.at: must be a place, [x, y], not "middle"`],
  );
  for (const [strength, message] of cases) {
    const got = refusal(comb(strength));
    if (message instanceof RegExp) assert.match(got ?? "drawn", message);
    else assert.equal(got, message);
  }
});

test("draw refuses what a value gives a relief, naming the layout and the pattern", () => {
  const gen = createGenerator(
    look(
      comb(
        multiply(
          param("most", 0.1),
          ramp(beside(270, param("place", [0, 0])), param("from", 0), 0.9),
        ),
      ),
    ),
  );
  assert.deepEqual(Object.keys(gen.reads.one.params).sort(), [
    "from",
    "most",
    "place",
  ]);
  const [item] = gen.compose([{ id: "x" }]).collection;
  const refused = (params, message) =>
    assert.throws(() => gen.draw({ ...item, params }, "one"), {
      message: `layout "one": patterns.p: comb's strength${message}`,
    });
  refused({ most: "x" }, `.of[0] must be a number, not "x"`);
  refused(
    { from: 0.9 },
    `.of[1]: ramp's from and to must differ, not both be 0.9`,
  );
  refused({ from: "x" }, `.of[1].from must be a number, not "x"`);
  refused({ place: 3 }, `.of[1].of.at must be a place, [x, y], not 3`);
  refused(
    { most: RIGHT },
    `.of[0] must be a number, not ${JSON.stringify(RIGHT)}`,
  );
  // a param is a number, never a relief the look didn't write
  const plain = createGenerator(look(comb(param("most", 0.1)))),
    [other] = plain.compose([{ id: "x" }]).collection;
  assert.throws(
    () => plain.draw({ ...other, params: { most: RIGHT } }, "one"),
    /comb's strength must be a number, not/,
  );
  // moving nothing, nothing else of it is worked out
  assert.ok(gen.draw({ ...item, params: { most: 0, from: "x" } }, "one").svg);
  // an amount that is no number at a point
  const pole = createGenerator(look(comb(divide(0.1, subtract(RIGHT, RIGHT))))),
    [third] = pole.compose([{ id: "x" }]).collection;
  assert.throws(
    () => pole.draw(third, "one"),
    /layout "one": patterns\.p: comb's moves\[0\]\.by isn't a finite number at the point .*largest/,
  );
});

test("a relief is data, varies by variant, and is seen by changes", () => {
  const fade = (to) => comb(multiply(0.2, ramp(RIGHT, 0.2, to)));
  const config = look(fade(byVariant({ calm: 5, wild: 0.6 })), {
    variants: { calm: {}, wild: {} },
  });
  const items = [
    { id: "x", variant: "calm" },
    { id: "y", variant: "wild" },
  ];
  const gen = createGenerator(config),
    copy = createGenerator(JSON.parse(JSON.stringify(config))),
    { collection } = gen.compose(items);
  for (const item of collection)
    assert.equal(copy.draw(item, "one").svg, gen.draw(item, "one").svg);
  const next = createGenerator({
    ...config,
    patterns: { p: fade(byVariant({ calm: 5, wild: 0.7 })) },
  });
  assert.deepEqual(
    gen.changes(collection, next),
    listed([{ id: "y", layouts: ["one"], problems: [] }]),
  );
});

test("a fold is found by measuring, and only where a move can make one", () => {
  const folds = (name, settings) => {
    const { moves, folds: can, said } = movesFor(name, settings);
    const found = can[0]
      ? foldedSquares(moves[0], [0, 0, frame.w, frame.h])
      : null;
    return { can: can[0], said: said[0], found };
  };
  // pulled past one another inside the rim of the disc, and only there
  const eye = folds("fisheye", { strength: 1.3 }).found;
  let near = 0;
  for (let i = 0; i < 100; i++) near += eye([1 + 0.0046 * i, 0.5]) ? 1 : 0;
  assert.ok(near > 0 && near < 100);
  assert.equal(eye([1, 0.5]), false);
  assert.equal(eye([5, 5]), false);
  assert.equal(folds("fisheye", { strength: 1.2 }).found, null);
  // a push that is the same all along its way, and a twist that is the same all round, can't
  for (const [name, settings] of [
    ["tine", {}],
    ["comb", {}],
    ["wave", {}],
    ["stir", { strength: 400 }],
    ["comb", { strength: multiply(0.14, ramp(RIGHT, 0, 1)) }],
    ["comb", { along: 0, strength: multiply(0.14, ramp(BELOW, 0, 1)) }],
    ["stir", { strength: multiply(400, dome(distance([0.5, 0.5]), 0.4)) }],
  ])
    assert.equal(folds(name, settings).can, false, name);
  // measured as one that can, a stir makes none
  const strong = movesFor("stir", { strength: 400 }).moves[0];
  assert.equal(foldedSquares(strong, [0, 0, frame.w, frame.h]), null);
  // falling along its own way by more than the distance gone, a push folds; by less, it doesn't
  const falling = (n) =>
    folds("tine", { reach: 1000, strength: multiply(n, ramp(BELOW, 1, 0)) });
  assert.equal(falling(0.6).found, null);
  assert.ok(falling(0.75).found([1, 0.5]));
  // two moves alike say the same, and two that differ don't
  assert.equal(falling(0.6).said, falling(0.6).said);
  assert.notEqual(falling(0.6).said, falling(0.75).said);
});
