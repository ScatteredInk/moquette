import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { largestInside } from "../src/contain.js";
import { SHAPES, shapeCommands } from "../src/geometry.js";
import { checkBuiltShapes, shapesFor } from "../src/shapes.js";
import { booleanOp, edgesOf, centresOf } from "../src/outline.js";

// The largest rectangle inside an outline: against a dense sample of the outline, and pinned, so that Node, Bun and Deno,
// which all run this file, agree to the last bit
const built = {
  sun: {
    parts: [
      { shape: "star(18,7)", size: 0.98 },
      { shape: "circle", size: 0.82 },
    ],
  },
  bitten: {
    parts: [
      { shape: "circle", size: 0.96 },
      { shape: "circle", at: [0.87, 0.14], size: 0.38, cut: true },
    ],
  },
  ring: {
    parts: [{ shape: "circle" }, { shape: "circle", size: 0.5, cut: true }],
  },
  // twelve teeth, each as good a place as the next
  comb: {
    parts: Array.from({ length: 12 }, (_, i) => ({
      shape: "square",
      at: [(i + 0.5) / 12, 0.5],
      size: [1 / 24, 1],
    })),
  },
  empty: { parts: [{ shape: "circle" }, { shape: "circle", cut: true }] },
};
const plain = {
  // two overlapping bars: the edges of each inside the other are no edges of the shape
  cross: [
    ["M", -0.5, -0.1],
    ["L", 0.5, -0.1],
    ["L", 0.5, 0.1],
    ["L", -0.5, 0.1],
    ["Z"],
    ["M", -0.1, -0.5],
    ["L", 0.1, -0.5],
    ["L", 0.1, 0.5],
    ["L", -0.1, 0.5],
    ["Z"],
  ],
  // beyond the unit box
  wide: [["M", -1, -0.5], ["L", 1, -0.5], ["L", 1, 0.5], ["L", -1, 0.5], ["Z"]],
};
const shapes = shapesFor(plain, built, checkBuiltShapes(built, plain), 1, {});
const commands = (name) => shapeCommands(name, shapes);
const RATIOS = [
  [1, 1],
  [3, 2],
  [2, 3],
  [2088, 1920],
];
const NAMES = [...Object.keys(SHAPES), "star(5,2)", "sun", "bitten", "ring"];

// points along the outline of the shape's area, close together, and whether a point is inside it
const sampled = (cmds) => {
  const edges = booleanOp(
    edgesOf(cmds, cmds.centres ?? centresOf(cmds)),
    [],
    (x) => x,
  );
  return edges.map(({ a, b, arc }) =>
    Array.from({ length: 151 }, (_, i) => {
      const x = a[0] + ((b[0] - a[0]) * i) / 150,
        y = a[1] + ((b[1] - a[1]) * i) / 150;
      if (!arc) return [x, y];
      const l = Math.hypot(x - arc.cx, y - arc.cy) / arc.r;
      return [arc.cx + (x - arc.cx) / l, arc.cy + (y - arc.cy) / l];
    }),
  );
};
const insideOf = (runs, x, y) => {
  let turns = 0;
  for (const run of runs)
    for (let i = 1; i < run.length; i++) {
      const [p, q] = [run[i - 1], run[i]];
      if (
        p[1] <= y !== q[1] <= y &&
        p[0] + ((y - p[1]) * (q[0] - p[0])) / (q[1] - p[1]) > x
      )
        turns += q[1] > p[1] ? 1 : -1;
    }
  return turns !== 0;
};

test("no edge enters the rectangle, and no place on a grid holds one larger by more than the allowance", () => {
  for (const name of NAMES) {
    const runs = sampled(commands(name)),
      points = runs.flat();
    for (const [W, H] of RATIOS.slice(0, 2)) {
      const at = `${name} ${W}:${H}`,
        found = largestInside(commands(name), W, H);
      const [x, y, w, h] = found;
      assert.ok(Math.abs(w / h - W / H) < 1e-9, at);
      assert.ok(insideOf(runs, x + w / 2, y + h / 2), at);
      for (const [px, py] of points)
        assert.ok(
          px < x + 1e-5 ||
            px > x + w - 1e-5 ||
            py < y + 1e-5 ||
            py > y + h - 1e-5,
          `${at}: (${px}, ${py}) is inside ${found}`,
        );
      // the largest about each place of a grid, by the points sampled, which overstates it a little
      let best = 0;
      const a = W / Math.max(W, H) / 2,
        b = H / Math.max(W, H) / 2;
      for (let i = -16; i <= 16; i++)
        for (let j = -16; j <= 16; j++) {
          let reach = Infinity;
          for (const [px, py] of points) {
            const d = Math.max(
              Math.abs(px - i / 32) / a,
              Math.abs(py - j / 32) / b,
            );
            if (d < reach) reach = d;
            if (reach <= best) break;
          }
          if (reach > best && insideOf(runs, i / 32, j / 32)) best = reach;
        }
      const middle = Math.abs(x + w / 2) < 1e-9 && Math.abs(y + h / 2) < 1e-9;
      assert.ok(
        Math.max(w, h) >= best * (middle ? 0.99 : 0.999) - 0.007,
        `${at}: ${Math.max(w, h)} against ${best}`,
      );
    }
  }
});

test("a rectangle is centred on the outline's box when one there is within 1% of the largest, else moved", () => {
  const centre = (name, W, H) => {
    const [x, y, w, h] = largestInside(commands(name), W, H);
    return [x + w / 2, y + h / 2];
  };
  for (const [W, H] of RATIOS) {
    for (const name of ["square", "circle", "diamond", "hexagon", "sun"]) {
      const c = centre(name, W, H);
      assert.ok(Math.hypot(...c) < 1e-6, `${name} ${W}:${H} ${c}`);
    }
    // away from the bite, at the top right
    const [x, y] = centre("bitten", W, H);
    assert.ok(x <= 0 && y >= 0 && y - x > 0.05, `bitten ${W}:${H} ${x} ${y}`);
  }
  // in the corner of a half square, whose box's centre is on its edge: half its side
  const [x, y, w] = largestInside(commands("half"), 1, 1);
  assert.ok(Math.abs(x + 0.5) < 1e-3 && Math.abs(y + 0.5) < 1e-3, `${x} ${y}`);
  assert.ok(w > 0.4995 && w <= 0.5, `${w}`);
});

test("overlapping pieces are one area; a shape beyond the unit box is used whole; a hole is left out", () => {
  const near = (got, want) =>
    got.forEach((n, i) => {
      assert.ok(Math.abs(n - want[i]) < 1e-9, `${got}`);
    });
  near(largestInside(commands("cross"), 5, 1), [-0.5, -0.1, 1, 0.2]);
  near(largestInside(commands("wide"), 2, 1), [-1, -0.5, 2, 1]);
  const [x, y, w, h] = largestInside(commands("ring"), 1, 1);
  const far = Math.hypot(Math.max(x, -x - w, 0), Math.max(y, -y - h, 0));
  assert.ok(far >= 0.25 - 1e-5, `${far}`);
});

test("an empty outline, and one no rectangle of the proportions fits, give none; the search ends on many equal places", () => {
  assert.equal(largestInside(commands("empty"), 1, 1), null);
  assert.equal(largestInside([["M", 0, 0], ["L", 1, 0], ["Z"]], 1, 1), null);
  const [, , w, h] = largestInside(commands("comb"), 1, 3);
  assert.ok(w > 0.99 / 24 && w <= 1 / 24 && Math.abs(h - 3 * w) < 1e-9, `${w}`);
});

test("the rectangle is the same in every engine", () => {
  const found = {};
  for (const name of [...NAMES, "comb"])
    for (const [W, H] of RATIOS)
      found[`${name} ${W}:${H}`] = largestInside(commands(name), W, H);
  assert.deepEqual(
    found,
    JSON.parse(
      readFileSync(new URL("fixtures/contain.json", import.meta.url), "utf8"),
    ),
  );
});
