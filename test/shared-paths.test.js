// Shapes of one style written in one path: which may be, that the drawing stays the same, and that the result doesn't
// depend on where on the page the shapes are.
import assert from "node:assert/strict";
import { test } from "node:test";
import { toPng } from "../src/index.js";
import { edgesOf } from "../src/outline.js";
import { mayShare, oneWayRound, sharedPaths } from "../src/shared-paths.js";
import { pixelRows } from "./pixel.js";
import {
  CHECKSUMS,
  checksums,
  dataOf,
  NAMES,
  shapesOf,
  shared,
  written,
} from "./shared-shapes.js";

const box = (x, y, size = 10) => [x, y, x + size, y + size];
const shape = (style, ...at) => ({ style, box: box(...at) });

test("only opaque fills and lines may share a path", () => {
  const red = "#d9452b";
  const line = { fill: "none", stroke: red, "stroke-width": "3" };
  for (const attributes of [
    { fill: red },
    { fill: red, stroke: red, "stroke-width": ".5" },
    line,
    { ...line, "stroke-linecap": "round", "stroke-linejoin": "miter" },
  ])
    assert.equal(mayShare(attributes), true, JSON.stringify(attributes));
  for (const attributes of [
    // an outline of another colour, which a later fill hides
    { fill: red, stroke: "#000000", "stroke-width": "3" },
    { fill: red, opacity: ".5" },
    { fill: red, "fill-opacity": ".5" },
    { ...line, "stroke-opacity": ".5" },
    { ...line, "stroke-dasharray": "4 2" },
    { fill: red, "clip-path": "url(#a)" },
    { fill: "#d9452b80" },
    { fill: "rgba(0,0,0,.5)" },
    { fill: "url(#a)" },
    { fill: "none" },
    {},
  ])
    assert.equal(mayShare(attributes), false, JSON.stringify(attributes));
});

test("a shape joins the last path of its style unless something between is in the way", () => {
  // nothing between them meets the second red
  assert.deepEqual(
    sharedPaths([shape("red", 0, 0), shape("blue", 0, 0), shape("red", 50, 0)]),
    [[0, 2], [1]],
  );
  // the blue is painted over the first red, and the second red over the blue
  assert.deepEqual(
    sharedPaths([shape("red", 0, 0), shape("blue", 5, 0), shape("red", 10, 0)]),
    [[0], [1], [2]],
  );
  // what joined a path is in the way as much as what began it
  assert.deepEqual(
    sharedPaths([
      shape("red", 0, 0),
      shape("blue", 0, 0),
      shape("blue", 90, 0),
      shape("red", 95, 0),
    ]),
    [[0], [1, 2], [3]],
  );
  // between two shapes of a path, and in the box round them, is not in the way
  assert.deepEqual(
    sharedPaths([
      shape("red", 0, 0),
      shape("blue", 0, 0),
      shape("blue", 90, 0),
      shape("red", 50, 0),
    ]),
    [
      [0, 3],
      [1, 2],
    ],
  );
});

test("shapes of one style that overlap share a path", () => {
  assert.deepEqual(sharedPaths([shape("red", 0, 0), shape("red", 5, 5)]), [
    [0, 1],
  ]);
});

test("a shape without a style is by itself, and in the way of others", () => {
  assert.deepEqual(
    sharedPaths([
      shape("red", 0, 0),
      shape(null, 0, 0),
      shape(null, 50, 0),
      shape("red", 5, 0),
      shape("red", 90, 0),
    ]),
    [[0], [1], [2], [3, 4]],
  );
});

test("boxes that only touch are in each other's way wherever they are", () => {
  for (const at of [0, 0.1, 1 / 3, 1234.567, -98.7])
    assert.deepEqual(
      sharedPaths([
        shape("red", at, at, 0.1),
        shape("blue", at + 0.1, at, 0.2),
        shape("red", at + 0.3, at, 0.1),
      ]).length,
      3,
      `at ${at}`,
    );
});

test("a shape is compared with a limited number of others", () => {
  const between = (n) =>
    sharedPaths([
      shape("red", 0, 0),
      ...Array.from({ length: n }, (_, i) => shape(`${i}`, 50, 0)),
      shape("red", 0, 0),
    ]).length -
    n -
    1;
  assert.equal(between(900), 0);
  assert.equal(between(1100), 1);
  // the boxes of a path's shapes count, once the box round them all is met
  const wide = (n) =>
    sharedPaths([
      shape("red", 50, 50),
      shape("blue", 0, 0),
      ...Array.from({ length: n }, () => shape("blue", 100, 100)),
      shape("green", 0, 0),
      shape("green", 100, 100),
      shape("red", 50, 50),
    ]).length;
  assert.equal(wide(900), 3);
  assert.equal(wide(1100), 4);
});

/* what is painted, and in what order */

const meet = (p, q) =>
  p[0] <= q[2] && q[0] <= p[2] && p[1] <= q[3] && q[1] <= p[3];

test("shapes that overlap are painted in the order they were, unless of one style", () => {
  // a small generator of numbers, so that every run tries the same shapes
  let seed = 7;
  const next = (n) => {
    seed = (seed * 16807) % 2147483647;
    return seed % n;
  };
  let joined = 0;
  for (let round = 0; round < 200; round++) {
    const shapes = Array.from({ length: 40 }, () =>
      shape(["red", "blue", "green", null][next(4)], next(100), next(100)),
    );
    const paths = sharedPaths(shapes);
    const path = [];
    paths.forEach((places, i) => {
      if (places.length > 1) joined++;
      for (const place of places) path[place] = i;
      assert.equal(new Set(places.map((p) => shapes[p].style)).size, 1);
    });
    assert.equal(path.filter((p) => p !== undefined).length, shapes.length);
    for (let i = 0; i < shapes.length; i++)
      for (let j = i + 1; j < shapes.length; j++)
        if (meet(shapes[i].box, shapes[j].box))
          assert.ok(path[i] <= path[j], `${j} is painted before ${i}`);
  }
  assert.ok(joined > 500, `only ${joined} paths were shared`);
});

/* which way round an outline runs */

const square = (x, y, size) => [
  ["M", x, y],
  ["L", x + size, y],
  ["L", x + size, y + size],
  ["L", x, y + size],
  ["Z"],
];
const squareBack = (x, y, size) => [
  ["M", x, y],
  ["L", x, y + size],
  ["L", x + size, y + size],
  ["L", x + size, y],
  ["Z"],
];
const FILLS = {
  square: square(0, 0, 40),
  circle: [
    ["M", 0, 20],
    ["A", 20, 0, 1, 40, 20],
    ["A", 20, 0, 1, 0, 20],
    ["Z"],
  ],
  "most of a circle": [
    ["M", 20, 20],
    ["L", 40, 20],
    ["A", 20, 1, 1, 20, 0],
    ["Z"],
  ],
  curves: [
    ["M", 0, 0],
    ["C", 10, -20, 30, 20, 40, 0],
    ["Q", 45, 30, 20, 40],
    ["Z"],
  ],
  "a square with a hole": [...square(0, 0, 40), ...squareBack(10, 10, 20)],
  "two squares": [...square(0, 0, 10), ...square(20, 20, 10)],
};
/** twice the area an outline goes round, below 0 one way and above 0 the other, by the ends of its edges */
const turn = (commands) =>
  edgesOf(commands).reduce(
    (sum, { a, b }) => sum + a[0] * b[1] - b[0] * a[1],
    0,
  );

test("outlines are turned to run one way round, along the same edges", () => {
  for (const [name, commands] of Object.entries(FILLS)) {
    const one = oneWayRound(commands);
    assert.ok(one, name);
    // one of the two ways is kept as it is, and the other is turned into it
    const back = one === commands ? backwardsOf(commands) : commands;
    const kept = one === commands ? commands : one;
    assert.equal(oneWayRound(kept), kept, name);
    const turnedBack = oneWayRound(back);
    assert.notEqual(turnedBack, back, name);
    assert.ok(turn(turnedBack) > 0 === turn(kept) > 0, name);
    const ends = (list) =>
      edgesOf(list)
        .map(({ a, b, arc }) => `${a} ${b} ${arc?.ccw}`)
        .sort();
    assert.deepEqual(ends(turnedBack), ends(kept), name);
  }
  const ways = Object.values(FILLS).map((c) => turn(oneWayRound(c)) > 0);
  assert.equal(new Set(ways).size, 1);
});
/** commands run the other way round, worked out apart from the module */
function backwardsOf(commands) {
  const lines = [];
  for (const c of commands)
    c[0] === "M" ? lines.push([c]) : lines.at(-1).push(c);
  return lines.flatMap((line) => {
    const points = line.filter((c) => c[0] !== "Z");
    const out = [["M", ...points.at(-1).slice(-2)]];
    for (let i = points.length - 1; i > 0; i--) {
      const [letter, ...n] = points[i];
      const to = points[i - 1].slice(-2);
      if (letter === "A") out.push(["A", n[0], n[1], n[2] ? 0 : 1, ...to]);
      if (letter === "L") out.push(["L", ...to]);
      if (letter === "Q") out.push(["Q", n[0], n[1], ...to]);
      if (letter === "C") out.push(["C", n[2], n[3], n[0], n[1], ...to]);
    }
    return [...out, ["Z"]];
  });
}

test("an outline that doesn't run one way round is refused", () => {
  for (const [name, commands] of Object.entries({
    "crosses itself": [
      ["M", 0, 0],
      ["L", 40, 40],
      ["L", 40, 0],
      ["L", 0, 40],
      ["Z"],
    ],
    "parts running different ways": [
      ...square(0, 0, 10),
      ...squareBack(20, 20, 10),
    ],
    "parts that overlap": [...square(0, 0, 20), ...square(10, 10, 20)],
    "goes round twice": [...square(0, 0, 20), ...square(0, 0, 20)],
    "goes out and back": [["M", 0, 0], ["L", 40, 0], ["Z"]],
  }))
    assert.equal(oneWayRound(commands), null, name);
});

test("an outline with a line that isn't closed is refused, whichever way it runs", () => {
  const open = (commands) => commands.slice(0, -1);
  for (const [name, commands] of Object.entries({
    "one way": open(square(0, 0, 10)),
    "the other way": open(squareBack(0, 0, 10)),
    "the first of two": [...open(square(0, 0, 10)), ...square(20, 20, 10)],
    "the last of two": [...square(0, 0, 10), ...open(square(20, 20, 10))],
    "drawn on after Z": [
      ...squareBack(0, 0, 10),
      ["L", -20, -10],
      ["L", -20, 0],
      ["Z"],
    ],
  }))
    assert.equal(oneWayRound(commands), null, name);
});

test("an outline runs the same way wherever it is", () => {
  const moved = (commands, x, y) =>
    commands.map(([letter, ...n]) => {
      const at = letter === "A" ? 3 : 0;
      return [
        letter,
        ...n.map((v, i) => (i < at ? v : v + ((i - at) % 2 ? y : x))),
      ];
    });
  for (const [name, commands] of Object.entries(FILLS)) {
    const kept = oneWayRound(commands) === commands;
    for (const [x, y] of [
      [0.1, 0.7],
      [1234.56, -987.65],
      [1 / 3, 1e4],
    ]) {
      const there = moved(commands, x, y);
      const one = oneWayRound(there);
      assert.equal(one === there, kept, name);
      assert.equal(one?.length, oneWayRound(commands).length, name);
    }
  }
});

test("the work of turning an outline is counted, and stops when the count says so", () => {
  let work = 0;
  oneWayRound(FILLS.circle, (steps) => {
    work += steps;
  });
  assert.ok(work > 0);
  const stop = new Error("enough");
  assert.throws(
    () =>
      oneWayRound(FILLS.circle, () => {
        throw stop;
      }),
    stop,
  );
});

/* drawings */

const picture = (body, { scale, smooth }) =>
  toPng(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240"${smooth ? "" : ' shape-rendering="crispEdges"'}>${body}</svg>`,
    { width: 240 * scale },
  );
/** how many squares of 2 by 2 pixels changed by more than 32 of 255 all over: more than an edge smoothed otherwise */
async function changed(a, b, how = { scale: 3, smooth: true }) {
  const [p, q] = (await Promise.all([picture(a, how), picture(b, how)])).map(
    (png) => pixelRows(png),
  );
  const off = p.map((row, y) =>
    Array.from({ length: row.length / 4 }, (_, x) =>
      [0, 1, 2, 3].some((k) => Math.abs(row[4 * x + k] - q[y][4 * x + k]) > 32),
    ),
  );
  let n = 0;
  for (let y = 1; y < off.length; y++)
    for (let x = 1; x < off[y].length; x++)
      if (off[y][x] && off[y][x - 1] && off[y - 1][x] && off[y - 1][x - 1]) n++;
  return n;
}

test("two overlapping fills that run opposite ways leave a hole unless turned", async () => {
  const [a, b] = [square(40, 40, 100), squareBack(90, 90, 100)];
  const path = (commands) => `<path d="${dataOf(commands)}" fill="#d9452b"/>`;
  const apart = path(a) + path(b);
  assert.ok((await changed(apart, path([...a, ...b]))) > 1000);
  assert.equal(
    await changed(apart, path([...oneWayRound(a), ...oneWayRound(b)])),
    0,
  );
});

const STEPS = 12;
/** shapes with every point moved, each edge followed as short lines */
const movedShapes = (shapes, move) =>
  shapes.map((shape) => {
    const width = Number(shape.attributes["stroke-width"] ?? 0);
    const lines = [];
    for (const c of shape.commands)
      c[0] === "M" ? lines.push([c]) : lines.at(-1).push(c);
    const points = [];
    const commands = lines.flatMap((line) => {
      const closed = line.at(-1)[0] === "Z";
      const edges = edgesOf(line);
      // the edge that closes an open line isn't drawn
      if (
        !closed &&
        edges.at(-1).b.join() === edges[0].a.join() &&
        line.length > 2
      )
        edges.pop();
      else if (!closed && line.length === 2) edges.length = 1;
      const run = [move(edges[0].a)];
      for (const { a, b, arc } of edges)
        for (let i = 1; i <= STEPS; i++) {
          let x = a[0] + ((b[0] - a[0]) * i) / STEPS;
          let y = a[1] + ((b[1] - a[1]) * i) / STEPS;
          if (arc && i < STEPS) {
            const k = arc.r / Math.hypot(x - arc.cx, y - arc.cy);
            x = arc.cx + (x - arc.cx) * k;
            y = arc.cy + (y - arc.cy) * k;
          }
          run.push(move([x, y]));
        }
      points.push(...run);
      if (closed) run.pop();
      return [
        ...run.map((p, i) => [i ? "L" : "M", ...p]),
        ...(closed ? [["Z"]] : []),
      ];
    });
    const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
    return {
      ...shape,
      commands,
      box: [
        Math.min(...xs) - 2 * width,
        Math.min(...ys) - 2 * width,
        Math.max(...xs) + 2 * width,
        Math.max(...ys) + 2 * width,
      ],
    };
  });
const MOVES = {
  "as it is": null,
  swollen: ([x, y]) => {
    const far = ((x - 120) ** 2 + (y - 120) ** 2) / 110 ** 2;
    const k = far >= 1 ? 1 : 1 + 0.5 * (1 - far) ** 2;
    return [120 + (x - 120) * k, 120 + (y - 120) * k];
  },
  waved: ([x, y]) => [x + 9 * Math.sin(y / 11), y],
};

/** shapes but those that follow an outline already in their path */
function once(shapes, paths) {
  // rounded only as far as the same line followed from either end may differ
  const near = (p) => p.map((v) => Math.round(v * 1000)).join();
  // an edge the same whichever way it is followed: from the lesser end, with the side it bends to
  const edge = ({ a, b, arc }) => {
    const [from, to] = [near(a), near(b)];
    const bend = arc ? (arc.ccw ? 1 : -1) : 0;
    return from < to ? `${from} ${to} ${bend}` : `${to} ${from} ${0 - bend}`;
  };
  const again = new Set();
  for (const { places } of paths) {
    const seen = new Set();
    for (const place of places) {
      const name = edgesOf(shapes[place].commands).map(edge).sort().join();
      if (seen.has(name)) again.add(place);
      seen.add(name);
    }
  }
  return shapes.filter((_, place) => !again.has(place));
}

// moved, those with the most shapes over each other and some of lines
const MOVED = [
  "rosette-12",
  "seigaiha",
  "scales",
  "shippo",
  "truchet",
  "hankin-8",
];
// the one pattern that draws a shape again over itself: painted by themselves its smoothed edges are laid twice, and in one
// path once, so what repeats is left out in a step of its own
const REPEATS = "rosette-12";
for (const [how, move] of Object.entries(MOVES))
  for (const name of move ? MOVED : NAMES) {
    let made;
    const drawings = () => {
      if (made) return made;
      const plain = shapesOf(name);
      assert.ok(plain, "it holds more than paths");
      const shapes = move ? movedShapes(plain, move) : plain;
      const paths = shared(shapes);
      if (move) assert.ok(paths.length < shapes.length);
      assert.ok(written(paths).length <= written(shapes).length);
      made = { shapes, paths, single: once(shapes, paths) };
      return made;
    };
    if (name !== REPEATS)
      test(`${name} ${how} looks the same in shared paths`, async () => {
        const { shapes, paths, single } = drawings();
        assert.equal(single.length, shapes.length, "it repeats an outline");
        assert.equal(await changed(written(shapes), written(paths)), 0);
      });
    else {
      for (const scale of [2, 3])
        test(`${name} ${how} fills the same at ${scale} times size without its repeats`, async () => {
          const { shapes, single } = drawings();
          assert.ok(single.length < shapes.length);
          assert.equal(
            await changed(written(shapes), written(single), {
              scale,
              smooth: false,
            }),
            0,
          );
        });
      test(`${name} ${how} without its repeats looks the same in shared paths`, async () => {
        const { paths, single } = drawings();
        assert.equal(await changed(written(single), written(paths)), 0);
      });
    }
  }

test("every engine puts the same shapes in the same paths", () => {
  assert.deepEqual(checksums(), CHECKSUMS);
});
