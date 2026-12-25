// A look's own perturbations: how they are written, what they draw beside the library's, what is refused and where, and that
// what they cost is counted.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as moquette from "../src/index.js";
import { PATTERN_SHAPES } from "../src/catalogue.js";
import { foldedSquares } from "../src/folds.js";
import { shapeCommands } from "../src/geometry.js";
import { frameOf, movePoint, movesOf } from "../src/moves.js";
import { cellsIn, cellsOf } from "../src/patterns.js";
import { gridOf } from "../src/grid.js";
import { outlineOf } from "../src/outlines.js";
import { ownPerturbations as read } from "../src/own-perturbations.js";
import { checkMovesValue } from "../src/validate.js";
import { bend, LISTED, NAMES, ownPerturbations } from "./perturb-cases.js";
import { listed } from "./listed.js";

const { add, beside, bump, chance, createGenerator, cycle, cycleBy } = moquette;
const { distance, divide, dome, each, flow, ground, largest } = moquette;
const { layers, multiply, once, param, PATTERNS, perturb } = moquette;
const { PERTURBATIONS, push, range, repeat, shape, smallest } = moquette;
const { subdivide, subtract, swell, teeth, twist, use, wave } = moquette;

const dots = layers(
  ground("base"),
  repeat({ across: 4 }, shape("circle", { size: 0.7, colour: "a" })),
);
/** a pattern drawn in a look with perturbations of its own */
const drawn = (pattern, perturbations, size = [160, 160]) =>
  bend(moquette, pattern, size, {}, { perturbations });
const stored = (x) => JSON.parse(JSON.stringify(x));

const ctx = { key: "k", pkey: "k", idx: {}, params: {}, seed: "s" };
const fail = (message) => {
  throw new Error(message);
};
/** the moves of nested perturbations in a region, and where they take a point on the page */
function moving(perturbations, nodes, [w, h] = [100, 100], opts = {}) {
  const frame = frameOf({ w, h, m: [1, 0, 0, 1, 0, 0] }),
    mine = read(perturbations, () => {}, checkMovesValue),
    { moves, finest, folds, said, lattices } = movesOf(
      nodes,
      frame,
      { ...ctx, perturbations: mine },
      fail,
      {
        cells: cellsIn,
        outline: (kind, matrix) =>
          outlineOf(shapeCommands(kind, PATTERN_SHAPES), matrix),
        ...opts,
      },
    );
  return {
    moves,
    finest,
    folds,
    said,
    lattices,
    to: movePoint(frame, moves),
  };
}
/** the same for one perturbation, `mine`, given its moves */
const made = (moves, size, others = {}) =>
  moving({ ...others, mine: { moves } }, [{ name: "mine" }], size);
/** what moving a point counts towards a drawing's work */
function counted(
  moves,
  p,
  frame = frameOf({ w: 100, h: 100, m: [1, 0, 0, 1, 0, 0] }),
) {
  let work = 0;
  movePoint(frame, moves, {
    count: (n) => {
      work += n;
    },
  })(p);
  return work;
}
const near = (got, expected) => {
  got.forEach((n, i) => {
    assert.ok(Math.abs(n - expected[i]) < 1e-9, `${got}, not ${expected}`);
  });
};
const look = (perturbations, pattern = perturb("mine", {}, dots)) => ({
  palette: { colours: { base: "#ffffff", a: "#112233" } },
  roles: { base: { from: ["base"] }, a: { from: ["a"] } },
  patterns: { p: pattern },
  layouts: { one: moquette.fill("s") },
  sizes: { one: [100, 100] },
  perturbations,
});

for (const name of NAMES)
  test(`${name} copied under a new name draws the original's bytes`, () => {
    const mine = { copied: stored(PERTURBATIONS[name]) };
    // a mirror has no strength
    const varied =
      "strength" in PERTURBATIONS[name].settings
        ? { strength: range(0.01, 0.2) }
        : { turn: range(0, 30) };
    for (const settings of [{}, varied])
      assert.equal(
        drawn(perturb("copied", settings, dots), mine, [60, 60]),
        drawn(perturb(name, settings, dots), {}, [60, 60]),
        name,
      );
    if (varied.turn) return;
    assert.equal(
      drawn(perturb("copied", { strength: 0 }, dots), mine),
      drawn(dots),
      "at strength 0",
    );
  });

test("one that uses others draws the bytes of them nested, random numbers included", () => {
  const at = [range(0.2, 0.8), 0.4],
    strength = range(20, 90),
    small = range(0.02, 0.1);
  const mine = {
    pair: {
      settings: { at: [0.5, 0.5], strength: 60 },
      moves: [
        use("drift", { strength: small }),
        use("stir", { at: "at", strength: "strength" }),
      ],
    },
    // settings handed down through another
    outer: {
      settings: { strength: 60, at: [0.5, 0.5] },
      moves: [
        push({ along: range(0, 360), by: 0 }),
        use("pair", { strength: "strength", at: "at" }),
        use("wave"),
      ],
    },
    still: { moves: [push({ along: 0, by: 0 })] },
    last: { moves: [push({ along: range(0, 360), by: 0.05 })] },
    // a move after two that a `use` makes has the third place
    after: { moves: [use("wave"), use("both"), use("drift"), use("last")] },
    both: { moves: [use("stir"), use("tine")] },
    twice: { moves: [use("drift"), use("drift")] },
  };
  const random = repeat(
    { across: 3 },
    shape("circle", { size: range(0.3, 0.9), colour: "a" }),
  );
  const inSmall = (pattern) => drawn(pattern, mine, [40, 40]);
  const pair = (x) =>
    perturb("stir", { at, strength }, perturb("drift", { strength: small }, x));
  assert.equal(
    inSmall(perturb("pair", { at, strength }, random)),
    inSmall(pair(random)),
  );
  assert.equal(
    inSmall(perturb("outer", { at, strength }, random)),
    inSmall(perturb("wave", {}, pair(perturb("still", {}, random)))),
  );
  assert.equal(
    inSmall(perturb("after", {}, dots)),
    inSmall(
      ["wave", "stir", "tine", "drift", "last"].reduce(
        (child, name) => perturb(name, {}, child),
        dots,
      ),
    ),
  );
  // two of one kind draw different numbers
  const { moves } = moving(mine, [{ name: "twice" }]);
  assert.notDeepEqual(moves[0]([0.4, 0.3]), moves[1]([0.4, 0.3]));
  assert.equal(
    inSmall(perturb("twice", {}, dots)),
    inSmall(perturb("drift", {}, perturb("drift", {}, dots))),
  );
});

test("a look and its JSON draw alike", () => {
  const mine = ownPerturbations(moquette);
  for (const name of Object.keys(mine)) {
    const pattern = perturb(name, {}, PATTERNS.checker);
    assert.equal(drawn(pattern, stored(mine)), drawn(pattern, mine), name);
  }
  assert.deepEqual(stored(PERTURBATIONS), PERTURBATIONS);
  assert.ok(Object.isFrozen(PERTURBATIONS.curls.moves[0].moves));
  assert.deepEqual(use("comb", {}), { move: "use", name: "comb" });
  assert.ok(!("steps" in flow({ by: "a" })));
});

test("the generator keeps its perturbations when the look is changed afterwards", () => {
  const mine = { mine: stored(PERTURBATIONS.comb) },
    gen = createGenerator(look(mine)),
    [item] = gen.compose([{ id: "x" }]).collection,
    before = gen.draw(item, "one").svg;
  mine.mine.moves[0].along = 45;
  mine.mine.settings.strength = 9;
  assert.equal(gen.draw(item, "one").svg, before);
  // one definition in two looks uses each look's own other
  const shared = { moves: [use("other")] };
  const to = (by) =>
    moving({ mine: shared, other: { moves: [push({ along: 0, by })] } }, [
      { name: "mine" },
    ]).to([50, 50]);
  near(to(0.1), [60, 50]);
  near(to(0.2), [70, 50]);
});

test("each relief and each sum gives the number its name says", () => {
  // read as how far right a point goes, in a region 100 high
  const far = (by, p) =>
    (made([push({ along: 0, by })], [200, 100]).to(p)[0] - p[0]) / 100;
  const middle = [0.5, 0.5];
  const cases = [
    [beside(270, middle), [130, 50], 0.3], // right of it
    [beside(90, middle), [130, 50], -0.3], // left of it
    [beside(0, middle), [100, 80], 0.3], // below it
    [beside(180, middle), [100, 80], -0.3], // above it
    [beside(270, middle, { whole: true }), [130, 50], 0.15], // of the width
    [beside(0, middle, { whole: true }), [100, 80], 0.3], // of the height
    [beside(0, middle, { whole: false }), [100, 80], 0.3],
    [distance(middle), [130, 90], 0.5],
    [distance(middle, 0.2), [110, 50], -0.1],
    [bump(distance(middle), 0.1), [110, 50], 0.5],
    [dome(distance(middle), 0.1), [110, 50], 0],
    [dome(distance(middle), 0.2), [110, 50], 0.5625],
    [wave(beside(270, middle), 0.4), [110, 50], 1],
    [add(0.1, 0.2, distance(middle)), [130, 50], 0.6],
    [subtract(distance(middle), 0.1, 0.1), [130, 50], 0.1],
    [multiply(distance(middle), 2, -1), [130, 50], -0.6],
    [multiply(distance(middle), distance(middle)), [130, 50], 0.09],
    [divide(distance(middle), 2, 3), [130, 50], 0.05],
    [largest(0.1, distance(middle), 0.2), [130, 50], 0.3],
    [smallest(0.4, distance(middle), 0.6), [130, 50], 0.3],
    [subtract(1, 0.25), [130, 50], 0.75],
  ];
  for (const [by, p, n] of cases)
    assert.ok(
      Math.abs(far(by, p) - n) < 1e-9,
      `${JSON.stringify(by)} is ${far(by, p)}, not ${n}`,
    );
  const comb = (alternate) =>
    teeth(beside(270, middle), { spacing: 0.5, reach: 0.01, alternate });
  assert.ok(far(comb(false), [150, 50]) > 0.9);
  assert.ok(far(comb(true), [150, 50]) < -0.9);
});

test("beside's whole is the region's length across the line, in a cell too, and one flag for the region", () => {
  const off = (by, size, p) => made([push({ along: 0, by })], size).to(p)[0];
  const whole = (along) => beside(along, [0, 0], { whole: true });
  // a tall region: a push is a share of the shorter side, 100, and what it is counted in the height, 400
  assert.equal(off(whole(0), [100, 400], [0, 200]), 50);
  assert.equal(off(beside(0, [0, 0]), [100, 400], [0, 200]), 200);
  // across a slanting line, from the corner behind it to the corner before it
  const slant = beside(-45, [0, 0], { whole: true });
  near([off(slant, [100, 300], [100, 300]), 0], [200, 0]);
  // a setting can say it, and nothing but true or false will do
  const mine = {
    mine: {
      settings: { whole: true },
      moves: [push({ along: 0, by: beside(0, [0, 0], { whole: "whole" }) })],
    },
  };
  const to = (settings) =>
    moving(mine, [{ name: "mine", settings }], [100, 400]).to([0, 200])[0];
  assert.equal(to({}), 50);
  assert.equal(to({ whole: false }), 200);
  assert.throws(
    () =>
      made([push({ along: 0, by: beside(0, [0, 0], { whole: 1 }) })], [9, 9]),
    /\.by\.whole: must be true or false, not 1/,
  );
  // cells with one shorter side and other heights don't say the same
  const said = (size) =>
    moving(
      { mine: { moves: [push({ along: 0, by: whole(0) })] } },
      [{ name: "mine" }],
      size,
    ).said;
  assert.notDeepEqual(said([100, 200]), said([100, 400]));
});

test("a flow follows a relief's level lines, and one number has none", () => {
  const hill = distance([0.5, 0.5]);
  // round a cone the level lines are circles, and the way along one is its slope
  const [x, y] = made([flow({ by: multiply(0.2, hill), steps: 64 })]).to([
    80, 50,
  ]);
  assert.ok(Math.abs(Math.hypot(x - 50, y - 50) - 30) < 0.01);
  assert.ok(Math.abs(Math.abs(Math.atan2(y - 50, x - 50)) - 0.2 / 0.3) < 0.001);
  // 8 steps unless it says, and each counts as the eight times it reads the relief
  assert.deepEqual(
    [{}, { steps: 1 }, { steps: 64 }].map((opts) =>
      counted(made([flow({ by: hill, ...opts })]).moves, [50, 50]),
    ),
    [64, 8, 512],
  );
  const mine = {
    mine: { settings: { strength: 1 }, moves: [flow({ by: "strength" })] },
  };
  assert.equal(moving(mine, [{ name: "mine" }]).moves.length, 0);
});

test("a flow goes by the slope of a sum of waves as by one that is measured", () => {
  const line = beside(30, [0.4, 0.3]),
    waves = add(
      multiply(0.03, wave(line, 0.7)),
      multiply(-0.02, wave(beside(200, [0.1, 0.9], { whole: true }), 1.1)),
      wave(beside(75, [0, 0]), 3),
    );
  const reliefs = { wave: wave(line, 0.7), waves, setting: "by" };
  const points = [
    [50, 50],
    [12, 81],
    [93, 7],
    [-30, 140],
  ];
  for (const [name, by] of Object.entries(reliefs))
    for (const size of [
      [100, 100],
      [160, 70],
    ]) {
      const to = (relief) =>
        moving(
          {
            mine: {
              settings: name === "setting" ? { by: 0 } : {},
              moves: [flow({ by: relief })],
            },
          },
          [
            {
              name: "mine",
              settings: name === "setting" ? { by: waves } : {},
            },
          ],
          size,
        ).to;
      // the larger of two has a sharp edge where they are equal, so its slope is measured
      const [own, measured] = [
        to(multiply(0.1, by)),
        to(largest(multiply(0.1, by), -1e3)),
      ];
      for (const p of points) {
        const [a, b] = [own(p), measured(p)];
        assert.ok(
          Math.abs(a[0] - b[0]) < 1e-5 && Math.abs(a[1] - b[1]) < 1e-5,
          `${name} at ${p}: ${a}, not ${b}`,
        );
        if (p === points[0]) assert.notDeepEqual(a, p, name);
      }
    }
  // an amount too large to be a number is refused as in any move
  assert.throws(
    () =>
      made([flow({ by: multiply(1e308, multiply(1e308, wave(line, 1))) })]).to([
        50, 50,
      ]),
    /mine's moves\[0\]\.by isn't a finite number at the point/,
  );
});

test("drift works out each of its waves twice a step", () => {
  const [move] = moving({}, [{ name: "drift" }]).moves,
    { floor } = Math;
  let calls = 0;
  Math.floor = (n) => {
    calls++;
    return floor(n);
  };
  try {
    move([0.4, 0.6]);
  } finally {
    Math.floor = floor;
  }
  // four waves, eight steps, and two whole numbers for the cosine of each
  assert.equal(calls, 4 * 8 * 2 * 2);
});

test("each makes its moves at the cells a repeat with its options has, measured by the cell", () => {
  const right = push({ along: 0, by: 0.1 });
  for (const lattice of [
    {},
    { across: 3 },
    { lattice: "rect", across: 2, aspect: 0.5, offset: 0.25 },
    { lattice: "brick", across: 3, aspect: 0.5, bleed: 1 },
    { lattice: "hex", across: 3 },
    { cell: 25 },
  ]) {
    const { moves, to } = made([each(lattice, right)], [200, 100]),
      cells = cellsOf(lattice, 200, 100),
      { w, h } = cells[0].cell;
    assert.equal(moves.length, cells.length, JSON.stringify(lattice));
    near(to([20, 30]), [20 + cells.length * 0.1 * Math.min(w, h), 30]);
  }
  // one cell past each edge; a cell in a cell is filled, not passed; in a strip one cell lies across it
  assert.equal(moving({}, [{ name: "curls" }]).moves.length, 25);
  assert.equal(
    made([each({ across: 2 }, each({ across: 3 }, right))]).moves.length,
    16 * 9,
  );
  assert.equal(
    moving({}, [{ name: "curls" }], [100, 10], { strip: true }).moves.length,
    12 * 3,
  );
});

test("in a cell a place is the cell's, and what is handed down keeps the region it was written in", () => {
  // used with its defaults, a fisheye swells the middle of each cell, a third of the region
  const { to } = made([each({ across: 3 }, use("fisheye", { radius: 0.3 }))]);
  near(to([50, 50]), [50, 50]);
  near(to([50 + 0.31 * (100 / 3), 50]), [50 + 0.31 * (100 / 3), 50]);
  assert.ok(to([55, 50])[0] > 56);
  // a place handed down is the region's: every cell's fisheye swells one place
  const given = moving(
    {
      mine: {
        settings: { middle: [0.25, 0.25] },
        moves: [each({ across: 3 }, use("fisheye", { at: "middle" }))],
      },
    },
    [{ name: "mine" }],
  );
  near(given.to([25, 25]), [25, 25]);
  assert.ok(given.to([30, 25])[0] > 31);
  // a relief is read where the point is in its own region; the length it gives is the cell's
  const varying = moving(
    {
      shift: { settings: { far: 0 }, moves: [push({ along: 0, by: "far" })] },
      cells: {
        settings: { far: 0 },
        moves: [each({ across: 2 }, use("shift", { far: "far" }))],
      },
      all: { moves: [use("cells", { far: beside(270, [0.5, 0.5]) })] },
    },
    [{ name: "all" }],
  );
  assert.equal(varying.moves.length, 16);
  near(varying.moves[0]([0.7, 0.5]), [0.8, 0.5]);
});

test("random numbers in a cell are its own, one decided once is every cell's, and more cells change no other move", () => {
  const cells = (by, across = 3) =>
    made([
      each({ across }, push({ along: 0, by })),
      push({ along: 90, by: range(0, 1) }),
    ]).moves.map((move) => String(move([0, 0])));
  const inCells = cells(range(0, 1)).slice(0, -1);
  assert.equal(new Set(inCells).size, 25);
  assert.equal(new Set(cells(once(range(0, 1))).slice(0, -1)).size, 1);
  assert.equal(cells(0.1).at(-1), cells(0.1, 5).at(-1));
  // a value counts by the cells it is in: columns −1 to 3 in five rows, those left at 0 no moves
  assert.equal(cells(cycle(0, 1)).length - 1, 15);
});

const is = (moves, settings) => ({ mine: { settings, moves } });
const by = (x, settings) => is([push({ along: 0, by: x })], settings);
const LIBRARY =
    "the library has tine, comb, wave, stir, fisheye, tilt, curls, drift, drop, sprinkle, wrap, engrave, lift, slices, rings, bookmatch, kaleidoscope",
  FIRST = "perturbations.mine.moves[0]",
  NAMED =
    "can't be a setting's name; use letters and digits, beginning with a letter, and not move, relief, value, type",
  COMB = "its settings are along, at, spacing, strength, reach, alternate",
  COUNTED = `cycle counts by "copy", which isn't counted in the cells of ${FIRST}; the counters there are column, row, checker, depth`,
  right = push({ along: 0, by: 1 });

test("each mistake in a definition is refused when the generator is made, naming the place", () => {
  const cases = [
    [[], "perturbations must be an object of name: { settings, moves }"],
    [
      { comb: PERTURBATIONS.comb },
      `perturbations: "comb" is in moquette's library; give yours another name`,
    ],
    [
      { "my comb": PERTURBATIONS.comb },
      `perturbations: "my comb" can't be a name; use letters, digits, _, - and .`,
    ],
    [
      { mine: () => {} },
      "perturbations.mine: a perturbation must be an object: { settings, moves }",
    ],
    [
      { mine: { steps: [] } },
      `perturbations.mine: has "steps"; a perturbation is { settings, moves }`,
    ],
    [is([]), "perturbations.mine.moves: must be a list of one move or more"],
    [
      is([{ move: "turn" }]),
      `${FIRST}: "turn" is not a move; use one of push, swell, twist, flow, hole, wrap, thicken, slip, spin, reflect, use, each`,
    ],
    [
      is([{ move: "toString" }]),
      `${FIRST}: "toString" is not a move; use one of push, swell, twist, flow, hole, wrap, thicken, slip, spin, reflect, use, each`,
    ],
    [by(() => 1), `${FIRST}.by: must be a number or a relief, not () => 1`],
    [by(Number.NaN), `${FIRST}.by: must be a number or a relief, not NaN`],
    [by(1n), `${FIRST}.by: must be a number or a relief, not 1n`],
    [
      by(Symbol("far")),
      `${FIRST}.by: must be a number or a relief, not Symbol(far)`,
    ],
    [
      is([swell({ at: "a", by: 1 })], { a: [Symbol("x"), 0] }),
      `perturbations.mine.settings.a: a default must be a place, [x, y], or null for none, not ["Symbol(x)",0]`,
    ],
    [
      by("far", { far: Number.POSITIVE_INFINITY }),
      "perturbations.mine.settings.far: a default must be a number, or null for none, not Infinity",
    ],
    [
      is([swell({ at: "a", by: 1 })], { a: [1n, 0] }),
      `perturbations.mine.settings.a: a default must be a place, [x, y], or null for none, not ["1n",0]`,
    ],
    [
      by(multiply("strenght", 2), { strength: 1 }),
      `${FIRST}.by.of[0]: no setting "strenght"; its settings are strength`,
    ],
    [
      by("constructor", { strength: 1 }),
      `${FIRST}.by: no setting "constructor"; its settings are strength`,
    ],
    [
      by(param("storm")),
      `${FIRST}.by: a perturbation can't use param: give it a setting, and use param where the perturbation is applied`,
    ],
    [
      by(chance(0.5)),
      `${FIRST}.by: a perturbation can't use chance; it can use range, pick, cycle, step, once`,
    ],
    [
      by(moquette.pick("strength", 1), { strength: 1 }),
      `${FIRST}.by.values[0]: a value in a perturbation holds numbers; use multiply or add to combine it with a setting`,
    ],
    [
      is([push({ along: wave(1, 1), by: 1 })]),
      `${FIRST}.along: must be one number for the whole region, not a relief (wave)`,
    ],
    [
      is([swell({ at: "a", by: 1 }), push({ along: "a", by: 1 })], {
        a: [0.5, 0.5],
      }),
      `perturbations.mine.moves[1].along: setting "a" is used as a place and as a number`,
    ],
    [
      by("strength", { strength: 1, far: 2 }),
      "perturbations.mine.settings.far: is never used",
    ],
    [
      by("strength", { strength: "much" }),
      `perturbations.mine.settings.strength: a default must be a number, or null for none, not "much"`,
    ],
    [
      by("my-strength", { "my-strength": 1 }),
      `perturbations.mine.settings: "my-strength" ${NAMED}`,
    ],
    [
      by("value", { value: 1 }),
      `perturbations.mine.settings: "value" ${NAMED}`,
    ],
    [
      by({ relief: "hill", of: 1 }),
      `${FIRST}.by: "hill" is not a relief; use one of beside, distance, bump, dome, teeth, wave, ramp, darkness, add, subtract, multiply, divide, largest, smallest`,
    ],
    [by(add(1)), `${FIRST}.by: add needs two or more to work on`],
    [
      by({ ...bump(1, 1), far: 1 }),
      `${FIRST}.by: bump has no option "far"; its options are of, reach`,
    ],
    [by(bump(distance([0, 0]))), `${FIRST}.by: bump needs "reach"`],
    [by(wave(1, 0)), `${FIRST}.by.length: must be above 0, not 0`],
    [
      by(distance([0, 0], "r"), { r: -1 }),
      "perturbations.mine.settings.r: must be 0 or more, not -1",
    ],
    [
      by({ relief: "add", of: Array(2) }),
      `${FIRST}.by.of[0]: must be a number or a relief, not undefined`,
    ],
    [
      is([flow({ by: multiply(2, 3) })]),
      `${FIRST}.by: a flow follows the level lines of a relief, and one number has none: use a relief, or a setting`,
    ],
    [
      is([flow({ by: distance([0, 0]), steps: 65 })]),
      `${FIRST}.steps: must be a whole number from 1 to 64, not 65`,
    ],
    [
      is([flow({ by: distance([0, 0]), steps: "n" })], { n: 1.5 }),
      "perturbations.mine.settings.n: must be a whole number from 1 to 64, not 1.5",
    ],
    [
      is([use("combe")]),
      `${FIRST}.name: "combe" is not a perturbation; ${LIBRARY}, and the look mine`,
    ],
    [is([{ move: "use" }]), `${FIRST}: use needs "name"`],
    [
      is([{ ...use("comb"), along: 0 }]),
      `${FIRST}: use has no option "along"; its options are name, settings`,
    ],
    [
      is([use("comb", { sharp: 1 })]),
      `${FIRST}.settings: "comb" has no setting "sharp"; ${COMB}`,
    ],
    [
      is([use("comb", { constructor: 1 })]),
      `${FIRST}.settings: "comb" has no setting "constructor"; ${COMB}`,
    ],
    [
      is([use("comb", { spacing: 0 })]),
      `${FIRST}.settings.spacing: must be above 0, not 0`,
    ],
    [
      is([use("comb", { spacing: "s" })], { s: 0 }),
      "perturbations.mine.settings.s: must be above 0, not 0",
    ],
    [
      is([use("comb", { spacing: wave(1, 1) })]),
      `${FIRST}.settings.spacing: must be one number for the whole region, not a relief (wave)`,
    ],
    [is([use("mine")]), "perturbations.mine: uses itself: mine → mine"],
    [
      {
        first: { moves: [use("mine")] },
        mine: { moves: [each({}, use("other"))] },
        other: { moves: [use("mine")] },
      },
      "perturbations.mine: uses itself: mine → other → mine",
    ],
    [
      {
        mine: { moves: [use("other")] },
        other: {
          settings: { far: null },
          moves: [push({ along: 0, by: "far" })],
        },
      },
      `${FIRST}.settings: "other" needs "far"`,
    ],
    [
      is([each({ lattice: "tri" }, right)]),
      `${FIRST}.lattice: must be one of square, rect, brick, hex, written plainly, not "tri"`,
    ],
    [
      is([each({ symmetry: "c2" }, right)]),
      `${FIRST}: each has no option "symmetry"; its options are lattice, across, cell, aspect, offset, bleed, moves`,
    ],
    [is([each({})]), `${FIRST}.moves: must be a list of one move or more`],
    [
      is([each({ across: 0 }, right)]),
      `${FIRST}.across: must be above 0, not 0`,
    ],
    [
      is([each({ bleed: 0.5 }, right)]),
      `${FIRST}.bleed: must be a whole number of 0 or more, not 0.5`,
    ],
    // what a cell doesn't count, in an each's own move and in one it uses
    [
      is([each({}, push({ along: 0, by: cycleBy("copy", 1, 2) }))]),
      `${FIRST}.moves[0].by.by: ${COUNTED}`,
    ],
    [
      {
        other: { moves: [push({ along: 0, by: cycleBy("copy", 1, 2) })] },
        mine: { moves: [each({}, use("other"))] },
      },
      `perturbations.other.moves[0].by.by: ${COUNTED}`,
    ],
  ];
  for (const [perturbations, message] of cases)
    assert.throws(() => createGenerator(look(perturbations, dots)), {
      message,
    });
});

test("what applies a look's own perturbation is checked against it", () => {
  const mine = {
    mine: {
      settings: { far: null, constructor: 1 },
      moves: [push({ along: "constructor", by: "far" })],
    },
    rows: { moves: [push({ along: 0, by: cycleBy("row", 0.1, 0.2) })] },
  };
  const generator = (node, others) =>
    createGenerator({ ...look(mine, node), ...others });
  generator(perturb("mine", { far: 0.1 }, dots));
  generator(repeat({ across: 2 }, perturb("rows", {}, dots)));
  for (const [node, message] of [
    [
      perturb("yours", {}, dots),
      `patterns.p.name: "yours" is not a perturbation; ${LIBRARY}, and the look mine, rows`,
    ],
    [perturb("mine", {}, dots), `patterns.p.settings: "mine" needs "far"`],
    [
      { type: "perturb", name: "mine", child: dots },
      `patterns.p.settings: "mine" needs "far"`,
    ],
    [
      perturb("mine", { near: 1 }, dots),
      `patterns.p.settings: "mine" has no setting "near"; its settings are far, constructor`,
    ],
    [
      perturb("rows", { near: 1 }, dots),
      `patterns.p.settings: "rows" has no setting "near", nor any other`,
    ],
    // a value in its moves is worked out where it is applied
    [
      perturb("rows", {}, dots),
      `perturbations.rows.moves[0].by.by: cycle counts by "row", which isn't counted where patterns.p applies it; the counters there are depth`,
    ],
  ])
    assert.throws(() => generator(node), { message });
  // in a layout's node, and in a look without a palette
  const corner = moquette.border({
    slot: "s",
    join: "corner",
    corner: perturb("yours", {}, ground("a")),
  });
  assert.throws(
    () => generator(dots, { layouts: { one: corner } }),
    /layouts\.one\.corner\.name: "yours" is not a perturbation/,
  );
  assert.throws(
    () =>
      createGenerator({
        layouts: { one: moquette.solid("base") },
        perturbations: { mine: { moves: [] } },
      }),
    /perturbations\.mine\.moves: must be a list/,
  );
});

test("a variant holds no perturbations, and varies one by a setting", () => {
  const mine = {
    mine: {
      settings: { far: 0 },
      moves: [
        push({ along: 0, by: multiply("far", wave(beside(0, [0, 0]), 0.3)) }),
      ],
    },
  };
  const variants = { art: {}, plain: {} },
    far = moquette.byVariant({ art: 0.2, plain: 0 }),
    gen = createGenerator({
      ...look(mine, perturb("mine", { far }, dots)),
      variants,
    }),
    unbent = createGenerator({ ...look({}, dots), variants });
  assert.deepEqual(gen.vocabulary.perturbations, [...LISTED, "mine"]);
  assert.deepEqual(unbent.vocabulary.perturbations, LISTED);
  const { collection } = gen.compose([
    { id: "x", variant: "art" },
    { id: "y", variant: "plain" },
  ]);
  assert.deepEqual(
    collection.map(
      (item) => gen.draw(item, "one").svg === unbent.draw(item, "one").svg,
    ),
    [false, true],
  );
  assert.throws(
    () =>
      createGenerator({
        ...look(mine),
        variants: { art: { perturbations: {} } },
      }),
    /variants\.art has "perturbations"; a variant has roles, patterns, slots, palette/,
  );
});

test("changes lists the items a changed definition alters, and only those", () => {
  const mine = (strength, unused = 1) => ({
    mine: { settings: { far: 0.1 }, moves: [use("inner", { far: "far" })] },
    inner: {
      settings: { far: 0 },
      moves: [
        push({
          along: 0,
          by: multiply(strength, "far", wave(beside(0, [0, 0]), 0.3)),
        }),
      ],
    },
    unused: { moves: [push({ along: 0, by: unused })] },
  });
  const generator = (perturbations) =>
    createGenerator(
      look(perturbations, perturb("mine", { far: param("storm", 0) }, dots)),
    );
  const gen = generator(mine(1)),
    { collection } = gen.compose([
      { id: "calm" },
      { id: "storm", params: { storm: 0.2 } },
    ]);
  assert.deepEqual(gen.changes(collection, generator(mine(1, 2))), listed());
  assert.deepEqual(
    gen.changes(collection, generator(mine(2))),
    listed([{ id: "storm", layouts: ["one"], problems: [] }]),
  );
  assert.deepEqual(gen.reads.one.params, {
    storm: { required: false, default: 0 },
  });
});

test("what can only be known at a point, or from a setting, is refused by draw, naming the move", () => {
  // its line starts in the middle of the left edge
  const across = moquette.line(
    [
      [-0.5, 0],
      [0.5, 0],
    ],
    { width: 0.1, colour: "a" },
  );
  const refused = (moves, settings, message) =>
    assert.throws(
      () => drawn(perturb("mine", {}, across), is(moves, settings)),
      { message },
    );
  const start = distance([0, 0.5]);
  refused(
    [
      push({ along: 0, by: 0 }),
      each(
        { across: 1 },
        push({ along: 0, by: multiply(dome(start, 0.4), divide(1, start)) }),
      ),
    ],
    {},
    "layout \"one\": patterns.drawn: mine's moves[1].moves[0].by isn't a finite number at the point [0, 0.5] of its region; keep what it divides by away from 0 with largest, as stir does",
  );
  for (const by of [divide(1, 0), divide(1, multiply(0, start))])
    refused([push({ along: 0, by })], {}, /; keep what it divides by away/);
  for (const by of [
    multiply(1e200, 1e200),
    divide(multiply(1e200, 1e200, add(1, start)), 2),
  ])
    refused(
      [push({ along: 0, by })],
      {},
      /region; the numbers it is worked out from are too large$/,
    );
  refused(
    [use("comb", { spacing: subtract("far", 1) })],
    { far: 1 },
    'layout "one": patterns.drawn: mine\'s moves[0].settings.spacing must be above 0, not 0',
  );
});

test("small, thin and empty regions draw or draw nothing", () => {
  const mine = ownPerturbations(moquette);
  for (const name of [...Object.keys(mine), "curls", "drift"]) {
    const node = perturb(name, {}, dots);
    for (const size of [
      [1, 1],
      [4, 60],
      [90, 3],
    ])
      assert.ok(!/NaN|Infinity/.test(drawn(node, mine, size)), name);
    // blocks with no width or height
    assert.ok(drawn(subdivide({ depth: 2, ratio: 0 }, node), mine), name);
  }
});

/** how far reading a definition's moves is counted here, well before a drawing's own limit, which takes longer to reach */
const reading = (mine, node) => {
  let work = 0;
  moving(mine, [node], [100, 100], {
    count: (n) => {
      work += n;
      if (work > 2_000_000) throw new Error("counted");
    },
  });
};
const LIMIT = /^layout "one": bending passes the limit on work/;
test("a definition that makes a great many moves passes the limit on work, and doesn't hang", () => {
  // each uses the one before it twice
  const doubled = Object.fromEntries([
    ["d0", { settings: { far: 0 }, moves: [push({ along: 0, by: "far" })] }],
    ...Array.from({ length: 30 }, (_, i) => [
      `d${i + 1}`,
      {
        settings: { far: 0 },
        moves: [use(`d${i}`, { far: "far" }), use(`d${i}`, { far: "far" })],
      },
    ]),
  ]);
  assert.throws(() => drawn(perturb("d30", {}, dots), doubled), {
    message: LIMIT,
  });
  assert.throws(
    () => reading(doubled, { name: "d30", settings: { far: 0.0001 } }),
    { message: "counted" },
  );
  // each doubles the relief it hands on, which every point is taken through
  const relief = Object.fromEntries([
    ["d0", { settings: { far: 0 }, moves: [push({ along: 0, by: "far" })] }],
    ...Array.from({ length: 30 }, (_, i) => [
      `d${i + 1}`,
      {
        settings: { far: 0 },
        moves: [use(`d${i}`, { far: add("far", "far") })],
      },
    ]),
    ["mine", { moves: [use("d30", { far: distance([0.5, 0.5]) })] }],
  ]);
  assert.throws(() => reading(relief, { name: "mine" }), {
    message: "counted",
  });
});

test("moves at a great many cells pass the limit on work, whether or not they move anything", () => {
  const cells = (across, far) =>
    is([each({ across }, each({ across: 60 }, push({ along: 0, by: far })))]);
  for (const far of [0, 0.1])
    assert.throws(() => reading(cells(60, far), { name: "mine" }), {
      message: "counted",
    });
  assert.throws(() => drawn(perturb("mine", {}, dots), cells(500, 0.1)), {
    message:
      'layout "one": patterns.drawn: mine\'s moves[0]: a lattice would draw more than 20000 cells',
  });
});

test("a definition too deep, or that holds itself, is refused when the generator is made", () => {
  const refused = (perturbations, message) =>
    assert.throws(() => createGenerator(look(perturbations, dots)), {
      message,
    });
  const chain = Array.from({ length: 5000 }, (_, i) => [
    `d${i}`,
    { moves: [i ? use(`d${i - 1}`) : right] },
  ]);
  const deep =
    /^perturbations\.d\d+: uses others more than 32 deep, one inside another/;
  refused(Object.fromEntries(chain), deep);
  refused(Object.fromEntries(chain.reverse()), deep);
  let nested = 1;
  for (let i = 0; i < 100000; i++) nested = add(nested, 1);
  refused(
    by(nested),
    "perturbations.mine: is nested more than 64 deep; make it of others, with use",
  );
  // each half of it is one object
  let doubled = add(1, 1);
  for (let i = 0; i < 25; i++) doubled = add(doubled, doubled);
  refused(
    by(doubled),
    "perturbations.mine: holds more than 10000 lists and objects; make it of others, with use",
  );
  const round = add(1, 2);
  round.of.push(round);
  refused(by(round), "perturbations.mine: holds itself");
});

test("a point near a hole counts more the more edges its outline has, as it is measured against each", () => {
  const count = (shape, p) =>
    counted(
      moving({}, [{ name: "drop", settings: { shape, reach: 0.1 } }]).moves,
      p,
    );
  // one for finding that the hole reaches the point, and one for every five edges
  for (const [edges, work] of [
    [5, 1],
    [40, 8],
    [160, 32],
  ]) {
    assert.equal(count(`polygon(${edges})`, [50, 75]), 1 + work, edges);
    // it doesn't reach this one
    assert.equal(count(`polygon(${edges})`, [1, 1]), 1, edges);
  }
});

test("reading the library's perturbations counts nothing, and a point counts the moves made of it", () => {
  for (const name of NAMES)
    if (name !== "curls" && name !== "sprinkle")
      moving({}, [{ name }], undefined, {
        count: () => assert.fail(`${name} is counted`),
      });
  const count = (p, ...names) =>
    counted(
      moving(
        {},
        names.map((name) => ({ name })),
      ).moves,
      p,
    );
  for (const name of ["tine", "comb", "wave", "stir", "tilt"])
    assert.equal(count([50, 50], name), 1, name);
  assert.equal(count([50, 50], "stir", "comb"), 2);
  // each step of a flow counts as eight moves
  assert.equal(count([50, 50], "drift"), 64);
  // where a move reaches no farther than a circle, 1 for finding whether it reaches the point
  assert.equal(count([50, 50], "fisheye"), 2);
  assert.equal(count([1, 1], "fisheye"), 1);
  // the stirs of the cells round the point's own, not all of them
  assert.ok(count([50, 50], "curls") <= 1 + 9 + 2);
});

test("round a fill in a layout, a look's own perturbation bends the pattern as it does in the pattern", () => {
  const nonpareil = ownPerturbations(moquette).nonpareil,
    lenses = {
      settings: { far: null },
      moves: [
        each({ across: 3 }, use("fisheye", { strength: "far" })),
        use("last"),
      ],
    },
    last = { moves: [push({ along: 90, by: 0.02 })] };
  const { fill } = moquette,
    made = (layout, pattern) =>
      createGenerator({
        ...look({ nonpareil, lenses, last }, pattern),
        layouts: { one: layout },
      }),
    svg = (layout, pattern) => {
      const gen = made(layout, pattern);
      return gen.draw(gen.compose([{ id: "x" }]).collection[0], "one", {
        size: [90, 90],
        id: "d",
      }).svg;
    };
  for (const [name, settings] of [
    ["nonpareil", {}],
    ["lenses", { far: 0.5 }],
  ]) {
    const round = svg(perturb(name, settings, fill("primary")), dots);
    assert.equal(
      round,
      svg(fill("primary"), perturb(name, settings, dots)),
      name,
    );
    assert.notEqual(round, svg(fill("primary"), dots));
  }
  for (const [name, settings, message] of [
    ["lens", {}, /^layouts\.one\.name: "lens" is not a perturbation/],
    ["lenses", undefined, /^layouts\.one\.settings: "lenses" needs "far"/],
  ])
    assert.throws(() => made(perturb(name, settings, fill("primary")), dots), {
      message,
    });
});

test("each has more cells where the drawing goes on past its edges, and its own are as they were", () => {
  for (const [lattice, across] of [
    ["square", 3],
    ["brick", 4],
    ["hex", 3],
  ]) {
    const mine = is([
      each({ lattice, across }, push({ along: range(0, 360), by: 0.1 })),
    ]);
    const read = (past) =>
        moving(mine, [{ name: "mine" }], [100, 100], { past }),
      [own, open] = [null, [0, 0.9, 0.5, 0]].map(read);
    assert.ok(own.lattices && open.moves.length > own.moves.length);
    // all it said of itself, its random way along included, is said again, in the same order
    const rest = open.said.filter((one) => own.said.includes(one));
    assert.deepEqual(rest, own.said);
    assert.equal(new Set(open.said).size, open.moves.length);
  }
  // a cell out there that can't be worked out is left out; one of its own is refused
  const sized = (size) =>
    is([
      each(
        { across: 4 },
        swell({
          at: [0.5, 0.5],
          by: multiply(0.1, dome(distance([0.5, 0.5]), size)),
        }),
      ),
    ]);
  const narrowing = sized(moquette.step(1, -0.1)),
    count = (past) =>
      moving(narrowing, [{ name: "mine" }], [100, 100], { past }).moves.length;
  assert.equal(count([0, 0, 3, 0]), count([0, 0, 1.4, 0]));
  assert.throws(
    () => moving(sized(moquette.step(1, -0.4)), [{ name: "mine" }]),
    /reach must be above 0/,
  );
});

test("cells past the edge move what is brought in from there", () => {
  // of six rows of cells and those past them, only the second above the region moves anything
  const rows = Array.from({ length: 12 }, (_, i) => (i === 10 ? 0.3 : 0)),
    down = push({ along: 90, by: 0.6 });
  const [cells, plain] = [
    [
      each({ across: 4 }, push({ along: 0, by: cycleBy("row", ...rows) })),
      down,
    ],
    [down],
  ].map((moves) => drawn(perturb("mine", {}, dots), is(moves), [100, 100]));
  assert.notEqual(cells, plain);
});

test("folds are looked for only where a move reaches, and never in a flow", () => {
  const mine = is([
    each({ across: 3 }, use("fisheye", { strength: 2.5 })),
    use("drift"),
    use("curls"),
  ]);
  const { moves, folds } = moving(mine, [{ name: "mine" }]);
  assert.equal(folds.filter(Boolean).length, 25);
  assert.equal(folds.indexOf(false), 25);
  let work = 0;
  const box = [-0.3, -0.3, 1.3, 1.3],
    near = foldedSquares(moves[12], box, (n) => {
      work += n;
    }),
    all = foldedSquares((p) => moves[12](p), box);
  assert.ok(work > 0 && work < 20_000, `${work}`);
  let folded = 0;
  for (let x = -0.29; x < 1.3; x += 0.013)
    for (let y = -0.29; y < 1.3; y += 0.013) {
      assert.equal(near([x, y]), all([x, y]));
      if (all([x, y])) folded++;
    }
  assert.ok(folded > 0);
});

test("a move is made only where it reaches, and every point goes where making every move takes it", () => {
  const inner = distance([0.5, 0.5]);
  const mine = {
    // circles of many sizes, moves that reach everywhere between them, and a flow that ends at a circle
    mixed: {
      settings: { far: 0.2 },
      moves: [
        each(
          { across: 5 },
          push({
            along: range(0, 360),
            by: multiply(range(0.1, 2), dome(inner, range(0.2, 3))),
          }),
        ),
        use("wave"),
        each(
          { lattice: "hex", across: 4 },
          use("lump", { far: multiply("far", dome(inner, 0.8)) }),
          twist({
            at: [0.5, 0.5],
            by: multiply(90, dome(distance([0.4, 0.5], 0.3), 0.2)),
          }),
        ),
        flow({ by: multiply(0.05, dome(inner, 0.4)) }),
        use("curls"),
      ],
    },
    lump: {
      settings: { far: 0 },
      moves: [swell({ at: [0.5, 0.5], by: "far" })],
    },
  };
  for (const [w, h] of [
    [100, 100],
    [300, 20],
  ]) {
    const { moves } = moving(mine, [{ name: "mixed" }], [w, h]),
      frame = frameOf({ w, h, m: [1, 0, 0, 1, 0, 0] }),
      every = moves.map((move) => (p) => move(p));
    assert.ok(moves.filter((move) => move.within).length > 50);
    let work = 0;
    const near = movePoint(frame, moves, {
        count: (n) => {
          work += n;
        },
      }),
      all = movePoint(frame, every);
    for (let i = 0; i < 500; i++) {
      const p = [(i * 0.6180339887 * w * 1.4) % (w * 1.4), (i * h * 1.4) / 500];
      const from = [p[0] - w * 0.2, p[1] - h * 0.2];
      assert.deepEqual(near(from), all(from));
    }
    assert.ok(work < (500 * moves.length) / 2);
  }
});

test("a point where an amount is 0 is left as it is", () => {
  const nothing = multiply(1, dome(distance([0.5, 0.5]), 0.1));
  for (const move of [
    push({ along: 33, by: nothing }),
    swell({ at: [0.3, 0.7], by: nothing }),
    twist({ at: [0.3, 0.7], by: nothing }),
  ]) {
    const [only] = made([move]).moves;
    for (const p of [
      [0.1, 0.7],
      [1 / 3, 0.123456789],
    ])
      assert.equal(only(p), p);
  }
});

/** what a grid gives from a point, in order, and how many looks it took */
const found = (grid, x, y) => {
  const places = [];
  grid.start(x, y);
  for (let n = grid.next(); n >= 0; n = grid.next()) places.push(n);
  return { places, looked: grid.looked() };
};
/** boxes with their corners at random places */
const scattered = (count, size, w = 10, h = 10) => {
  let n = 1;
  const next = () => {
    n = (n * 48271) % 2147483647;
    return n / 2147483647;
  };
  return Array.from({ length: count }, (_, i) => {
    const [x, y] = [next() * w, next() * h];
    return [x, y, x + size(i) * next(), y + size(i) * next()];
  });
};

test("a grid of boxes finds every box a point is in, in order, however the boxes lie", () => {
  for (const boxes of [
    scattered(1, () => 1),
    scattered(200, () => 1),
    scattered(300, (i) => (i % 10 ? 0.01 : 10)),
    scattered(100, () => 0.5, 1000, 1),
    scattered(50, () => 0),
    scattered(60, (i) => 5 ** -(i % 20)),
    [...scattered(20, () => 0.01), [900000, 0, 900001, 1]],
  ]) {
    const grid = gridOf(boxes);
    const points = boxes.flatMap(([x0, y0, x1, y1]) => [
      [x0, y0],
      [x1, y1],
      [(x0 + x1) / 2, y0],
      [x0 - 3, y1 + 2],
    ]);
    const holding = ([x, y], from = 0) =>
      boxes.flatMap(([x0, y0, x1, y1], i) =>
        i >= from && x >= x0 && x <= x1 && y >= y0 && y <= y1 ? [i] : [],
      );
    points.forEach((p, k) => {
      const { places } = found(grid, ...p);
      assert.deepEqual(
        places,
        [...new Set(places)].sort((a, b) => a - b),
      );
      for (const i of holding(p)) assert.ok(places.includes(i));
      // moved on the way, it goes on from there with those after the last
      const to = points[(k * 7 + 3) % points.length];
      grid.start(...p);
      const last = grid.next();
      grid.move(...to);
      const rest = [];
      for (let n = grid.next(); n >= 0; n = grid.next()) rest.push(n);
      assert.ok(rest.every((n, i) => n > (i ? rest[i - 1] : last)));
      for (const i of holding(to, last + 1)) assert.ok(rest.includes(i));
    });
  }
});

test("a few very large boxes, or one far off, don't bring a point the small ones far from it", () => {
  const small = scattered(5000, () => 0.05);
  for (const others of [
    [[-50, -50, 60, 60]],
    [[1e5, 1e5, 1e5 + 1, 1e5 + 1]],
    scattered(30, () => 8),
  ]) {
    const grid = gridOf([...small, ...others]);
    for (const [x, y] of small.slice(0, 200))
      assert.ok(found(grid, x, y).looked < 250);
  }
});

test("the looks for the moves that reach a point count too", () => {
  // circles that overlap everywhere, and hold the point in none: it is in a corner of their boxes
  const near = Array.from({ length: 640 }, () =>
    Object.assign((p) => p, { work: 1, within: { x: 0, y: 0, r: 1 } }),
  );
  const work = counted(near, [99, 99]);
  assert.ok(work >= 1 + 640 / 16 && work < 60, `${work}`);
});

test("cells moved very far are compared, not counted to", () => {
  const far = perturb("fisheye", { strength: 1e17 }, dots);
  for (const pattern of [far, perturb("comb", {}, far)])
    assert.ok(!/NaN|Infinity/.test(drawn(pattern)));
});
test("teeth far from their line are drawn, not counted to", () => {
  const far = [
    [push({ along: 0, by: 1e17 }), use("comb")],
    [use("comb", { spacing: 1e-17, reach: 1 })],
    [push({ along: 0, by: 1e300 }), use("comb", { spacing: 1e-300 })],
  ];
  for (const moves of far)
    for (const move of made(moves).moves)
      assert.ok(move([0.3, 0.4]).every(Number.isFinite));
  // every tooth added up counts as a sum, so many of them count more
  let nested = beside(0, [0.5, 0.5]);
  for (let i = 0; i < 15; i++)
    nested = teeth(nested, { spacing: 0.2, reach: 0.05 });
  const count = (by) => counted(made([flow({ by })]).moves, [50, 50]);
  assert.equal(count(teeth(beside(0, [0, 0]), { spacing: 1, reach: 1 })), 64);
  assert.ok(count(nested) >= 12 * 64);
});

test("an outline is followed closely enough for what a cell's moves vary over", () => {
  const { finest } = made([each({ across: 4 }, use("wave", { length: 0.2 }))]);
  assert.ok(Math.abs(finest - 0.05) < 1e-12);
  assert.equal(made([twist({ at: [0, 0], by: 1 })]).finest, Infinity);
});
