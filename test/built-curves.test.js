import { test } from "node:test";
import assert from "node:assert/strict";
import { largestInside } from "../src/contain.js";
import { cubicOf } from "../src/geometry.js";
import { checkBuiltShapes, placeShape, shapesFor } from "../src/shapes.js";

// Curves in built shapes: joined, cut and clipped to the box as lines and arcs are, and curves still in the outline
const PETAL = [
  ["M", 0.05, 0],
  ["C", 0.05, -0.12, 0.155, -0.17, 0.155, -0.3],
  ["C", 0.155, -0.41, 0.086, -0.5, 0, -0.5],
  ["C", -0.086, -0.5, -0.155, -0.41, -0.155, -0.3],
  ["C", -0.155, -0.17, -0.05, -0.12, -0.05, 0],
  ["Z"],
];
// a square of 0.8 in two pieces that meet along an S, the right one wound either way
const LEFT = [
  ["M", -0.4, -0.4],
  ["L", 0, -0.4],
  ["C", 0.2, -0.2, -0.2, 0.2, 0, 0.4],
  ["L", -0.4, 0.4],
  ["Z"],
];
const RIGHT = [
  ["M", 0.4, -0.4],
  ["L", 0.4, 0.4],
  ["L", 0, 0.4],
  ["C", -0.2, 0.2, 0.2, -0.2, 0, -0.4],
  ["Z"],
];
const RIGHT_BACK = [
  ["M", 0, -0.4],
  ["C", 0.2, -0.2, -0.2, 0.2, 0, 0.4],
  ["L", 0.4, 0.4],
  ["L", 0.4, -0.4],
  ["Z"],
];
// a circle of 0.5 as four curves, which run within 0.0002 of it
const K = 0.138071;
const ROUND = [
  ["M", 0, -0.25],
  ["C", K, -0.25, 0.25, -K, 0.25, 0],
  ["C", 0.25, K, K, 0.25, 0, 0.25],
  ["C", -K, 0.25, -0.25, K, -0.25, 0],
  ["C", -0.25, -K, -K, -0.25, 0, -0.25],
  ["Z"],
];
const HILL = [["M", -0.4, 0.3], ["Q", 0, -0.9, 0.4, 0.3], ["Z"]];
const plain = {
  petal: PETAL,
  left: LEFT,
  right: RIGHT,
  "right-back": RIGHT_BACK,
  round: ROUND,
  hill: HILL,
};
/** the outline of the last of some built shapes, in the unit box, as path commands */
const build = (built, shapes = plain) =>
  shapesFor(shapes, built, checkBuiltShapes(built, shapes), 1, {})[
    Object.keys(built).at(-1)
  ];
const joined = (...parts) => [...build({ x: { parts } })];
const ops = (cmds) => cmds.map((c) => c[0]).join("");

/* curves measured, without the working under test */
const at = (c, t) => {
  const u = 1 - t;
  return [0, 1].map(
    (o) =>
      u * u * u * c[o] +
      3 * u * u * t * c[o + 2] +
      3 * u * t * t * c[o + 4] +
      t * t * t * c[o + 6],
  );
};
const along = (c, n) => Array.from({ length: n + 1 }, (_, i) => at(c, i / n));
// each command's points: a curve as a cubic's four, a line as two; closing lines are left out
const pieces = (cmds) => {
  let from = null;
  return cmds.flatMap((c) => {
    if (c[0] === "Z") return [];
    const start = from;
    from = c.slice(-2);
    if (c[0] === "M") return [];
    return [c[0] === "L" ? [...start, ...from] : cubicOf(...start, c)];
  });
};
const curvesOf = (cmds) => pieces(cmds).filter((p) => p.length === 8);
const distance = ([x, y], line) => {
  let least = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1],
      dx = line[i][0] - ax,
      dy = line[i][1] - ay,
      l2 = dx * dx + dy * dy,
      t = l2 ? ((x - ax) * dx + (y - ay) * dy) / l2 : 0,
      k = Math.min(1, Math.max(0, t));
    least = Math.min(least, (ax + k * dx - x) ** 2 + (ay + k * dy - y) ** 2);
  }
  return Math.sqrt(least);
};
// the area commands enclose, holes taken off, and the length of their outline
const measure = (cmds) => {
  let area = 0,
    length = 0,
    start = null,
    from = null;
  const to = (p) => {
    area += (from[0] * p[1] - p[0] * from[1]) / 2;
    length += Math.hypot(p[0] - from[0], p[1] - from[1]);
    from = p;
  };
  for (const c of cmds)
    if (c[0] === "M") start = from = c.slice(1);
    else if (c[0] === "Z") to(start);
    else if (c[0] === "L") to(c.slice(1));
    else for (const p of along(cubicOf(...from, c), 60).slice(1)) to(p);
  return { area, length };
};

/* random shapes, the same in every engine */
const randomly = (seed) => {
  let s = seed;
  return (low, high) => {
    s = (s * 48271) % 2147483647;
    return Math.round((low + ((high - low) * s) / 2147483647) * 1e6) / 1e6;
  };
};
// a closed outline of a few curves of each kind, round the centre
const blob = (n, reach, random) => {
  const points = Array.from({ length: n }, (_, i) => {
    const a = (2 * Math.PI * i) / n,
      r = reach * random(0.45, 1);
    return {
      r: [r * Math.cos(a), r * Math.sin(a)],
      t: [-Math.sin(a), Math.cos(a)],
    };
  });
  const round = (x) => Math.round(x * 1e6) / 1e6;
  const pulled = (p, by) =>
    [0, 1].map((o) => round(p.r[o] + (p.t[o] * by * reach) / n));
  return [
    ["M", ...points[0].r.map(round)],
    ...points.map((p, i) => {
      const q = points[(i + 1) % n],
        end = q.r.map(round);
      return i % 3 === 2
        ? ["Q", ...pulled(p, random(1, 4)), ...end]
        : [
            "C",
            ...pulled(p, random(0.8, 2.4)),
            ...pulled(q, -random(0.8, 2.4)),
            ...end,
          ];
    }),
    ["Z"],
  ];
};
// an S whose points are pulled to six times the box, crossed by itself and by the rest
const WILD = [
  ["M", -0.5, 0],
  ["C", -0.5, -3, 0.5, 3, 0.5, 0],
  ["C", 0.5, 2, -0.5, -2, -0.5, 0],
  ["Z"],
];
const randomShape = (seed, size) => {
  const random = randomly(seed),
    place = () => [
      random(0.5 - 0.2 * size, 0.5 + 0.2 * size),
      random(0.5 - 0.2 * size, 0.5 + 0.2 * size),
    ],
    pair = () => [size * random(0.5, 1.1), size * random(0.5, 1.1)];
  return {
    shapes: {
      a: blob(3 + (seed % 5), 0.4, random),
      b: blob(3 + (seed % 4), 0.4, random),
      c: blob(4, 0.25, random),
      wild: WILD,
    },
    parts: [
      { shape: "a", size },
      { shape: "b", at: place(), rotate: random(0, 360), size: pair() },
      { shape: "wild", at: place(), rotate: random(0, 90), size: size / 3 },
      { shape: "c", at: place(), size, cut: true },
    ],
  };
};

test("a curve nothing crosses is written as the look gives it, a quadratic one as a cubic", () => {
  // the outline starts from its leftmost point that ends a command, here within a curve of the petal
  const parts = [{ shape: "petal", at: [0.5, 0.7] }];
  assert.deepEqual(joined(...parts), [
    ["M", -0.155, -0.1],
    ["C", -0.155, -0.21, -0.086, -0.3, 0, -0.3],
    ["C", 0.086, -0.3, 0.155, -0.21, 0.155, -0.1],
    ["C", 0.155, 0.03, 0.05, 0.08, 0.05, 0.2],
    ["L", -0.05, 0.2],
    ["C", -0.05, 0.08, -0.155, 0.03, -0.155, -0.1],
    ["Z"],
  ]);
  assert.deepEqual(joined({ shape: "hill" }), [
    ["M", -0.4, 0.3],
    ["C", -0.133333, -0.5, 0.133333, -0.5, 0.4, 0.3],
    ["Z"],
  ]);
  // a curve whose leftmost point is on its way is not written in two
  const drop = [["M", 0.2, 0], ["C", -0.6, -0.5, -0.6, 0.5, 0.2, 0], ["Z"]];
  assert.deepEqual(
    [...build({ x: { parts: [{ shape: "drop" }] } }, { drop })],
    [["M", 0.2, 0], ["C", -0.6, 0.5, -0.6, -0.5, 0.2, 0], ["Z"]],
  );
});

test("parts that share a curved edge join without a seam, whichever way they are wound, and cut without a sliver", () => {
  const whole = [
    ["M", -0.4, -0.4],
    ["L", 0.4, -0.4],
    ["L", 0.4, 0.4],
    ["L", -0.4, 0.4],
    ["Z"],
  ];
  for (const right of ["right", "right-back"]) {
    assert.deepEqual(joined({ shape: "left" }, { shape: right }), whole);
    assert.deepEqual(joined({ shape: right }, { shape: "left" }), whole);
    assert.deepEqual(
      joined(
        { shape: "square", size: 0.8 },
        { shape: "left", cut: true },
        { shape: right, cut: true },
      ),
      [],
    );
    // turned together, by an angle whose sine rounds
    const turned = joined(
      { shape: "left", rotate: 33, size: 0.7 },
      { shape: right, rotate: 33, size: 0.7 },
    );
    assert.equal(ops(turned).replace(/L/g, ""), "MZ", JSON.stringify(turned));
  }
  // cut from the square, one half leaves the other
  assert.deepEqual(
    joined({ shape: "square", size: 0.8 }, { shape: "left", cut: true }),
    joined({ shape: "right" }),
  );
  // a shape on itself is itself
  assert.deepEqual(
    joined({ shape: "petal" }, { shape: "petal" }),
    joined({ shape: "petal" }),
  );
});

test("random pairs that share a curved edge leave no seam, placed alike and nested", () => {
  const tidy = (random, low, high) => Math.round(random(low, high) * 100) / 100;
  for (let seed = 1; seed <= 600; seed++) {
    const random = randomly(seed * 7919),
      x = () => tidy(random, -0.3, 0.3),
      y = () => tidy(random, -0.3, 0.3);
    const top = [x(), -0.3],
      foot = [x(), 0.3],
      p = [x(), y()],
      q = [x(), y()];
    // a quadratic curve for every third pair
    const [down, up] =
      seed % 3
        ? [
            ["C", ...p, ...q, ...foot],
            ["C", ...q, ...p, ...top],
          ]
        : [
            ["Q", ...p, ...foot],
            ["Q", ...p, ...top],
          ];
    const shapes = {
      left: [["M", ...top], down, ["L", -0.45, 0.3], ["L", -0.45, -0.3], ["Z"]],
      right: [["M", ...foot], up, ["L", 0.45, -0.3], ["L", 0.45, 0.3], ["Z"]],
    };
    for (const placed of [
      {},
      { size: [0.9, 0.7], at: [0.45, 0.52], mirror: "x" },
      { size: 0.83, mirror: "y", rotate: 90 },
      { size: 0.8, rotate: random(0, 360) },
    ]) {
      const both = {
        parts: ["left", "right"].map((shape) => ({ shape, ...placed })),
      };
      const nested = { parts: [{ shape: "both", size: 0.77, rotate: 31 }] };
      for (const built of [{ both }, { both, nested }])
        assert.match(
          ops(build(built, shapes)),
          /^ML+Z$/,
          JSON.stringify({ seed, shapes, placed }),
        );
    }
  }
});

test("curves are cut and clipped, and split where they cross", () => {
  // a hole, wound against its outline
  const holed = joined(
    { shape: "round", size: 1.6 },
    { shape: "round", cut: true },
  );
  assert.equal(ops(holed), "MCCCCZMCCCCZ");
  const { area } = measure(holed);
  assert.ok(Math.abs(area - Math.PI * (0.16 - 0.0625)) < 1e-3, String(area));
  // a straight edge where a part crosses the box
  const clipped = joined({ shape: "round", at: [1, 0.5] });
  assert.equal(ops(clipped), "MCLCZ");
  assert.deepEqual(clipped[0], ["M", 0.25, 0]);
  const half = joined({ shape: "round", at: [0.9, 0.5] });
  const edge = pieces([...half, half[0]]).filter(
    (p) => p[0] === 0.5 && p.at(-2) === 0.5,
  );
  assert.equal(edge.length, 1, JSON.stringify(half));
  // two circles whose centres are 0.3 apart cross at x = 0, √(0.25² - 0.15²) = 0.2 from the line through them
  const two = joined(
    { shape: "round", at: [0.35, 0.5] },
    { shape: "round", at: [0.65, 0.5] },
  );
  assert.equal(ops(two), "MCCCCCCCCZ");
  const corners = two.filter((c) => Math.abs(c.at(-2)) < 0.01);
  assert.equal(corners.length, 2);
  for (const c of corners)
    assert.ok(Math.abs(Math.abs(c.at(-1)) - 0.2) < 2e-3, JSON.stringify(c));
  // a built shape's curves are curves where another names it
  const again = build({
    two: {
      parts: [
        { shape: "round", at: [0.35, 0.5] },
        { shape: "round", at: [0.65, 0.5] },
      ],
    },
    x: { parts: [{ shape: "two", size: [0.5, 1], rotate: 90 }] },
  });
  assert.equal(ops(again).replace(/^M|Z$/g, ""), "CCCCCCCC");
});

test("a crossed curve runs within 1/1000 of the box of the curve the look gives", () => {
  let crossed = 0;
  for (const size of [0.2, 1, 3, 12])
    for (let seed = 1; seed <= 25; seed++) {
      const { shapes, parts } = randomShape(seed, size);
      const outline = build({ x: { parts } }, shapes);
      const given = parts.flatMap(({ shape, size, rotate = 0, at }) => {
        const [sx, sy] = Array.isArray(size) ? size : [size, size],
          [ax, ay] = at ?? [0.5, 0.5];
        return curvesOf(
          placeShape(shapes[shape], { sx, sy, turn: rotate, ax, ay }).placed,
        ).map((c) => along(c, 1200));
      });
      for (const c of curvesOf(outline)) {
        const points = along(c, 12);
        // every point of it, its ends included, is near one and the same curve
        const near = given.some((line) =>
          points.every((p) => distance(p, line) <= 1e-3),
        );
        assert.ok(near, `size ${size}, seed ${seed}: ${JSON.stringify(c)}`);
        crossed++;
      }
    }
  assert.ok(crossed > 500, `${crossed} curves`);
});

test("random curved shapes cover what the same shapes written as short lines do", () => {
  const lined = (cmds) => {
    let from = null;
    return cmds.flatMap((c) => {
      const start = from;
      if (c[0] !== "Z") from = c.slice(-2);
      return c[0] === "C" || c[0] === "Q"
        ? along(cubicOf(...start, c), 40)
            .slice(1)
            .map((p) => ["L", ...p])
        : [c];
    });
  };
  for (const size of [0.5, 1, 3])
    for (let seed = 1; seed <= 8; seed++) {
      const { shapes, parts } = randomShape(seed, size);
      const curved = measure(build({ x: { parts } }, shapes)),
        lines = measure(
          build(
            { x: { parts } },
            Object.fromEntries(
              Object.entries(shapes).map(([k, c]) => [k, lined(c)]),
            ),
          ),
        );
      assert.ok(
        Math.abs(curved.area - lines.area) <= 1e-3 * lines.length,
        `size ${size}, seed ${seed}: ${curved.area} and ${lines.area}`,
      );
    }
});

test("curved outlines are the same in every engine: pinned", () => {
  // FNV-1a over the outlines' numbers, which are rounded to 6 places
  let hash = 0x811c9dc5;
  for (const size of [0.3, 1, 5])
    for (let seed = 1; seed <= 60; seed++) {
      const { shapes, parts } = randomShape(seed, size);
      for (const ch of JSON.stringify(build({ x: { parts } }, shapes)))
        hash = Math.imul(hash ^ ch.charCodeAt(0), 0x01000193) >>> 0;
    }
  assert.equal(hash.toString(16), "14898a11");
});

test("curves that nearly coincide, turn back or are a point close an outline", () => {
  const turns = [1e-5, 0.003, 0.01, 0.1];
  for (const rotate of turns)
    assert.match(
      ops(joined({ shape: "petal" }, { shape: "petal", rotate })),
      /^M[CL]+Z/,
    );
  for (const by of [1e-6, 2e-6, 1e-5, 3e-4, 1e-3])
    for (const shape of ["petal", "round"])
      assert.match(
        ops(joined({ shape }, { shape, at: [0.5 + by, 0.5] })),
        /^M[CL]+Z/,
      );
  const odd = {
    // a cusp, a loop, a curve along a line and back, a point, and points pulled far out of the box
    cusp: [["M", -0.4, -0.4], ["C", 0.4, 0.4, -0.4, 0.4, 0.4, -0.4], ["Z"]],
    loop: [["M", -0.3, 0.3], ["C", 0.9, -0.7, -0.9, -0.7, 0.3, 0.3], ["Z"]],
    back: [
      ["M", -0.3, 0],
      ["C", 0.9, 0, -0.9, 0, 0.3, 0],
      ["L", 0, 0.4],
      ["Z"],
    ],
    point: [
      ["M", 0, 0],
      ["C", 0, 0, 0, 0, 0, 0],
      ["L", 0.3, 0],
      ["L", 0, 0.3],
      ["Z"],
    ],
    far: [["M", -0.3, 0], ["C", -0.3, -1e9, 0.3, -1e9, 0.3, 0], ["Z"]],
  };
  for (const name of Object.keys(odd)) {
    const parts = [{ shape: name }, { shape: name, rotate: 90 }];
    assert.match(ops(build({ x: { parts } }, odd)), /^M[CL]+Z/, name);
  }
});

test("a whole image fits inside a shape's curves", () => {
  // the largest square in a circle of radius 0.25 has a side of 0.25√2
  const [x, y, w, h] = largestInside(ROUND, 1, 1);
  assert.ok(Math.abs(w - 0.25 * Math.SQRT2) < 1e-3, String(w));
  assert.ok(Math.abs(x + w / 2) < 1e-3 && Math.abs(y + h / 2) < 1e-3);
  // in the hill's curve, not among the points that pull it: its foot on the hill's, its top corners on the curve
  const [left, top, width, height] = largestInside(HILL, 1, 1);
  assert.ok(Math.abs(top + height - 0.3) < 1e-3, String(top + height));
  const curve = along(curvesOf(HILL)[0], 1200);
  for (const corner of [left, left + width])
    assert.ok(distance([corner, top], curve) < 2e-3, String(corner));
});
