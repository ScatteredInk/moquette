import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cycle,
  cycleBy,
  step,
  pick,
  range,
  once,
  shared,
  param,
} from "../src/values.js";
import { hankin, star, checkShape, apply } from "../src/geometry.js";
import {
  ground,
  shape,
  line,
  layers,
  repeat,
  row,
  concentric,
  rays,
  turn,
  skew,
  subdivide,
  ref,
  paint,
  region,
  cellsOf,
  fit,
  flows,
} from "../src/patterns.js";

const MAX = 20000 * 4;
const colours = {
  base: "#111111",
  a: "#aa0000",
  b: "#00aa00",
  c: "#0000aa",
  ink: "#000000",
};
const draw = (pattern, w = 120, h = 120, more = {}) =>
  paint(pattern, region(0, 0, w, h), { colours, seed: "s", id: "x", ...more });
const paths = (svg) =>
  [...svg.matchAll(/<path d="([^"]+)"/g)].map((m) => m[1]).slice(1); // drop the clip path
const filledBy = (svg, hex) =>
  (svg.match(new RegExp(`fill="${hex}"`, "g")) || []).length;
const numbers = (svg) => [...svg.matchAll(/-?\d+(\.\d+)?/g)].map((m) => m[0]);

const busy = layers(
  ground("base"),
  repeat(
    { lattice: "brick", across: pick(2, 3), aspect: 0.5 },
    shape("circle", { size: range(0.3, 0.9), colour: pick("a", "b", null) }),
  ),
  turn(30, row({ size: range(0.1, 0.3) }, ground(cycle("c", null)))),
);

test("the same pattern and seed give the same SVG", () => {
  assert.equal(draw(busy), draw(busy));
  assert.notEqual(
    draw(busy),
    paint(busy, region(0, 0, 120, 120), { colours, seed: "other", id: "x" }),
  );
});

test("a pattern survives a JSON round trip unchanged", () => {
  assert.equal(draw(JSON.parse(JSON.stringify(busy))), draw(busy));
});

test("adding a layer on top leaves the layers below exactly as they were", () => {
  const before = draw(busy),
    after = draw({
      ...busy,
      children: [...busy.children, shape("star(8,3)", { colour: "a" })],
    });
  assert.ok(after.startsWith(before.slice(0, before.lastIndexOf("</g>"))));
});

test("a keyed layer keeps its randomness when another layer is inserted before it", () => {
  const dots = {
    ...repeat(
      { lattice: "square", across: 3 },
      shape("circle", { size: range(0.2, 0.9), colour: "a" }),
    ),
    key: "dots",
  };
  const one = paths(draw(layers(dots))),
    two = paths(draw(layers(shape("square", { colour: "b" }), dots)));
  assert.deepEqual(two.slice(1), one);
});

test("coordinates are rounded to two decimal places", () => {
  for (const n of numbers(draw(busy, 97, 131)))
    assert.ok(!/\.\d{3}/.test(n), n);
});

test("every lattice covers its region", () => {
  const inside = (p, poly) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i],
        [xj, yj] = poly[j];
      if (
        yi > p[1] !== yj > p[1] &&
        p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi
      )
        c = !c;
    }
    return c;
  };
  const outline = (kind, c) => {
    const pts =
      kind === "hex"
        ? Array.from({ length: 6 }, (_, k) => {
            const a = (Math.PI / 3) * k + Math.PI / 6,
              s = c.cell.h / 2;
            return [
              c.cell.w / 2 + s * Math.cos(a),
              c.cell.h / 2 + s * Math.sin(a),
            ];
          })
        : kind === "tri"
          ? [
              [0, c.cell.h],
              [c.cell.w / 2, 0],
              [c.cell.w, c.cell.h],
            ]
          : [
              [0, 0],
              [c.cell.w, 0],
              [c.cell.w, c.cell.h],
              [0, c.cell.h],
            ];
    return pts.map(([x, y]) => apply(c.cell.m, x, y));
  };
  for (const kind of ["row", "square", "rect", "brick", "hex", "tri"])
    for (const [w, h] of [
      [200, 120],
      [60, 300],
      [360, 22],
    ]) {
      const cells = cellsOf(
        { lattice: kind, across: 3, aspect: 0.6 },
        w,
        h,
      ).map((c) => outline(kind, c));
      for (let x = 1; x < w; x += w / 23)
        for (let y = 1; y < h; y += h / 19) {
          assert.ok(
            cells.some((poly) => inside([x, y], poly)),
            `${kind} ${w}×${h} misses (${x.toFixed(1)}, ${y.toFixed(1)})`,
          );
        }
    }
});

test("lattices are centred, so opposite edges are cut alike", () => {
  for (const kind of ["square", "brick", "hex"]) {
    const xs = cellsOf({ lattice: kind, across: 3 }, 170, 100).flatMap((c) => [
      c.cell.m[4],
      c.cell.m[4] + c.cell.w,
    ]);
    const left = Math.min(...xs.filter((x) => x > 0.01)),
      right = 170 - Math.max(...xs.filter((x) => x < 169.99));
    assert.ok(
      Math.abs(left - right) < 0.01,
      `${kind}: ${left.toFixed(2)} vs ${right.toFixed(2)}`,
    );
  }
});

test("lattices draw a cell beyond every edge", () => {
  for (const kind of ["square", "brick", "hex", "tri"]) {
    // a cell lying wholly beyond each edge, so whatever it overhangs back into the region is drawn
    const boxes = cellsOf({ lattice: kind, across: 3 }, 120, 120).map(
      ({ cell: c }) => {
        const xs = [0, c.w].map((x) => apply(c.m, x, 0)[0]),
          ys = [0, c.h].map((y) => apply(c.m, 0, y)[1]);
        return [
          Math.min(...xs),
          Math.max(...xs),
          Math.min(...ys),
          Math.max(...ys),
        ];
      },
    );
    assert.ok(
      boxes.some(([, x1]) => x1 <= 0.01),
      `${kind}: nothing wholly beyond the left edge`,
    );
    assert.ok(
      boxes.some(([x0]) => x0 >= 119.99),
      `${kind}: nothing wholly beyond the right edge`,
    );
    assert.ok(
      boxes.some(([, , , y1]) => y1 <= 0.01),
      `${kind}: nothing wholly beyond the top edge`,
    );
    assert.ok(
      boxes.some(([, , y0]) => y0 >= 119.99),
      `${kind}: nothing wholly beyond the bottom edge`,
    );
  }
});

test("lattice cells are drawn row by row, top to bottom", () => {
  const cells = cellsOf(
    { lattice: "brick", across: 4, aspect: 0.25, bleed: 2 },
    200,
    200,
  );
  const rows = cells.map((c) => c.idx.j);
  assert.deepEqual(
    rows,
    [...rows].sort((a, b) => a - b),
  );
  assert.ok(rows[0] <= -2);
});

test("dN symmetry draws a mirror-symmetric cell", () => {
  const seg = (d) => {
    const n = d.match(/-?[\d.]+/g).map(Number);
    return [
      [n[0], n[1]],
      [n[2], n[3]],
    ];
  };
  const near = (s, t) =>
    [
      [0, 1],
      [1, 0],
    ].some(
      ([a, b]) =>
        Math.hypot(s[0][0] - t[a][0], s[0][1] - t[a][1]) < 0.05 &&
        Math.hypot(s[1][0] - t[b][0], s[1][1] - t[b][1]) < 0.05,
    );
  for (const [lattice, sym, w, h] of [
    ["square", "d4", 100, 100],
    ["hex", "d6", (100 * Math.sqrt(3)) / 2, 100],
  ]) {
    const svg = paint(
      repeat(
        { lattice, across: 1, symmetry: sym },
        line(hankin(+sym.slice(1), 60), { colour: "a" }),
      ),
      region(0, 0, w, h),
      { colours, seed: "s", id: "x" },
    );
    const segs = paths(svg).map(seg);
    for (const s of segs) {
      if (!s.every(([x, y]) => x > -1 && x < w + 1 && y > -1 && y < h + 1))
        continue;
      const mirrored = s.map(([x, y]) => [w - x, y]);
      assert.ok(
        segs.some((t) => near(mirrored, t)),
        `${sym}: no mirror image of ${JSON.stringify(s)}`,
      );
    }
  }
});

test("identical cells are written once and placed with <use>, landing where they would have been drawn", () => {
  const rosette = layers(
    ground("base"),
    repeat(
      { lattice: "hex", across: 4 },
      layers(
        shape("star(12,5)", { colour: "a" }),
        shape("polygon(12)", { size: 0.4, colour: "c" }),
      ),
    ),
  );
  const plain = draw(rosette, 300, 200, { reuse: false }),
    reused = draw(rosette, 300, 200);
  assert.ok(
    reused.length < plain.length / 3,
    `${reused.length} vs ${plain.length}`,
  );
  // expand: each <g id> body at its translate, each <use> at the referenced g's position plus its offset; compare path start points
  const starts = (svg) => {
    const defs = {},
      out = [];
    const start = (d) =>
      d
        .match(/^M(-?[\d.]+) (-?[\d.]+)/)
        .slice(1)
        .map(Number);
    for (const m of svg.matchAll(
      /<g id="([^"]+)" transform="translate\((-?[\d.]+) (-?[\d.]+)\)">(.*?)<\/g>|<use href="#([^"]+)" x="(-?[\d.]+)" y="(-?[\d.]+)"\/>|<path d="([^"]+)" fill/g,
    )) {
      if (m[1]) {
        const body = [...m[4].matchAll(/<path d="([^"]+)"/g)].map((p) =>
          start(p[1]),
        );
        defs[m[1]] = { e: +m[2], f: +m[3], body };
        out.push(...body.map(([x, y]) => [x + +m[2], y + +m[3]]));
      } else if (m[5]) {
        const g = defs[m[5]];
        out.push(...g.body.map(([x, y]) => [x + g.e + +m[6], y + g.f + +m[7]]));
      } else if (m[8]) out.push(start(m[8]));
    }
    return out
      .slice(1)
      .map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10])
      .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  };
  const a = starts(plain),
    b = starts(reused);
  assert.equal(b.length, a.length);
  a.forEach((p, i) => {
    assert.ok(
      Math.abs(p[0] - b[i][0]) <= 0.1 && Math.abs(p[1] - b[i][1]) <= 0.1,
      `${p} vs ${b[i]}`,
    );
  });
});

test("symmetric copies share randomness", () => {
  const svg = draw(
    repeat(
      { lattice: "square", across: 1, symmetry: "c4" },
      shape("circle", {
        at: [0.5, 0.2],
        size: range(0.1, 0.3),
        colour: pick("a", "b", "c"),
      }),
    ),
    120,
    120,
    { reuse: false },
  );
  const fills = [...svg.matchAll(/fill="(#\w+)"/g)].map((m) => m[1]);
  assert.equal(fills.length % 4, 0);
  for (let n = 0; n < fills.length; n += 4)
    assert.equal(
      new Set(fills.slice(n, n + 4)).size,
      1,
      "the four copies in a cell differ",
    );
  assert.ok(new Set(fills).size > 1, "every cell came out the same");
});

test("subdivide stops at its depth", () => {
  const leaves = (depth) =>
    paths(
      draw(subdivide({ depth, stop: false }, ground("a")), 120, 120, {
        reuse: false,
      }),
    ).length;
  assert.equal(leaves(1), 2);
  assert.equal(leaves(3), 8);
});

test("ref recursion stops at its depth, and at the pixel floor", () => {
  const patterns = {
    nest: layers(
      shape("square", { size: 0.8, colour: cycleBy("depth", "a", "b") }),
      ref("nest", {
        depth: 4,
        else: shape("circle", { size: 0.5, colour: "c" }),
      }),
    ),
  };
  const svg = draw(patterns.nest, 90, 90, { patterns, reuse: false });
  assert.equal(paths(svg).length, 5 + 1); // the square at depths 0 to 4, then the else
  patterns.deep = repeat(
    { lattice: "square", across: 3 },
    ref("deep", { depth: 50, else: ground("a") }),
  );
  const deep = paths(
    draw(patterns.deep, 81, 81, { patterns, minCell: 3, reuse: false }),
  ).length;
  assert.ok(deep > 0 && deep < MAX, `${deep} cells`);
});

test("a ref's depth counts only the refs around it that drew its own pattern", () => {
  const chain = {
    inner: ground("a"),
    middle: ref("inner", { depth: 1, else: ground("c") }),
    outer: ref("middle", { depth: 1 }),
  };
  const svg = draw(ref("outer", { depth: 1 }), 120, 120, {
    patterns: chain,
  });
  assert.match(svg, new RegExp(`fill="${colours.a}"`));
  assert.doesNotMatch(svg, new RegExp(`fill="${colours.c}"`));
  // a pattern that refers to itself, reached through other refs, gets its full depth
  const nest = layers(
    shape("square", { size: 0.8, colour: "a" }),
    ref("nest", {
      depth: 4,
      else: shape("circle", { size: 0.5, colour: "c" }),
    }),
  );
  const direct = draw(nest, 90, 90, { patterns: { nest }, reuse: false });
  const through = draw(ref("top", { depth: 1 }), 90, 90, {
    patterns: {
      nest,
      mid: ref("nest", { depth: 1 }),
      top: ref("mid", { depth: 1 }),
    },
    reuse: false,
  });
  assert.equal(paths(direct).length, 5 + 1);
  assert.equal(paths(through).length, 4 + 1); // reached by a ref, the first square is that ref's level 1
});

test("the depth counter counts every enclosing ref through a chain", () => {
  const svg = draw(ref("outer", { depth: 1 }), 120, 120, {
    patterns: {
      inner: ground(cycleBy("depth", "a", "b", "c", "base")),
      middle: ref("inner", { depth: 1 }),
      outer: ref("middle", { depth: 1 }),
    },
  });
  // the third enclosing ref
  assert.match(svg, new RegExp(`fill="${colours.base}"`));
});

test("mutual recursion nests each pattern up to its ref's depth", () => {
  // a square in each level, its circle holding the next pattern in the loop
  const step = (next, depth) =>
    layers(
      shape("square", { size: 0.9, colour: "a" }),
      shape("circle", { size: 0.9 }, ref(next, { depth })),
    );
  const squares = (patterns, depth) =>
    filledBy(
      draw(ref("p0", { depth }), 600, 600, { patterns, reuse: false }),
      colours.a,
    );
  // a loop through k patterns nests k × depth levels
  assert.equal(squares({ p0: step("p1", 2), p1: step("p0", 2) }, 2), 4);
  assert.equal(
    squares({ p0: step("p1", 2), p1: step("p2", 2), p2: step("p0", 2) }, 2),
    6,
  );
  // refs naming one pattern share its count, each comparing it with its own depth: p0, p1, p0, then p1 stops at 1
  assert.equal(squares({ p0: step("p1", 1), p1: step("p0", 3) }, 3), 3);
  // past the limits, drawing stops with the error naming the limit
  const loop = {};
  for (let i = 0; i < 5; i++)
    loop[`p${i}`] = layers(ground("a"), ref(`p${(i + 1) % 5}`, { depth: 64 }));
  assert.throws(
    () => draw(ref("p0", { depth: 64 }), 120, 120, { patterns: loop }),
    /would nest subdivide and ref more than 256 levels deep/,
  );
  const lattice = (next) =>
    layers(
      ground("a"),
      repeat(
        { lattice: "square", across: 3 },
        shape("circle", { size: 0.9 }, ref(next, { depth: 3 })),
      ),
    );
  assert.throws(
    () =>
      paint(ref("p0", { depth: 3 }), region(0, 0, 3000, 3000), {
        colours,
        seed: "s",
        id: "x",
        patterns: { p0: lattice("p1"), p1: lattice("p0") },
        reuse: false,
      }),
    /more than \d+ pattern nodes/,
  );
});

test("a ref by a value counts the name it gives in each cell", () => {
  // columns alternate between recursing and drawing a leaf, whose colour is its depth counter
  const patterns = {
    nest: repeat(
      { lattice: "square", across: 2 },
      ref(cycleBy("column", "nest", "leaf"), {
        depth: 2,
        else: ground("ink"),
      }),
    ),
    leaf: ground(cycleBy("depth", "a", "b", "c", "base")),
  };
  const svg = draw(patterns.nest, 400, 400, { patterns, reuse: false });
  // leaves inside one, two and three refs: the refs to nest don't stop the leaf's
  for (const hex of [colours.b, colours.c, colours.base])
    assert.match(svg, new RegExp(`fill="${hex}"`));
  // and nest stops at its own depth
  assert.match(svg, new RegExp(`fill="${colours.ink}"`));
});

test("a pattern named like an object's property stops at its depth", () => {
  const nest = (name) =>
    layers(
      shape("square", { size: 0.8, colour: "a" }),
      ref(name, { depth: 3 }),
    );
  for (const name of ["constructor", "toString", "__proto__"]) {
    const patterns = Object.defineProperty(
      { via: ref(name, { depth: 3 }) },
      name,
      { value: nest(name), enumerable: true },
    );
    // reached through another ref: the pattern at its levels 1 to 3
    assert.equal(
      paths(draw(ref("via", { depth: 1 }), 90, 90, { patterns, reuse: false }))
        .length,
      3,
      name,
    );
  }
});

test("once() decides a value once per pattern, and a key shares it between nodes", () => {
  const x = once(range(0, 1), "x");
  const svg = draw(
    layers(
      shape("circle", { at: [x, 0.3], size: 0.2, colour: "a" }),
      shape("square", { at: [x, 0.7], size: 0.2, colour: "b" }),
    ),
  );
  const [circle, square] = paths(svg);
  const cx = Number(circle.match(/^M(-?[\d.]+)/)[1]) + 12,
    sx = Number(square.match(/^M(-?[\d.]+)/)[1]) + 12;
  assert.ok(Math.abs(cx - sx) < 0.02, `${cx} ${sx}`);
});

test("strips tile patterns that do not repeat by themselves", () => {
  const disc = layers(
    ground("base"),
    concentric(
      { from: 0.5, ratio: 0.5, count: 2 },
      shape("circle", { colour: cycleBy("copy", "a", "b") }),
    ),
  );
  assert.equal(flows(disc), false);
  assert.equal(fit(disc, 400, 20).type, "repeat");
  assert.equal(fit(disc, 100, 80), disc);
  const dots = repeat(
    { lattice: "square", across: 2 },
    shape("circle", { colour: "a" }),
  );
  assert.deepEqual(fit(dots, 400, 20), { type: "strip", child: dots });
  assert.equal(fit(dots, 50, 160), dots); // a tall panel is not a strip
  // in a strip the lattice is one cell deep, whatever `across` says
  const circles = (svg) =>
    [...svg.matchAll(/A(\d+(\.\d+)?) /g)].map((m) => +m[1]);
  const r = circles(draw(fit(dots, 400, 20), 400, 20, { reuse: false }));
  assert.ok(
    r.length && r.every((x) => Math.abs(x - 10) < 0.01),
    `radii ${[...new Set(r)]}`,
  );
});

test("every node kind draws", () => {
  for (const p of [
    rays({ count: 12, colour: cycle("a", null) }),
    skew(45, row({ size: 0.3 }, ground(cycle("a", null)))),
    concentric(
      { from: "cover", step: 0.2 },
      shape("circle", { colour: cycle("a", "b") }),
    ),
    shape("star(8,3)", { colour: "a", strokeWidth: 0.05 }),
    repeat(
      { group: "p3m1", across: 3 },
      line(
        [
          [0, 0],
          [0, -0.6],
        ],
        { colour: "a" },
      ),
    ),
    shape("polygon(7)", { colour: "b" }),
  ]) {
    assert.ok(paths(draw(p)).length > 0);
  }
});

test("names that are not in the grammar are refused", () => {
  assert.throws(
    () => draw(shape("blob", { colour: "a" })),
    /"blob" is not a shape/,
  );
  assert.throws(
    () => draw({ type: "spiral" }),
    /"spiral" is not a kind of pattern node/,
  );
  assert.throws(
    () => draw(repeat({ lattice: "penrose" }, ground("a"))),
    /"penrose" is not a lattice/,
  );
  assert.throws(
    () => draw(repeat({ symmetry: "x5" }, ground("a"))),
    /"x5" is not a symmetry/,
  );
  assert.throws(
    () => draw(repeat({ group: "p2" }, ground("a"))),
    /"p2" is not a wallpaper group/,
  );
  assert.throws(() => draw(ground("teal")), /"teal" is not a colour slot/);
  assert.throws(() => draw(ground(param("missing"))), /param "missing"/);
  assert.throws(
    () => draw(ref("nowhere", { depth: 1 })),
    /"nowhere" is not a pattern/,
  );
  assert.throws(() => star(8, 4), /not a star polygon/);
  assert.throws(() => checkShape("bad", [["L", 0, 0]]), /shape "bad"/);
});

test("stretching keeps rigid shapes in proportion and stretches the rest", () => {
  const aspect = (kind) => {
    const n = paths(
      draw(shape(kind, { stretch: true, colour: "a" }), 200, 100),
    )[0]
      .match(/-?[\d.]+/g)
      .map(Number);
    const xs = n.filter((_, i) => i % 2 === 0),
      ys = n.filter((_, i) => i % 2 === 1);
    return (
      (Math.max(...xs) - Math.min(...xs)) / (Math.max(...ys) - Math.min(...ys))
    );
  };
  for (const kind of ["star(5,2)", "star(8,3)", "polygon(6)", "hexagon"])
    assert.ok(
      aspect(kind) < 1.2,
      `${kind} stretched to ${aspect(kind).toFixed(2)}`,
    );
  for (const kind of ["square", "triangle", "diamond"])
    assert.ok(Math.abs(aspect(kind) - 2) < 0.01, `${kind} not stretched`);
});

test("stars point up", () => {
  const n = paths(draw(shape("star(5,2)", { colour: "a" }), 100, 100))[0]
    .match(/^M(-?[\d.]+) (-?[\d.]+)/)
    .slice(1)
    .map(Number);
  assert.deepEqual(n, [50, 0]);
});

test("user shapes draw", () => {
  const lens = checkShape("lens", [
    ["M", 0, -0.5],
    ["A", Math.SQRT1_2, 0, 1, 0, 0.5],
    ["A", Math.SQRT1_2, 0, 1, 0, -0.5],
    ["Z"],
  ]);
  assert.match(
    draw(shape("lens", { colour: "a" }), 120, 120, { shapes: { lens } }),
    /A84\.85 84\.85/,
  );
});

test("a Hankin line ends on the ray to the vertex between its two edges", () => {
  for (const [n, a] of [
    [4, 67.5],
    [6, 60],
    [8, 45],
  ]) {
    const [, [x, y]] = hankin(n, a);
    assert.ok(Math.abs(y / x + Math.tan(Math.PI / n)) < 1e-5, `${n} ${a}`);
  }
});

test("a pattern stays within the cell budget", () => {
  assert.throws(
    () =>
      draw(repeat({ lattice: "square", across: 2000 }, ground("a")), 120, 120),
    /more than 20000 cells/,
  );
  // a row of unit cells along a strip 1 high: exactly the limit is allowed, one more is refused
  assert.equal(cellsOf({ lattice: "row" }, 20000, 1).length, 20000);
  assert.throws(
    () => cellsOf({ lattice: "row" }, 20001, 1),
    /a row would draw more than 20000 cells/,
  );
});

test("a lattice can be chosen per seed", () => {
  const p = repeat(
    { lattice: once(pick("rect", "brick")), across: 3 },
    shape("circle", { colour: "a" }),
  );
  const seeds = Array.from({ length: 12 }, (_, i) =>
    paint(p, region(0, 0, 120, 120), { colours, seed: `s${i}`, id: "x" }),
  );
  assert.equal(new Set(seeds).size, 2);
});

test("blocks of one colour inside subdivide close their seams; other grounds carry no stroke", () => {
  const svg = paint(
    subdivide({ depth: 2 }, ground("a")),
    region(0, 0, 120, 120),
    { colours, seed: "s", id: "x" },
  );
  assert.match(svg, /fill="[^"]+" stroke="[^"]+" stroke-width="\.5"/);
  assert.doesNotMatch(
    paint(ground("a"), region(0, 0, 120, 120), { colours, seed: "s", id: "x" }),
    /stroke=/,
  );
});

test("shared gives every node in a cell the same draw for one key", () => {
  // a square and a circle of the same size share their leftmost x; with independent picks they often wouldn't
  const pair = (key2) =>
    repeat(
      { lattice: "square", across: 3 },
      layers(
        shape("square", {
          size: shared(pick(0.2, 0.4, 0.6, 0.8), "sz"),
          colour: "a",
        }),
        shape("circle", {
          size: shared(pick(0.2, 0.4, 0.6, 0.8), key2),
          colour: "b",
        }),
      ),
    );
  const lefts = (svg, hex) =>
    [
      ...svg.matchAll(
        new RegExp(`<path d="M(-?[\\d.]+) [^"]*" fill="${hex}"`, "g"),
      ),
    ].map((m) => Number(m[1]));
  const same = draw(pair("sz"), 120, 120, { minCell: 1 });
  assert.deepEqual(lefts(same, colours.a), lefts(same, colours.b));
  const apart = draw(pair("other"), 120, 120, { minCell: 1 });
  assert.notDeepEqual(lefts(apart, colours.a), lefts(apart, colours.b));
  // the draw differs from cell to cell
  assert.ok(
    new Set(lefts(same, colours.a).map((x, i, all) => (i ? x - all[i - 1] : 0)))
      .size > 1,
  );
});

test('cycleBy("depth") counts the depth of ref recursion', () => {
  const patterns = {
    nest: layers(
      ground(cycleBy("depth", "a", "b", "c")),
      repeat(
        { lattice: "square", across: 2 },
        ref("nest", { depth: 3, when: cycleBy("checker", true, false) }),
      ),
    ),
  };
  const svg = paint(ref("nest", { depth: 3 }), region(0, 0, 120, 120), {
    colours,
    seed: "s",
    id: "x",
    patterns,
  });
  for (const hex of [colours.a, colours.b, colours.c])
    assert.match(svg, new RegExp(`fill="${hex}"`));
});

test("the size floor applies only to patterns that refer to themselves: other refs draw at any size", () => {
  const patterns = { dot: shape("circle", { colour: "a" }) };
  const grid = layers(
    ground("b"),
    repeat({ lattice: "square", across: 40 }, ref("dot", { depth: 1 })),
  );
  // 300 / 40 = 7.5 px cells, under twice minCell 4
  const svg = paint(grid, region(0, 0, 300, 300), {
    colours,
    seed: "s",
    id: "x",
    patterns,
    minCell: 4,
  });
  assert.match(svg, new RegExp(`fill="${colours.a}"`));
  // and the same grid reached through another ref
  const via = paint(ref("grid", { depth: 2 }), region(0, 0, 300, 300), {
    colours,
    seed: "s",
    id: "x",
    patterns: {
      ...patterns,
      grid: layers(
        ground("b"),
        repeat({ lattice: "square", across: 40 }, ref("dot", { depth: 2 })),
      ),
    },
    minCell: 4,
  });
  assert.match(via, new RegExp(`fill="${colours.a}"`));
  // recursion still stops there: a self-referring pattern goes no deeper than the floor allows
  const nest = {
    nest: layers(
      ground(cycleBy("depth", "a", "b", "c")),
      repeat({ lattice: "square", across: 2 }, ref("nest", { depth: 3 })),
    ),
  };
  const small = paint(ref("nest", { depth: 3 }), region(0, 0, 12, 12), {
    colours,
    seed: "s",
    id: "x",
    patterns: nest,
    minCell: 4,
  });
  // depth 1 draws (b); its 6 px cells are under the floor of 8, so depth 2 (c) does not
  assert.match(small, new RegExp(`fill="${colours.b}"`));
  assert.doesNotMatch(small, new RegExp(`fill="${colours.c}"`));
});

test("clipped lattice cells overlap by a fraction of a pixel, so no seam shows between them", () => {
  const svg = draw(
    repeat({ lattice: "square", across: 2, clip: true }, ground("a")),
    100,
    100,
  );
  const boxes = [
    ...svg.matchAll(
      /<clipPath id="[^"]+-k[^"]*"><path d="M(-?[\d.]+) (-?[\d.]+)/g,
    ),
  ].map((m) => [Number(m[1]), Number(m[2])]);
  assert.ok(boxes.length >= 4);
  assert.ok(
    boxes.some(([x, y]) => x < 0 && y < 0),
    "the first cell starts a little before the region",
  );
});

test("a lattice with `cell` keeps its cell size in regions of different sizes", () => {
  const p = repeat(
    { lattice: "square", cell: 20 },
    shape("circle", { size: 0.5, colour: "a" }),
  );
  const radius = (svg) => Number(svg.match(/A([\d.]+) /)[1]);
  assert.equal(radius(draw(p, 100, 100)), radius(draw(p, 300, 160)));
  assert.equal(radius(draw(p, 100, 100)), 5);
  assert.throws(
    () => draw(repeat({ lattice: "square", cell: 0 }, ground("a"))),
    /"cell" above 0/,
  );
});

test("lines can be dashed, in the same units as their width", () => {
  const svg = draw(
    line(
      [
        [0, -0.5],
        [0, 0.5],
      ],
      { width: 0.05, dash: [0.1, 0.05], dashOffset: 0.02, colour: "a" },
    ),
    100,
    100,
  );
  assert.match(svg, /stroke-dasharray="10 5" stroke-dashoffset="2"/);
  assert.doesNotMatch(
    draw(
      line(
        [
          [0, -0.5],
          [0, 0.5],
        ],
        { colour: "a" },
      ),
      100,
      100,
    ),
    /dasharray/,
  );
});

test("a shape with strokeWidth is an outline in its stroke colour, or its own colour", () => {
  assert.match(
    draw(shape("circle", { colour: "a", stroke: "b", strokeWidth: 0.1 })),
    /fill="none" stroke="#00aa00"/,
  );
  assert.match(
    draw(shape("circle", { colour: "a", strokeWidth: 0.1 })),
    /fill="none" stroke="#aa0000"/,
  );
  assert.equal(range(0.2, 0.8).min, 0.2);
  assert.throws(
    () => draw(shape("circle", { colour: pick() })),
    /pick needs at least one value/,
  );
});

test("a drawing that would be enormous stops with a clear error", () => {
  const patterns = {
    deep: repeat({ lattice: "square", across: 3 }, ref("deep", { depth: 30 })),
  };
  assert.throws(
    () =>
      paint(ref("deep", { depth: 30 }), region(0, 0, 4000, 4000), {
        colours,
        seed: "s",
        id: "x",
        patterns,
        minCell: 0,
      }),
    /more than \d+ pattern nodes/,
  );
  assert.throws(
    () =>
      draw(repeat({ symmetry: "d20000" }, shape("circle", { colour: "a" }))),
    /more than 360 copies/,
  );
  assert.throws(
    () => draw(rays({ count: 300000, colour: "a" })),
    /count from 1 to 3600/,
  );
  // parametric shapes, named in the pattern or arriving from a param at draw time
  assert.throws(
    () => draw(shape("polygon(130000)", { colour: "a" })),
    /polygon\(130000\) has more than 360 sides/,
  );
  assert.throws(
    () =>
      draw(shape(param("k"), { colour: "a" }), 120, 120, {
        params: { k: "polygon(500000000)" },
      }),
    /more than 360 sides/,
  );
  assert.throws(
    () => draw(shape("star(1000,3)", { colour: "a" })),
    /star\(1000,3\) has more than 360 points/,
  );
  assert.doesNotThrow(() => draw(shape("polygon(360)", { colour: "a" })));
  assert.throws(() => star(8.5, 3), /not a star polygon/);
});

test("a stroked shape whose stroke reaches into the region is not culled", () => {
  // the line's centre is just outside the left edge; its stroke, 20 px wide, covers 0 to 4 px
  const svg = draw(
    repeat(
      { across: 2 },
      line(
        [
          [-0.56, -0.5],
          [-0.56, 0.5],
        ],
        { width: 0.2, colour: "a" },
      ),
    ),
    200,
    200,
    { reuse: false },
  );
  assert.ok(
    [...svg.matchAll(/<path d="M(-?[\d.]+) /g)].some((m) => +m[1] < 0),
    "the column centred left of the region is drawn",
  );
});

test("cycle and step name what they count by, and a missing or unknown count is refused", () => {
  const grid = (colour) =>
    layers(
      ground("a"),
      repeat({ lattice: "square", across: 4 }, shape("circle", { colour })),
    );
  assert.deepEqual(cycle("b", "c"), {
    value: "cycle",
    by: "column",
    values: ["b", "c"],
  });
  assert.deepEqual(step(0, 15, "copy"), {
    value: "step",
    from: 0,
    increment: 15,
    by: "copy",
  });
  // a checkerboard differs from column stripes and from row stripes
  const [columns, rows, checker] = ["column", "row", "checker"].map((by) =>
    draw(grid(cycleBy(by, "b", "c")), 80, 80, { reuse: false }),
  );
  assert.notEqual(columns, rows);
  assert.notEqual(columns, checker);
  assert.notEqual(rows, checker);
  assert.throws(
    () => draw(grid({ value: "cycle", values: ["b", "c"] })),
    /cycle needs "by": what to count by, one of column, row, checker, copy, depth, orientation/,
  );
  assert.throws(
    () => draw(grid({ value: "cycle", by: "i", values: ["b", "c"] })),
    /"i" is not something to cycle by/,
  );
});

test("a region with no width or height draws nothing, and no lattice loops on an empty or inverted cell", () => {
  for (const [w, h] of [
    [0, 100],
    [100, 0],
    [-40, 100],
    [100, -40],
  ]) {
    for (const p of [
      repeat({ across: 3 }, ground("a")),
      row({ size: 0.2 }, ground("a")),
      concentric(
        { from: "cover", step: 0.1 },
        shape("circle", { colour: "a" }),
      ),
    ]) {
      assert.equal(
        paint(p, region(0, 0, w, h), { colours, seed: "s", id: "x" }),
        "",
      );
    }
  }
  assert.deepEqual(cellsOf({ lattice: "square", across: 2 }, 0, 50), []);
  assert.deepEqual(cellsOf({ lattice: "hex", across: 2 }, -10, 50), []);
});

// a regression: panels with jitter above 1/count once made cuts cross, and the negative width that followed made a lattice loop
// forever. The drawing runs in a child process, so a hang fails the test instead of stopping the run
test("drawing panels with large jitter finishes", {
  skip: !!(globalThis.Bun || globalThis.Deno),
}, async () => {
  const { spawnSync } = await import("node:child_process");
  const src = new URL("../src/index.js", import.meta.url).href;
  const script = `import { createGenerator, panels } from ${JSON.stringify(src)};
const palette = { colours: { a: '#111111', b: '#ff0000', c: '#00ff00', d: '#0000ff', e: '#ffff00', f: '#ff00ff' } };
const gen = createGenerator({ palette, patterns: ['dots'], layouts: { l: panels({ slots: ['p'], count: { 0: 4 }, jitter: .4 }) } });
for (const item of gen.compose(Array.from({ length: 30 }, (_, i) => ({ id: 's' + i }))).collection) gen.draw(item, 'l', { size: [1200, 200] });
console.log('done');`;
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", script], {
    encoding: "utf8",
    timeout: 20000,
  });
  assert.equal(r.signal, null, "drawing did not finish within 20 s");
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim(), "done");
});

test("nested lattices and rows draw a whole number of cells when the cells fit to within rounding error", () => {
  const dot = shape("circle", { size: 0.6, colour: "a" }),
    R = (c) => repeat({ lattice: "square", across: 3 }, c);
  for (const s of [190, 250, 300, 500, 1000]) {
    const svg = paint(R(R(R(dot))), region(0, 0, s, s), {
      colours,
      seed: "s",
      id: "x",
      reuse: false,
    });
    const inside = [
      ...svg.matchAll(/<path d="M([-\d.]+) ([-\d.]+)A([\d.]+)/g),
    ].filter((p) => {
      const cx = +p[1] + +p[3],
        cy = +p[2];
      return cx > 0 && cx < s && cy > 0 && cy < s;
    });
    assert.equal(inside.length, 729, `${s}×${s}`);
  }
  for (const s of [107, 121, 142, 177])
    assert.equal(
      (
        paint(
          row(
            { of: "along", size: 0.05 },
            shape("circle", { colour: "a", size: 0.5 }),
          ),
          region(0, 0, s, s / 20),
          { colours, seed: "s", id: "x", reuse: false },
        ).match(/<path d="M[^"]*A/g) || []
      ).length,
      20,
      String(s),
    );
  for (const lattice of ["hex", "tri"]) {
    const counts = new Set(
      [300, 349, 500, 615].map(
        (s) =>
          (
            paint(
              R(
                repeat(
                  { lattice, across: 3 },
                  shape("circle", { colour: "a", size: 0.5 }),
                ),
              ),
              region(0, 0, s, s),
              { colours, seed: "s", id: "x", reuse: false },
            ).match(/<path d="M[^"]*A/g) || []
          ).length,
      ),
    );
    assert.equal(counts.size, 1, lattice);
  }
});

test("a shape whose strokeWidth is 0 or less draws nothing", () => {
  // step(.04, -.02) by copy: an outline, a thinner outline, then nothing
  const rings = draw(
    concentric(
      { from: 0.5, ratio: 0.8, count: 4 },
      shape("circle", { colour: "a", strokeWidth: step(0.04, -0.02, "copy") }),
    ),
  );
  assert.equal((rings.match(/fill="none"/g) || []).length, 2);
  assert.doesNotMatch(rings, /fill="#aa0000"/);
  for (const sw of [0, -0.1])
    assert.equal(
      paths(draw(shape("circle", { colour: "a", strokeWidth: sw }))).length,
      0,
      String(sw),
    );
  assert.equal(paths(draw(shape("circle", { colour: "a" }))).length, 1);
});
