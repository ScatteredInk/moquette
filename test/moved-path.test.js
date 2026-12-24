// The curves fitted to a moved outline and the path data written for them. Distances are measured on points far closer
// together than those the fit follows.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { movePath, writePath } from "../src/moved-path.js";
import {
  CHECKSUMS,
  checksums,
  MOVES,
  OPTIONS,
  OUTLINES,
} from "./moved-outlines.js";

const TOLERANCE = OPTIONS.tolerance;
const still = MOVES.still;

const bezier = (points, t) => {
  let level = points;
  while (level.length > 1)
    level = level
      .slice(1)
      .map((p, i) => p.map((v, k) => level[i][k] + (v - level[i][k]) * t));
  return level[0];
};
const between = (n, at) => Array.from({ length: n + 1 }, (_, i) => at(i / n));
const along = (segments, n) =>
  segments.flatMap((s) => between(s.length === 2 ? 1 : n, (t) => bezier(s, t)));

/** the point at each t of an arc, by its angles */
function arc([x0, y0], [r0, large, sweep, x1, y1]) {
  const half = Math.hypot(x1 - x0, y1 - y0) / 2;
  const r = Math.max(r0, half);
  const off = Math.sqrt(Math.max(0, r * r - half * half)) / half;
  const side = large === sweep ? -1 : 1;
  const cx = (x0 + x1) / 2 - (side * off * (y1 - y0)) / 2;
  const cy = (y0 + y1) / 2 + (side * off * (x1 - x0)) / 2;
  const from = Math.atan2(y0 - cy, x0 - cx);
  let turn = Math.atan2(y1 - cy, x1 - cx) - from;
  if (sweep && turn < 0) turn += 2 * Math.PI;
  if (!sweep && turn > 0) turn -= 2 * Math.PI;
  return (t) => [
    cx + r * Math.cos(from + turn * t),
    cy + r * Math.sin(from + turn * t),
  ];
}
/** an outline moved, as points no more than 0.05 apart unless the move jumps, one list for each of its lines */
function dense(commands, move) {
  const lines = [];
  let here;
  let start;
  const follow = (at) => {
    const line = lines.at(-1);
    const add = (t0, a, t1, b, depth) => {
      if (spread(a, b) > 0.05 && depth < 12) {
        const m = (t0 + t1) / 2;
        const middle = move(at(m));
        add(t0, a, m, middle, depth + 1);
        add(m, middle, t1, b, depth + 1);
      } else line.push(b);
    };
    const points = between(200, (t) => [t, move(at(t))]);
    points.forEach(([t, p], i) => {
      if (i) add(...points[i - 1], t, p, 0);
    });
  };
  for (const [letter, ...v] of commands) {
    if (letter === "M") {
      start = v;
      lines.push([move(v)]);
    } else if (letter === "A") follow(arc(here, v));
    else {
      const points = [here];
      if (letter === "Z") points.push(start);
      for (let i = 0; i < v.length; i += 2) points.push([v[i], v[i + 1]]);
      follow((t) => bezier(points, t));
    }
    here = letter === "Z" ? start : v.slice(-2);
  }
  return lines;
}
const spread = ([ax, ay], [bx, by]) => Math.hypot(bx - ax, by - ay);
const offLine = ([px, py], [ax, ay], [bx, by]) => {
  const [x, y] = [bx - ax, by - ay];
  const square = x * x + y * y;
  const t = square
    ? Math.max(0, Math.min(1, ((px - ax) * x + (py - ay) * y) / square))
    : 0;
  return Math.hypot(px - ax - x * t, py - ay - y * t);
};
/** how far the farthest of some points is from a line through others */
function farthest(points, line) {
  const size = 1;
  const cells = new Map();
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const of = (k, f) => Math.floor(f(a[k], b[k]) / size);
    for (let x = of(0, Math.min) - 1; x <= of(0, Math.max) + 1; x++)
      for (let y = of(1, Math.min) - 1; y <= of(1, Math.max) + 1; y++) {
        const key = `${x},${y}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(i);
      }
  }
  let most = 0;
  for (const p of points) {
    let least = Infinity;
    const near = cells.get(p.map((v) => Math.floor(v / size)).join()) ?? [];
    for (const i of near)
      least = Math.min(least, offLine(p, line[i - 1], line[i]));
    most = Math.max(most, least);
  }
  return most;
}

/** the lines of path data as absolute points, each segment [from, …, to], read as SVG reads it */
function read(d) {
  const lines = [];
  let here = [0, 0];
  for (const [, letter, text] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const n = (text.match(/-?(\d+\.?\d*|\.\d+)/g) ?? []).map(Number);
    const line = lines.at(-1);
    const to = (...points) => {
      const s = [here, ...points.map((p) => p.map((v, k) => v + here[k]))];
      line.segments.push(s);
      here = s.at(-1);
    };
    if (letter === "M") {
      here = n;
      lines.push({ start: n, segments: [], closed: false });
    } else if (letter === "z") line.closed = true;
    else if (letter === "h") for (const v of n) to([v, 0]);
    else if (letter === "v") for (const v of n) to([0, v]);
    else {
      const size = { l: 2, c: 6 }[letter];
      assert.ok(size && n.length % size === 0, `${letter}${text}`);
      for (let i = 0; i < n.length; i += size) {
        const p = n.slice(i, i + size);
        to(
          ...Array.from({ length: size / 2 }, (_, k) =>
            p.slice(2 * k, 2 * k + 2),
          ),
        );
      }
    }
  }
  return lines;
}
const write = (commands, move = still, options = {}) =>
  movePath(commands, move, OPTIONS).map((line) =>
    writePath(line, { places: 1, ...options }),
  );
const cases = Object.entries(MOVES).flatMap(([by, move]) =>
  Object.entries(OUTLINES).map(([name, commands]) => ({
    name: `${name}, ${by}`,
    commands,
    move,
  })),
);

/** outlines whose curves go wrong if one check of the fit is left out */
const HARD = [
  // a curve drawn across a jump
  [
    "tear",
    [
      ["M", 72, 21],
      ["C", 101, 10, 120, 195, 202, 147],
    ],
  ],
  // a corner rounded off
  [
    "fine comb",
    [
      ["M", 86, 193],
      ["L", 118, 45],
    ],
  ],
  // a fold within a step whose two ends are moved close together
  [
    "fold",
    [
      ["M", 82, 8],
      ["A", 60, 0, 1, 182, 130],
    ],
  ],
  // a corner with a long step on one side of it and a short one on the other
  [
    "fine comb",
    [
      ["M", 45, 157],
      ["A", 60, 0, 1, 129, 113],
    ],
  ],
  // a curve that runs ahead of the outline round a tight bend
  [
    "fine comb",
    [
      ["M", 130, 86],
      ["L", 217, 129],
    ],
  ],
].map(([by, commands]) => ({
  name: `${JSON.stringify(commands)}, ${by}`,
  commands,
  move: MOVES[by],
}));

/** draws an outline in to the middle of the page, across it and down it */
const drawnIn =
  (across, down) =>
  ([x, y]) => [120 + (x - 120) * across, 120 + (y - 120) * down];
/** tight turns back, whose ends a curve cuts off if it runs ahead of the outline there */
const TIGHT = [
  [
    [
      ["M", 185, 192.2],
      ["C", 58.6, 105.2, 165.04709186963737, 205.24842932149767, 91.9, 129.8],
    ],
    drawnIn(0.1, 0.1),
  ],
  [
    [
      ["M", 162.1, 90.7],
      ["C", 79, 170.5, 145.5, 75.9, 125.5, 163.7],
    ],
    drawnIn(0.1, 0.1),
  ],
  [
    [
      ["M", 106.17, 140.94],
      ["C", 104.61, 121.92, 110.77, 142.09, 134.91, 101.04],
    ],
    drawnIn(1, 0.01),
  ],
].map(([commands, move]) => ({
  name: `${JSON.stringify(commands)}, drawn in`,
  commands,
  move,
}));

test("slight kinks closer together than a step add little to the tolerance", () => {
  const kinks = ([x, y]) => [x, y + 0.6 * Math.abs(((x / 7) % 1) - 0.5)];
  for (const commands of [
    [
      ["M", 59.2, 94.8],
      ["C", 28.9, 58.3, 61.28940477110446, 79.3467468444258, 230.4, 148],
      ["L", 37.8, 208.7],
    ],
    [
      ["M", 230.2, 56.3],
      ["C", 29.8, 118.1, 45.9, 140.3, 71.7, 176.8],
    ],
  ]) {
    const [{ segments }] = movePath(commands, kinks, OPTIONS);
    const [moved] = dense(commands, kinks);
    const missed = farthest(moved, along(segments, 60));
    assert.ok(missed < 0.25, `${missed} from the curves`);
  }
});

test("a straight line much enlarged is still one line", () => {
  const [{ segments }] = movePath(
    [
      ["M", 0, 0],
      ["L", 120, 50],
    ],
    ([x, y]) => [x * 5000, y * 5000],
    OPTIONS,
  );
  assert.equal(segments.length, 1);
});

test("curves lie within the tolerance of the moved outline", () => {
  for (const { name, commands, move } of [...cases, ...HARD, ...TIGHT]) {
    const lines = movePath(commands, move, OPTIONS);
    dense(commands, move).forEach((moved, i) => {
      const fitted = along(lines[i].segments, 60);
      const missed = farthest(moved, fitted);
      assert.ok(missed <= TOLERANCE, `${name}: ${missed} from the curves`);
      const strayed = farthest(fitted, moved);
      assert.ok(strayed <= TOLERANCE, `${name}: ${strayed} from the outline`);
    });
  }
});

/** the page as a sheet of small squares whose corners are moved about, which creases and folds it */
function crumpled([x, y]) {
  const [i, j] = [Math.floor(x / 5), Math.floor(y / 5)];
  const [u, w] = [x / 5 - i, y / 5 - j];
  const at = (a, b) => {
    const h = (a * 374761393 + b * 668265263 + 7 * 69069) | 0;
    const k = Math.imul(h ^ (h >>> 13), 1274126177);
    return (((k ^ (k >>> 16)) >>> 0) / 4294967296 - 0.5) * 20;
  };
  const by = (s) =>
    (at(i, j + s) * (1 - u) + at(i + 1, j + s) * u) * (1 - w) +
    (at(i, j + 1 + s) * (1 - u) + at(i + 1, j + 1 + s) * u) * w;
  return [x + by(0), y + by(1000)];
}

test("a handle is no longer than the run its curve follows", () => {
  const crease = [
    ["M", 221, 33],
    ["L", 80, 184],
  ];
  const lines = [
    ...movePath(crease, crumpled, { tolerance: TOLERANCE, step: 6 }),
    ...cases.flatMap(({ commands, move }) => movePath(commands, move, OPTIONS)),
  ];
  let curves = 0;
  for (const { segments, points } of lines) {
    const place = (p) => points.findIndex(([x, y]) => x === p[0] && y === p[1]);
    for (const s of segments) {
      if (s.length === 2) continue;
      const [i, j] = [place(s[0]), place(s[3])];
      // a point met twice doesn't say which run this is
      if (i < 0 || j <= i) continue;
      let run = 0;
      for (let k = i + 1; k <= j; k++) run += spread(points[k - 1], points[k]);
      const most = Math.max(spread(s[0], s[1]), spread(s[2], s[3]));
      assert.ok(most <= run * 1.000001, `${most} in a run of ${run}`);
      curves++;
    }
  }
  assert.ok(curves > 0);
});

test("a line is drawn across a jump, and no curve near it leaves the page", () => {
  const across = movePath(
    [
      ["M", 20, 120],
      ["L", 220, 130],
    ],
    MOVES.tear,
    OPTIONS,
  )[0];
  const long = across.segments.filter(
    (s) => Math.abs(s.at(-1)[1] - s[0][1]) > 20,
  );
  assert.equal(long.length, 1);
  assert.equal(long[0].length, 2);
  assert.ok(spread(...long[0]) < 25.5, "the line spans the jump only");
  // close by the point everything is pushed out from, on both sides of it
  for (const off of [1e-9, 1e-6, 1e-3, 0.02, 0.1, 0.3, 1, 3]) {
    const [line] = movePath(
      [
        ["M", 0, 100 + off],
        ["L", 240, 100 + off],
      ],
      MOVES.drop,
      OPTIONS,
    );
    for (const [x, y] of along(line.segments, 60))
      assert.ok(
        x > -30 && x < 260 && y >= 100 && y < 165,
        `${x}, ${y} from a line ${off} off the centre`,
      );
  }
});

test("a curve never rounds off a corner the move makes", () => {
  const { segments } = movePath(
    [
      ["M", 20, 200],
      ["Q", 120, 120, 220, 200],
    ],
    MOVES.fold,
    OPTIONS,
  )[0];
  // the fold is at x = 120, where the curve is at its top
  const tip = MOVES.fold([120, 160]);
  const nearest = Math.min(...segments.map((s) => spread(s.at(-1), tip)));
  assert.ok(nearest <= TOLERANCE, `${nearest} from the fold`);
});

test("two outlines with an edge in common are given the same curves along it", () => {
  const edges = [
    [
      ["L", 180, 60],
      ["L", 60, 90],
    ],
    [
      ["A", 90, 0, 1, 180, 60],
      ["A", 90, 0, 0, 60, 90],
    ],
    [
      ["C", 80, 20, 150, 10, 180, 60],
      ["C", 150, 10, 80, 20, 60, 90],
    ],
    [
      ["Q", 100, 10, 180, 60],
      ["Q", 100, 10, 60, 90],
    ],
  ];
  for (const [there, back] of edges)
    for (const move of Object.values(MOVES)) {
      const fit = (from, edge) =>
        movePath([["M", ...from], edge], move, OPTIONS)[0].segments;
      const returned = fit([180, 60], back)
        .map((s) => s.slice().reverse())
        .reverse();
      assert.deepEqual(returned, fit([60, 90], there));
    }
});

test("the path written ends each segment where it was fitted, however many there are", () => {
  for (const { name, commands, move } of cases)
    for (const line of movePath(commands, move, OPTIONS)) {
      const [written] = read(writePath(line, { places: 1 }));
      const ends = written.segments.map((s) => s.at(-1));
      let next = 0;
      for (const s of line.segments) {
        // segments that round to nothing are left out, and "z" draws a last straight one
        const found = ends.findIndex(
          (p, i) => i >= next && spread(p, s.at(-1)) <= 0.0708,
        );
        if (found >= 0) next = found + 1;
      }
      assert.equal(next, ends.length, name);
      const last = ends.at(-1) ?? written.start;
      const fitted = line.segments.at(-1).at(-1);
      if (!line.closed) assert.ok(spread(last, fitted) <= 0.0708, name);
    }
  // a thousand steps that each round down
  const steps = [["M", 0, 0]];
  for (let i = 1; i <= 1000; i++) steps.push(["L", i * 1.04, (i % 2) * 5]);
  const [{ segments }] = read(write(steps)[0]);
  assert.ok(spread(segments.at(-1).at(-1), [1040, 0]) < 0.0708);
});

test("a closed outline is still closed once it is rounded", () => {
  for (const { name, commands, move } of cases) {
    if (commands.at(-1)[0] !== "Z") continue;
    const [line] = movePath(commands, move, OPTIONS);
    assert.deepEqual(line.segments[0][0], line.segments.at(-1).at(-1), name);
    const [written] = read(writePath(line, { places: 1 }));
    assert.ok(written.closed, name);
    // "z" draws no more than the last segment, and nothing if that is a curve
    const gap = spread(written.segments.at(-1).at(-1), written.start);
    const last = line.segments.at(-1);
    const drawn = last.length === 2 ? spread(...last) : 0;
    assert.ok(Math.abs(gap - drawn) <= 0.1415, `${name}: ${gap}, ${drawn}`);
  }
});

test("path data is written in its shortest form", () => {
  assert.deepEqual(write(OUTLINES.square), ["M60 60h120v120h-120z"]);
  const d = (...points) =>
    write(points.map((p, i) => [i ? "L" : "M", ...p])).join("");
  assert.equal(d([0.5, 0.25], [1, 0.75], [0.25, -1]), "M.5.3l.5.5-.7-1.8");
  assert.equal(d([1, 2], [11, 12.5], [21.5, 15]), "M1 2l10 10.5 10.5 2.5");
  assert.equal(d([-0.04, 3], [-0.04, 0], [0.01, -5]), "M0 3v-3-5");
  const [line] = movePath(OUTLINES.circle, still, OPTIONS);
  assert.match(writePath(line, { places: 3 }), /\.\d{3}/);
  assert.doesNotMatch(writePath(line, { places: 0 }), /\./);
});

test("empty, tiny, straight and coincident lines are followed", () => {
  assert.deepEqual(movePath([], still, OPTIONS), []);
  assert.deepEqual(write([["Z"]]), []);
  // an "M" alone draws nothing
  assert.deepEqual(write([["M", 5, 5]]), [""]);
  // a line with no length draws its caps, and a shape with no size draws nothing
  const dot = [
    ["M", 5, 5],
    ["L", 5, 5],
  ];
  assert.deepEqual(write(dot), ["M5 5h0"]);
  assert.deepEqual(write([...dot, ["Z"]]), [""]);
  const speck = [["M", 50, 50], ["L", 50.01, 50], ["L", 50.01, 50.01], ["Z"]];
  assert.deepEqual(write(speck), [""]);
  assert.match(write(speck, still, { places: 3 })[0], /^M50 50h\.01v\.01z$/);
  // points one on another, and an arc and a curve that go nowhere
  const stacked = [
    ["M", 10, 10],
    ["L", 10, 10],
    ["A", 5, 0, 1, 10, 10],
    ["C", 10, 10, 10, 10, 10, 10],
    ["L", 40, 10],
    ["L", 40, 10],
  ];
  assert.deepEqual(write(stacked), ["M10 10h30"]);
  // an arc of no radius is a line
  assert.deepEqual(
    write([
      ["M", 0, 0],
      ["A", 0, 0, 1, 9, 0],
    ]),
    ["M0 0h9"],
  );
  // everything moved to one point
  assert.deepEqual(
    write(OUTLINES.square, () => [7, 7]),
    [""],
  );
  assert.deepEqual(
    write(OUTLINES["two lines"], () => [7, 7]),
    ["M7 7h0", "M7 7h0"],
  );
  // a stretch of the outline held still
  const held = ([x, y]) => [
    Math.max(100, x),
    y + Math.max(0, x - 100) ** 2 / 90,
  ];
  const [stuck] = movePath(
    [
      ["M", 40, 50],
      ["L", 180, 50],
    ],
    held,
    OPTIONS,
  );
  const [slid] = dense(
    [
      ["M", 40, 50],
      ["L", 180, 50],
    ],
    held,
  );
  assert.ok(farthest(slid, along(stuck.segments, 60)) <= TOLERANCE);
  for (const move of Object.values(MOVES))
    for (const commands of [dot, speck, stacked])
      for (const d of write(commands, move)) assert.doesNotMatch(d, /NaN|Inf/);
});

test("a curve that comes to a point keeps it", () => {
  const cusp = [
    ["M", 20, 100],
    ["C", 180, 20, 20, 20, 180, 100],
  ];
  for (const move of [still, MOVES.comb, MOVES.swell]) {
    const [line] = movePath(cusp, move, OPTIONS);
    const [moved] = dense(cusp, move);
    const missed = farthest(moved, along(line.segments, 60));
    assert.ok(missed <= TOLERANCE, `${missed} from the curves`);
  }
});

test("each segment starts exactly where the last one ends", () => {
  // 0.7 + (0.1 − 0.7) isn't 0.1
  const commands = [
    ["M", 0.7, 0.3],
    ["L", 0.1, 90.1],
    ["Q", 60.3, 9.7, 80.1, 0.7],
    ["A", 50.3, 0, 1, 0.7, 0.3],
    ["Z"],
  ];
  for (const move of Object.values(MOVES)) {
    const [{ segments }] = movePath(commands, move, OPTIONS);
    segments.forEach((s, i) => {
      assert.deepEqual(s[0], segments.at(i - 1).at(-1));
    });
    for (const at of [
      [0.7, 0.3],
      [0.1, 90.1],
      [80.1, 0.7],
    ])
      assert.ok(segments.some((s) => `${s[0]}` === `${move(at)}`));
  }
});

test("a line begun after a closed one starts where that did", () => {
  const lines = movePath([...OUTLINES.square, ["L", 100, 100]], still, OPTIONS);
  assert.deepEqual(
    lines.map((line) => writePath(line, { places: 1 })),
    ["M60 60h120v120h-120z", "M60 60l40 40"],
  );
});

test("what is wholly past a side of the view is drawn straight or left out", () => {
  const view = [0, 0, 100, 100];
  const trimmed = (commands) => write(commands, still, { view }).join("");
  assert.equal(
    trimmed([
      ["M", 50, 50],
      ["L", 120, 60],
      ["L", 130, 20],
      ["L", 150, 70],
      ["L", 50, 80],
      ["Z"],
    ]),
    "M50 50l70 10 30 10-100 10z",
  );
  assert.equal(
    trimmed([
      ["M", 110, 0],
      ["A", 20, 0, 1, 150, 0],
    ]),
    "",
  );
  // past one side and then another, which are not one run: a straight line would cut the corner off
  assert.equal(
    trimmed([
      ["M", 50, 50],
      ["L", 120, 50],
      ["L", 140, 60],
      ["L", 60, 140],
      ["L", 50, 120],
      ["L", 50, 50],
    ]),
    "M50 50h70l20 10-80 80-10-20v-70",
  );
  for (const { name, commands, move } of cases)
    for (const line of movePath(commands, move, OPTIONS)) {
      const box = [70, 70, 170, 170];
      const whole = writePath(line, { places: 1 });
      const part = writePath(line, { places: 1, view: box });
      assert.ok(part.length <= whole.length, name);
      const shown = (d) =>
        read(d)
          .flatMap((l) => l.segments)
          .filter((s) => !beyond(s, box))
          .map((s) => s.map((p) => p.map((v) => v.toFixed(4))));
      if (part) assert.deepEqual(shown(part), shown(whole), name);
      else assert.ok(beyond(line.segments.flat(), box), name);
    }
});
const beyond = (points, [left, top, right, bottom]) =>
  points.every(([x]) => x < left + 0.05) ||
  points.every(([, y]) => y < top + 0.05) ||
  points.every(([x]) => x > right - 0.05) ||
  points.every(([, y]) => y > bottom - 0.05);

test("a point moved nowhere is an error", () => {
  const message =
    /^Error: the point 60, 60 was moved to NaN, 1, which isn't a point$/;
  assert.throws(
    () => movePath(OUTLINES.square, () => [NaN, 1], OPTIONS),
    message,
  );
});

test("every engine writes the same paths", () => {
  assert.deepEqual(checksums(), CHECKSUMS);
});

test("only sums that every engine rounds alike are used", () => {
  const source = readFileSync(
    new URL("../src/moved-path.js", import.meta.url),
    "utf8",
  );
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "");
  const allowed = ["sqrt", "abs", "min", "max", "floor", "round"];
  for (const [, name] of code.matchAll(/Math\s*\.\s*(\w+)/g))
    assert.ok(allowed.includes(name), `Math.${name}`);
  assert.doesNotMatch(code, /\*\*|\{[^}]*\}\s*=\s*Math|Math\s*\[/);
});
