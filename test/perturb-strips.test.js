// `perturb` in a strip: how much work the longest and thinnest that are bent take, and those too thin to bend. The work is
// counted, not timed. The drawings are many and large, so each test draws few.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ground,
  layers,
  PATTERNS,
  perturb,
  repeat,
  row,
  shape,
} from "../src/index.js";
import { PATTERN_SHAPES } from "../src/catalogue.js";
import { fit, flows, paint, region } from "../src/patterns.js";
import { NAMES } from "./perturb-cases.js";

const colours = {
  base: "#1d2a6b",
  a: "#ff9f1c",
  b: "#f2ee6a",
  c: "#e0368a",
  contrast: "#8fd3c8",
  ink: "#000000",
};
const LIMIT = 40_000_000;
/** every built-in pattern, an open one with the motif that takes the most */
const patterns = JSON.parse(
  JSON.stringify(PATTERNS).replaceAll('"$motif"', '"square"'),
);
/** strips and rings are cut 8 units thick or more: wide enough for that in a region 7 across */
const wide = { slices: { spacing: 1.2 }, rings: { spacing: 1.2 } };
/** a pattern in a region, and the work its bends took */
const drawn = (pattern, w, h) => {
  const budget = { n: 0 };
  const svg = paint(fit(pattern, w, h), region(0, 0, w, h), {
    colours,
    seed: "s",
    id: "r",
    patterns,
    shapes: PATTERN_SHAPES,
    budget,
  });
  return { svg, work: budget.work ?? 0 };
};

// those that take the longest to bend by are drawn in shorter strips below
const LONGEST = ["curls", "drift", "sprinkle"];
const isShortened = (name, w, h) =>
  LONGEST.includes(name) || (name === "tilt" && w > h);
for (const name of NAMES)
  for (const [w, h] of [
    [8, 1200],
    [1200, 8],
  ].filter(([w, h]) => !isShortened(name, w, h)))
    for (const [key, pattern] of Object.entries(patterns))
      test(`${name} of ${key} at ${w} × ${h} is bent within the limit on work`, () => {
        const { work } = drawn(perturb(name, wide[name], pattern), w, h);
        assert.ok(work > 0 && work <= LIMIT, `${work}`);
      });

// a strip a quarter as long takes about a quarter of the work, but for curls of the patterns here, whose work grows faster than
// a wide strip's length: how many times the shorter strip's work the whole's is, rounded up
const TIMES = { seigaiha: 14, "rosette-12": 6 };
for (const [name, w, h] of [
  ["sprinkle", 8, 1200],
  ["sprinkle", 1200, 8],
  ["drift", 1200, 8],
  ["curls", 1200, 8],
  ["curls", 600, 20],
])
  for (const [key, pattern] of Object.entries(patterns))
    test(`${name} of ${key} at ${w} × ${h} is bent within the limit on work`, () => {
      const { work } = drawn(
        perturb(name, {}, pattern),
        ...(w > h ? [w / 4, h] : [w, h / 4]),
      );
      const times = (name === "curls" && w === 1200 && TIMES[key]) || 4;
      assert.ok(work > 0 && times * work <= LIMIT, `${work}`);
    });

// a tilt's work grows faster than a wide strip's length, and at most with its square: one half as long takes a quarter of the
// work or more, so four times its work is never under the whole's
for (const [key, pattern] of Object.entries(patterns))
  test(`tilt of ${key} at 1200 × 8 is bent within the limit on work`, () => {
    const { work } = drawn(perturb("tilt", {}, pattern), 600, 8);
    assert.ok(work > 0 && 4 * work <= LIMIT, `${work}`);
  });

const dots = layers(
  ground("base"),
  repeat({ across: 4 }, shape("circle", { size: 0.7, colour: "a" })),
);

for (const [key, pattern] of Object.entries(patterns))
  if (flows(pattern))
    test(`${key} in a strip under 8 units thick is drawn unbent`, () => {
      for (const [w, h] of [
        [7.9, 400],
        [400, 7.9],
      ]) {
        const { svg } = drawn(pattern, w, h);
        for (const name of NAMES)
          assert.deepEqual(drawn(perturb(name, wide[name], pattern), w, h), {
            svg,
            work: 0,
          });
      }
    });

for (const name of NAMES)
  test(`only a strip is left unbent by ${name}: as thin a region no longer than 5:1, and the cells of one, are bent`, () => {
    const bent = perturb(name, wide[name], dots);
    for (const [pattern, w, h] of [
      [bent, 7, 35],
      [bent, 35, 7],
      // a pattern that doesn't repeat is tiled in squares, and a lattice's cells are regions of their own
      [perturb(name, wide[name], PATTERNS.disc), 7, 40],
      [repeat({ across: 1 }, bent), 7, 40],
    ])
      assert.ok(drawn(pattern, w, h).work > 0, `${w} × ${h}`);
    // in a layer beside others, or round another, it is the strip's own
    for (const [pattern, child] of [
      [layers(ground("b"), bent), layers(ground("b"), dots)],
      [perturb("comb", {}, bent), dots],
    ])
      assert.deepEqual(drawn(pattern, 7, 40), drawn(child, 7, 40), name);
  });

test("long thin cells are bent, in a strip or not", () => {
  const cells = row(
    { size: 0.1 },
    perturb("comb", {}, shape("circle", { colour: "a" })),
  );
  for (const h of [35, 40]) assert.ok(drawn(cells, 7, h).work > 0, `${h}`);
});

test("a thin strip draws, however long", () => {
  for (const [name, key] of [
    ["tilt", "seigaiha"],
    ["comb", "rosette-12"],
  ])
    assert.equal(
      drawn(perturb(name, {}, patterns[key]), 600, 1).svg,
      drawn(patterns[key], 600, 1).svg,
    );
});
