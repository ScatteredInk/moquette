// The outlines a drawing parts round: what is read of a shape, how the points round it are pushed, and the outline moved
// inwards that is cut out.
import assert from "node:assert/strict";
import { test } from "node:test";
import { boxOf } from "../src/bend.js";
import { PATTERN_SHAPES } from "../src/catalogue.js";
import { mul, rotate, scale, shapeCommands, shear } from "../src/geometry.js";
import { inset, outlineOf, pushFrom, twiceArea } from "../src/outlines.js";

const SHAPES = {
  crescent: [
    ["M", 0, -0.5],
    ["A", 0.5, 1, 1, 0, 0.5],
    ["A", 0.6, 0, 0, 0, -0.5],
    ["Z"],
  ],
  ell: [
    ["M", -0.5, -0.5],
    ["L", -0.1, -0.5],
    ["L", -0.1, 0.1],
    ["L", 0.5, 0.1],
    ["L", 0.5, 0.5],
    ["L", -0.5, 0.5],
    ["Z"],
  ],
  ring: [
    ["M", -0.5, 0],
    ["A", 0.5, 0, 1, 0.5, 0],
    ["A", 0.5, 0, 1, -0.5, 0],
    ["Z"],
    ["M", -0.3, 0],
    ["A", 0.3, 0, 0, 0.3, 0],
    ["A", 0.3, 0, 0, -0.3, 0],
    ["Z"],
  ],
  heart: [
    ["M", 0, 0.5],
    ["C", -0.7, 0, -0.5, -0.5, -0.2, -0.5],
    ["C", -0.05, -0.5, 0, -0.4, 0, -0.3],
    ["C", 0, -0.4, 0.05, -0.5, 0.2, -0.5],
    ["C", 0.5, -0.5, 0.7, 0, 0, 0.5],
    ["Z"],
  ],
  slab: [
    ["M", -0.5, -0.05],
    ["L", 0.5, -0.05],
    ["L", 0.5, 0.05],
    ["L", -0.5, 0.05],
    ["Z"],
  ],
  // two halves that go round opposite ways, so their areas make 0
  bow: [
    ["M", -0.5, -0.4],
    ["L", 0.5, 0.4],
    ["L", 0.5, -0.4],
    ["L", -0.5, 0.4],
    ["Z"],
  ],
};
const commandsOf = (name) =>
  SHAPES[name] ?? shapeCommands(name, PATTERN_SHAPES);
const outline = (name, size, turn = 0) =>
  outlineOf(commandsOf(name), mul(rotate(turn), scale(size, size)));
const NAMES = [
  "circle",
  "square",
  "diamond",
  "star(5,2)",
  "arch",
  "chevron",
  "arc",
  ...Object.keys(SHAPES),
];
const LEVELS = [1, 0.5, 0.05];

/** whether a ray from the middle of the outline's push to a point comes to an edge of it farther out */
const inside = ({ edges }, [x, y]) => {
  const points = edges.flatMap(({ a, b, arc }) => {
    if (!arc) return [a];
    // 32 chords of the arc, by halves
    let list = [a, b];
    for (let i = 0; i < 5; i++)
      list = list.flatMap((p, k) => {
        const q = list[k + 1];
        if (!q) return [p];
        const [mx, my] = [(p[0] + q[0]) / 2 - arc.x, (p[1] + q[1]) / 2 - arc.y];
        const far = Math.sqrt(mx * mx + my * my);
        return far < 1e-9
          ? [
              p,
              [
                arc.x + ((q[1] - p[1]) / 2) * (arc.sweep ? 1 : -1),
                arc.y - ((q[0] - p[0]) / 2) * (arc.sweep ? 1 : -1),
              ],
            ]
          : [p, [arc.x + (mx * arc.r) / far, arc.y + (my * arc.r) / far]];
      });
    return list.slice(0, -1);
  });
  let odd = false;
  points.forEach(([ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length];
    if (ay > y !== by > y && x < ax + ((bx - ax) * (y - ay)) / (by - ay))
      odd = !odd;
  });
  return odd;
};
const grid = (half, n) =>
  Array.from({ length: n * n }, (_, i) => [
    (((i % n) + 0.37) / n - 0.5) * 2 * half,
    ((Math.floor(i / n) + 0.61) / n - 0.5) * 2 * half,
  ]);

test("at strength 1 nothing is left inside an outline, or the smallest without hollows round it", () => {
  for (const name of NAMES) {
    const read = outline(name, 200, 10),
      { move } = pushFrom(read, { strength: 1, reach: 80 });
    for (const p of grid(180, 60)) {
      const [x, y] = move(p);
      assert.ok(Number.isFinite(x) && Number.isFinite(y), name);
      // a hair further in, for how an arc is taken here
      assert.ok(!inside(read, [x * 0.996, y * 0.996]) || !inside(read, [x, y]));
    }
  }
});

test("an outline that isn't seen whole is pushed from one point: its hollow is one colour at strength 1", () => {
  for (const name of ["crescent", "ell", "ring", "arc"])
    assert.equal(outline(name, 200, 10).ends.length, 1, name);
});

test("an outline is read along its own sides, however it is turned", () => {
  for (const name of ["slab", "star(5,2)", "crescent"])
    for (const turn of [0, 8, 12, 45, 90, 200]) {
      const [still, turned] = [0, turn].map((a) => outline(name, 200, a)),
        [c, s] = [
          Math.cos((turn * Math.PI) / 180),
          Math.sin((turn * Math.PI) / 180),
        ],
        place = ([x, y]) => [c * x - s * y, s * x + c * y];
      assert.equal(turned.ends.length, still.ends.length, `${name} ${turn}`);
      const [push, own] = [still, turned].map((read) =>
        pushFrom(read, { strength: 0.5, reach: 1 }),
      );
      assert.ok(Math.abs(push.reach - own.reach) < 1e-6);
      for (const p of grid(130, 12)) {
        const [x, y] = place(push.move(p)),
          [u, v] = own.move(place(p));
        // the hull of a shape with arcs has other corners as it turns
        const most = name === "crescent" ? 0.5 : 1e-6;
        assert.ok(Math.hypot(x - u, y - v) < most, `${name} ${turn} at ${p}`);
      }
    }
  // under a unit thick, it is no outline at any turn
  for (const turn of [0, 45]) assert.equal(outline("slab", 9, turn), null);
});

test("a push moves nothing past its reach, and gives such a point back as it is", () => {
  for (const name of NAMES) {
    const read = outline(name, 200),
      { move, reach, ends, radius } = pushFrom(read, {
        strength: 0.5,
        reach: 50,
      });
    assert.equal(reach, 50);
    for (const p of grid(300, 40)) {
      const from = Math.min(
        ...ends.map(([x, y]) => Math.hypot(p[0] - x, p[1] - y)),
      );
      if (ends.length === 1 && from > radius) assert.equal(move(p), p);
    }
    const far = [400, 400];
    assert.equal(move(far), far);
  }
  // no less than a tenth of the longer side
  assert.equal(
    pushFrom(outline("circle", 200), { strength: 0.5, reach: 1 }).reach,
    20,
  );
});

test("a larger outline moves the drawing further", () => {
  const moved = (size) =>
    pushFrom(outline("circle", size), { strength: 0.5, reach: 60 }).move([
      70, 0,
    ])[0];
  assert.ok(moved(100) > moved(60) && moved(60) > moved(30));
});

test("a push folds nothing, whatever its reach, its strength and the outline's size", () => {
  for (const name of ["circle", "star(5,2)", "slab"])
    for (const size of [12, 340, 1500])
      for (const part of [0.05, 0.4, 2])
        for (const strength of LEVELS) {
          const { move } = pushFrom(outline(name, size), {
              strength,
              // of a region the outline is three tenths of
              reach: (part * size) / 0.3,
            }),
            step = size / 20000;
          for (const [x, y] of grid(size, 24)) {
            const [p, q, r] = [
              [x, y],
              [x + step, y],
              [x, y + step],
            ].map(move);
            const turn =
              (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
            assert.ok(
              turn > -1e-6 * step * step,
              `${name} ${size}, reach ${part}, strength ${strength} at ${x}, ${y}`,
            );
          }
        }
});

test("an outline under a unit across, or of no area, is none", () => {
  assert.equal(outline("circle", 0.9), null);
  assert.equal(outline("slab", 9), null);
  assert.notEqual(outline("slab", 11), null);
  assert.equal(
    outlineOf([["M", 0, 0], ["L", 9, 9], ["Z"]], [1, 0, 0, 1, 0, 0]),
    null,
  );
});

test("an outline moved inwards lies that far inside, and by 0 is the outline", () => {
  const areaOf = (commands) => {
    // corners alone: enough for outlines of lines
    const loops = [];
    for (const [letter, ...n] of commands)
      if (letter === "M") loops.push([n]);
      else if (letter !== "Z") loops.at(-1).push(n.slice(-2));
    return loops.reduce((sum, loop) => sum + Math.abs(twiceArea(loop)) / 2, 0);
  };
  for (const name of NAMES) {
    const read = outline(name, 200),
      box = boxOf(inset(read, 0)),
      less = boxOf(inset(read, 0.5));
    box.forEach((n, i) => {
      assert.ok(Math.abs(n - read.box[i]) < 0.02, `${name}: ${box}`);
      const by = (i < 2 ? 1 : -1) * (less[i] - n);
      // farther at a sharp corner
      assert.ok(by > 0.45, `${name} by ${by}`);
    });
  }
  assert.ok(
    Math.abs(areaOf(inset(outline("square", 200), 0.5)) - 199 ** 2) < 1,
  );
  // both halves of a bow are left smaller, though it goes round them opposite ways
  const [whole, cut] = [0, 0.5].map((by) =>
    boxOf(inset(outline("bow", 200), by)),
  );
  assert.ok(cut[0] > whole[0] && cut[2] < whole[2]);
  // a slab thinner than twice as far is moved right out
  assert.deepEqual(inset(outline("slab", 11), 0.6), []);
});

test("an arc of near half its circle keeps its circle, however it is rounded", () => {
  for (const by of [0, 0.5])
    for (const command of inset(outline("crescent", 132.3), by))
      if (command[0] === "A") assert.equal(command[2], 0);
});

test("a sheared outline is taken as lines, near enough", () => {
  const sheared = outlineOf(
    commandsOf("circle"),
    mul(shear(0.5, 0), scale(200, 200)),
  );
  for (const [letter] of inset(sheared, 0.5)) assert.notEqual(letter, "A");
  assert.ok(sheared.box[2] - sheared.box[0] > 220);
});
