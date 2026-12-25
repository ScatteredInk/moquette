// Bends that lay a drawing over itself: no hole opens where shapes of one colour share a path, and what is left unsaid to
// keep the drawing small doesn't show there.
import assert from "node:assert/strict";
import { test } from "node:test";
import { patternNamed } from "../src/catalogue.js";
import * as moquette from "../src/index.js";
import { pixelRows } from "./pixel.js";
import {
  changed,
  drawn,
  keepingLast,
  NONE,
  SIZE,
  svgOf,
} from "./small-cases.js";

const {
  beside,
  distance,
  dome,
  multiply,
  PATTERNS,
  perturb,
  ramp,
  repeat,
  shape,
  toPng,
} = moquette;

const RIGHT = beside(270, [0, 0]),
  BELOW = beside(0, [0, 0]);
/** each a bend that folds, round what it is given */
const FOLDS = {
  "a comb weaker the farther down": (x) =>
    perturb("comb", { strength: multiply(0.5, ramp(BELOW, 0.8, 0.2)) }, x),
  "a comb that stops short": (x) =>
    perturb("comb", { strength: multiply(1, ramp(BELOW, 0.6, 0.3)) }, x),
  "a wave in one place": (x) =>
    perturb(
      "wave",
      { strength: multiply(0.3, dome(distance([0.6, 0.4]), 0.35)) },
      x,
    ),
  "a stir on one side": (x) =>
    perturb("stir", { strength: multiply(400, ramp(RIGHT, 0.35, 0.9)) }, x),
  "a strong fisheye": (x) => perturb("fisheye", { strength: 2.5 }, x),
  "a fold, stirred": (x) =>
    perturb(
      "stir",
      {},
      perturb("comb", { strength: multiply(0.5, ramp(BELOW, 0.8, 0.2)) }, x),
    ),
};
const pixelsOf = async (body, crisp, zoom) =>
  Uint8Array.from(
    Buffer.concat(
      pixelRows(await toPng(svgOf(body, crisp), { width: SIZE * zoom })),
    ),
  );

// shapes of one colour with gaps between them, so that where a fold lays one over another nothing else covers the place
const SHEETS = {
  squares: repeat({ across: 6 }, shape("square", { size: 0.7, colour: "a" })),
  discs: repeat(
    { lattice: "brick", across: 5 },
    shape("circle", { colour: "a" }),
  ),
};
for (const [name, bend] of Object.entries(FOLDS))
  for (const [kind, sheet] of Object.entries(SHEETS))
    test(`a fold opens no hole: ${kind}, ${name}`, async () => {
      const [apart, small] = await Promise.all(
        [NONE, []].map((leftOut) =>
          pixelsOf(drawn(bend(sheet), { leftOut }), false, 2),
        ),
      );
      // the page has far more blue in it than the shapes: one covered with each in a path of its own is still covered
      let open = 0;
      for (let i = 2; i < small.length; i += 4)
        if (apart[i] < 70 && small[i] > 160) open++;
      assert.equal(open, 0);
    });

// the second takes the paths the first bent, as bending takes most of the time, and is written the same with them
const bodiesOf = keepingLast((bent) => {
  const kept = new Map();
  return [NONE, []].map((leftOut) => drawn(bent, { leftOut, kept }));
});
const DRAWINGS = {
  seigaiha: PATTERNS.seigaiha,
  carpet: PATTERNS.carpet,
  asanoha: PATTERNS.asanoha,
  "rosette-12": PATTERNS["rosette-12"],
  truchet: patternNamed("truchet"),
  scales: patternNamed("scales"),
};
/**
 * How many squares of 2 by 2 pixels a drawing kept small changes with its edges smoothed, where that is any. They are the tips
 * of slits and lines a pixel or two wide, where an edge smoothed twice over is smoothed once, as two shapes share a path or
 * one that was hidden is left out. So 3 by 3 change in one drawing only, and with no edge smoothed nothing does
 */
const TIPS = {
  "a comb weaker the farther down": { carpet: 26, "rosette-12": 61 },
  "a comb that stops short": { carpet: 17, "rosette-12": 152 },
  "a wave in one place": { "rosette-12": 7 },
  "a stir on one side": { carpet: 2, asanoha: 1, "rosette-12": 4 },
  "a strong fisheye": { "rosette-12": 1 },
  "a fold, stirred": { carpet: 3, asanoha: 7, "rosette-12": 64 },
};
/** squares of 3 by 3 that change: where two slits thinner than a pixel meet, and none at twice the size */
const MEETING = { "a comb that stops short": { "rosette-12": 4 } };
for (const [name, bend] of Object.entries(FOLDS))
  for (const [key, pattern] of Object.entries(DRAWINGS)) {
    // drawn in one test and compared in the next two, so that none takes long
    const bent = bend(pattern),
      bodies = () => bodiesOf(bent),
      compared = (crisp) =>
        Promise.all(bodies().map((body) => pixelsOf(body, crisp, 3)));
    test(`a folded drawing is kept small: ${key}, ${name}`, () => {
      const [whole, small] = bodies();
      assert.ok(small.length < whole.length);
    });
    test(`a folded drawing kept small is the picture drawn without, no edge smoothed: ${key}, ${name}`, async () => {
      const [p, q] = await compared(true);
      assert.equal(changed(p, q, SIZE * 3), 0);
    });
    test(`a folded drawing kept small is the picture drawn without, its edges smoothed: ${key}, ${name}`, async () => {
      const [p, q] = await compared(false);
      assert.ok(changed(p, q, SIZE * 3, 3) <= (MEETING[name]?.[key] ?? 0));
      const squares = changed(p, q, SIZE * 3),
        most = TIPS[name][key] ?? 0;
      assert.ok(squares <= most, `changes ${squares}, over ${most}`);
    });
  }
