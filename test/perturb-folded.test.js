// A fill that a bend folds over itself is painted whole: beside the same shape cut into small pieces, each moved by its
// corners, no place it covers is left open, whatever holds, clips, fades or prints it.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as moquette from "../src/index.js";
import { frameOf, movePoint, movesOf } from "../src/moves.js";
import { cellsIn } from "../src/patterns.js";
import { bendDrawing } from "../src/bend.js";
import { bend } from "./perturb-cases.js";
import { pixelRows } from "./pixel.js";
import { changed, drawn, keepingLast, SIZE, svgOf } from "./small-cases.js";

const {
  beside,
  cutout,
  distance,
  dome,
  ground,
  layers,
  line,
  multiply,
  perturb,
  ramp,
  repeat,
  shape,
  subdivide,
  toPng,
} = moquette;

const ZOOM = 2,
  WIDTH = SIZE * ZOOM;
const pixelsOf = async (body) =>
  Uint8Array.from(
    Buffer.concat(pixelRows(await toPng(svgOf(body), { width: WIDTH }))),
  );
const RIGHT = beside(270, [0, 0]),
  BELOW = beside(0, [0, 0]);
/** the library's perturbations strong enough to fold, and two in turn; a drift never does */
const FOLDS = {
  "a tine that stops short": [
    [
      "tine",
      { strength: multiply(0.4, dome(beside(0, [0, 0.4]), 0.25)), reach: 0.15 },
    ],
  ],
  "a comb that stops short": [
    ["comb", { strength: multiply(1, ramp(BELOW, 0.6, 0.3)) }],
  ],
  "a wave in one place": [
    ["wave", { strength: multiply(0.3, dome(distance([0.6, 0.4]), 0.35)) }],
  ],
  "a stir on one side": [
    ["stir", { strength: multiply(300, ramp(RIGHT, 0.45, 0.55)) }],
  ],
  "a strong fisheye": [["fisheye", { strength: 2.5 }]],
  "a tilt that stops short": [
    ["tilt", { strength: multiply(2, ramp(BELOW, 1, 0.75)) }],
  ],
  "curls on one side": [
    ["curls", { strength: multiply(250, ramp(RIGHT, 0.45, 0.5)) }],
  ],
  "a comb, then a fisheye": [
    ["comb", { strength: multiply(1, ramp(BELOW, 0.6, 0.3)) }],
    ["fisheye", { strength: 2 }],
  ],
};
/** shapes of one colour with gaps between them: how many across, the kind and the size */
const SHEETS = [
  [6, "square", 0.7],
  [2, "circle", 0.9],
  // it holds the whole of a fisheye's fold, and is carried out past its own outline
  [1, "circle", 0.9],
];
const within = (nodes, child) =>
  nodes.reduce(
    (held, [name, settings]) => perturb(name, settings, held),
    child,
  );
const sheetOf = ([across, kind, size], colour = "a", lattice = "square") =>
  repeat({ lattice, across }, shape(kind, { size, colour }));

/** whether a piece lies the other way up, by its corners in turn */
const isTurned = ([a, b, c, d]) =>
  (c[0] - a[0]) * (d[1] - b[1]) - (c[1] - a[1]) * (d[0] - b[0]) < 0;
/** a sheet's shapes in pieces, each moved by its corners: those that begin in the region, or all round a wrap */
function inPieces([across, kind, size], nodes) {
  const frame = frameOf({ w: SIZE, h: SIZE, m: [1, 0, 0, 1, 0, 0] }),
    ctx = { key: "", pkey: "", idx: {}, params: {}, seed: "s" },
    { moves } = movesOf(
      nodes.map(([name, settings]) => ({ name, settings })),
      frame,
      ctx,
      assert.fail,
      { cells: cellsIn, past: [1, 1, 1, 1] },
    ),
    place = nodes.findIndex(([name]) => name === "wrap"),
    cell = SIZE / across,
    half = (size * cell) / 2,
    // small enough to lie close to where all of each goes
    n = Math.ceil((place < 0 ? 3 : 2) * half),
    s = (2 * half) / n,
    // the strip of a wrap: cells once round, and rows upward from its bottom edge, to outside the region
    [columns, first, last] =
      place < 0
        ? [across, 0, across]
        : [across * nodes[place][1].round, -across, 0];
  /** where a point goes: nowhere when it is past an end of the strip once it comes to be rolled */
  const move =
    place < 0
      ? movePoint(frame, moves)
      : (p) => {
          const rolled = moves.reduce(
            ([x, y], one, i) =>
              i === place && (x < 0 || x > nodes[place][1].round)
                ? [Number.NaN, 0]
                : one([x, y]),
            p.map((c) => c / SIZE),
          );
          return rolled.map((c) => c * SIZE);
        };
  const found = new Set();
  for (let i = 0; i < columns; i++)
    for (let j = first; j < last; j++) {
      // the corners of the pieces, each moved once
      const at = (k) => k * s - half,
        moved = Array.from({ length: (n + 1) * (n + 1) }, (_, k) =>
          move([
            (i + 0.5) * cell + at(k % (n + 1)),
            (j + 0.5) * cell + at(Math.floor(k / (n + 1))),
          ]),
        );
      for (let a = 0; a < n; a++)
        for (let b = 0; b < n; b++) {
          if (
            kind === "circle" &&
            Math.hypot(at(a) + s / 2, at(b) + s / 2) > half
          )
            continue;
          const k = b * (n + 1) + a,
            corners = [k, k + 1, k + n + 2, k + n + 1].map((k) => moved[k]);
          if (corners.some(([p, q]) => p > 0 && q > 0 && p < SIZE && q < SIZE))
            // to a tenth of a unit, where many of those made small are one
            found.add(
              `${isTurned(corners) ? 1 : 0}M${corners.map((p) => p.map((c) => c.toFixed(1)).join(" ")).join("L")}Z`,
            );
        }
    }
  // those turned over are in a path of their own, so that none cancels another
  const paths = ["", ""];
  for (const one of found) paths[one[0]] += one.slice(1);
  return paths
    .map(
      (d) =>
        `<path d="${d}" fill="#e9a23b" stroke="#e9a23b" stroke-width=".25"/>`,
    )
    .join("");
}
/** how many pixels are the ground's where the pieces, and all their neighbours, are painted */
function openIn(drawing, pieces) {
  const painted = (i) => pieces[i + 2] < 64 && pieces[i + 1] > 155;
  let open = 0;
  for (let y = 2; y < WIDTH - 2; y++)
    for (let x = 2; x < WIDTH - 2; x++) {
      const at = 4 * (y * WIDTH + x);
      if (drawing[at + 2] < 100 && drawing[at + 1] > 120) continue;
      let whole = true;
      for (let j = -2; whole && j <= 2; j++)
        for (let i = -2; whole && i <= 2; i++)
          whole = painted(at + 4 * (j * WIDTH + i));
      if (whole) open++;
    }
  return open;
}

// the pieces are painted in one test and compared in the next ones, so that none takes long
const paintedIn = keepingLast(({ sheet, nodes }) =>
  pixelsOf(inPieces(sheet, nodes)),
);
const testPieces = (name, cut) =>
  test(`a sheet's pieces cover places, for a folded fill to be open in: ${name}`, async () => {
    const pieces = await paintedIn(cut);
    assert.ok(openIn(new Uint8Array(pieces.length), pieces) > 0);
  });

// discs under one of them: each piece is moved, which takes a while
for (const [fold, nodes] of Object.entries(FOLDS))
  for (const sheet of nodes === FOLDS["a strong fisheye"]
    ? SHEETS
    : [SHEETS[0]]) {
    const name = `${fold}, ${sheet[1]}, ${sheet[0]} across`,
      cut = { sheet, nodes },
      bent = within(nodes, sheetOf(sheet));
    testPieces(name, cut);
    test(`a folded fill is painted whole: ${name}`, async () => {
      const budget = { n: 0 },
        body = drawn(bent, { budget });
      assert.equal(openIn(await pixelsOf(body), await paintedIn(cut)), 0);
      assert.ok(budget.mended > 0);
    });
    test(`a folded fill is painted whole with nothing left to write it small with: ${name}`, async () => {
      const budget = { n: 0, allowed: { left: 0, hiding: 0 } },
        body = drawn(bent, { budget });
      assert.equal(openIn(await pixelsOf(body), await paintedIn(cut)), 0);
    });
  }

const FISHEYE = ["fisheye", { strength: 2.5 }],
  WRAP = ["wrap", { round: 4, inner: 0.2 }];
/** folds in the strip of a wrap, and of what is rolled, each with its sheet */
const ROLLED = {
  "a fisheye in a wrap": [
    [2, "square", 0.9],
    [FISHEYE, WRAP],
  ],
  "a wrap in a fisheye": [
    [1, "circle", 0.9],
    [WRAP, FISHEYE],
  ],
  "a comb in a wrap in a fisheye": [
    [1, "circle", 0.9],
    [
      ["comb", { strength: multiply(0.5, ramp(BELOW, 0.8, 0.2)) }],
      WRAP,
      FISHEYE,
    ],
  ],
};
for (const [name, [sheet, nodes]] of Object.entries(ROLLED)) {
  const cut = { sheet, nodes };
  testPieces(name, cut);
  test(`a folded fill is painted whole: ${name}`, async () => {
    const bent = drawn(within(nodes, sheetOf(sheet)));
    assert.equal(openIn(await pixelsOf(bent), await paintedIn(cut)), 0);
  });
}

/** the same picture rolled from elsewhere: what the strip holds is moved along it, and the wrap turned back by as much */
const TURNED = {
  "a shape that crosses the strip's ends": [
    [0.9, 0],
    [0.5, 72],
  ].map(([x, from]) =>
    within(
      [
        ["wrap", { round: 1, inner: 0.1, from }],
        ["fisheye", { strength: 2.5, at: [1, 0.5] }],
      ],
      repeat(
        { across: 2 },
        shape("square", { size: 0.9, colour: "a", at: [x, 0.5] }),
      ),
    ),
  ),
  "cells that cross the strip's ends": [20, 110].map((from) =>
    within(
      [["wrap", { round: 2, from }], FISHEYE],
      sheetOf([2, "circle", 1.1], "a", "brick"),
    ),
  ),
};
for (const [name, two] of Object.entries(TURNED))
  test(`a fold in a wrap is painted whole wherever its strip begins: ${name}`, async () => {
    const [p, q] = await Promise.all(two.map((one) => pixelsOf(drawn(one))));
    assert.equal(changed(p, q, WIDTH, 3), 0);
  });

test("folds at both ends of a wrap's strip, alike, are painted alike", async () => {
  const pattern = within(
      [
        ["fisheye", { strength: 2.5, at: [0, 0.5] }],
        ["fisheye", { strength: 2.5, at: [1, 0.5] }],
        ["wrap", { round: 1, inner: 0.25 }],
      ],
      sheetOf([2, "circle", 1.1], "a", "brick"),
    ),
    pixels = await pixelsOf(drawn(pattern)),
    row = 4 * WIDTH,
    flipped = pixels.map(
      (_, i) =>
        pixels[pixels.length - row * (Math.floor(i / row) + 1) + (i % row)],
    );
  assert.equal(changed(pixels, flipped, WIDTH, 3), 0);
});

test("painting a fold at a strip's ends whole never makes a drawing pass the limit on work", () => {
  const pattern = within(
      [
        ["fisheye", { strength: 2.5, at: [0, 0.5] }],
        ["wrap", { round: 2, inner: 0.2 }],
      ],
      shape("circle", { size: 0.9, colour: "a" }),
    ),
    budget = { n: 0 };
  drawn(pattern, { budget });
  const plain = budget.work - budget.mended,
    begun = 40000000 - plain - 1000,
    near = { n: 0, work: begun };
  drawn(pattern, { budget: near });
  // however much of it there is room for, none counts as the drawing's own
  assert.ok(near.mended < budget.mended);
  assert.ok(Math.abs(near.work - near.mended - begun - plain) < 1);
});

test("folded cells that bend alike are written once", () => {
  const cells = (leftOut) =>
    drawn(
      within(FOLDS["a comb that stops short"], sheetOf([2, "circle", 0.9])),
      { leftOut },
    );
  assert.match(cells([]), /<use /);
  assert.ok(cells([]).length < 0.8 * cells(["copies"]).length);
});

/** how many colours fill more than a line's width of a picture */
function wideTones(pixels) {
  const tones = new Map();
  for (let i = 0; i < pixels.length; i += 4) {
    const tone = pixels.slice(i, i + 3).join(" ");
    tones.set(tone, (tones.get(tone) ?? 0) + 1);
  }
  return [...tones.values()].filter((n) => n > WIDTH).length;
}
const strong = (child) => perturb("fisheye", { strength: 2.5 }, child),
  squares = sheetOf(SHEETS[0]);
/** that two drawings are one picture: no square of 3 by 3 pixels differs */
const alike = async (a, b) =>
  assert.equal(changed(await pixelsOf(a), await pixelsOf(b), WIDTH, 3), 0);

test("a folded shape that clips what it holds shows all of it", async () => {
  const holds = repeat(
    { across: 6 },
    shape("square", { size: 0.7 }, ground("a")),
  );
  await alike(drawn(strong(holds)), drawn(strong(squares)));
});

test("a hole that is folded shows all of what it holds, as a shape there would", async () => {
  const round = { at: [0.78, 0.5], size: 0.3 };
  const hole = perturb(
    "drop",
    { ...round, shape: "circle", holds: ground("c") },
    ground("a"),
  );
  await alike(
    drawn(strong(hole)),
    drawn(
      strong(layers(ground("a"), shape("circle", { ...round, colour: "c" }))),
    ),
  );
});

test("a folded hole in a wrap, or round one, shows all of what it holds", async () => {
  const hole = (settings, child) =>
      perturb(
        "drop",
        { ...settings, shape: "circle", holds: ground("c") },
        child,
      ),
    round = { at: [0.78, 0.5], size: 0.3 };
  await alike(
    drawn(strong(hole(round, perturb("wrap", {}, ground("a"))))),
    drawn(strong(hole(round, ground("a")))),
  );
  const inStrip = [
    ["fisheye", { strength: 2.5, at: [0.5, 0.25] }],
    ["wrap", { round: 1 }],
  ];
  await alike(
    drawn(within(inStrip, hole({ at: [0.78, 0.25], size: 0.2 }, ground("a")))),
    drawn(
      within(
        inStrip,
        layers(
          ground("a"),
          // a shape's place is measured from the top
          shape("circle", { at: [0.78, 0.75], size: 0.2, colour: "c" }),
        ),
      ),
    ),
  );
});

for (const by of ["lift", "engrave"])
  test(`a folded hole whose pattern an image bends is painted whole: ${by}`, async () => {
    const squares = layers(
        ground("b"),
        repeat({ across: 24 }, shape("square", { size: 0.5, colour: "a" })),
      ),
      pixels = await pixelsOf(
        drawn(
          within(
            [
              ["drop", { size: 0.6, shape: "circle", holds: squares }],
              [by, { image: "inset" }],
              ["fisheye", { strength: 2.5 }],
            ],
            squares,
          ),
        ),
      );
    // the grounds leave nothing of what is under the drawing in sight
    let open = 0;
    for (let i = 0; i < pixels.length; i += 4)
      if (pixels[i] > 230 && pixels[i + 1] < 120 && pixels[i + 2] > 120) open++;
    assert.equal(open, 0);
  });

test("a folded fill without an outline shows no line where it lies double", async () => {
  // the rules of a subdivide are fills without one
  const ruled = subdivide(
    { depth: 2, ratio: 0.5, rule: 0.3, ruleColour: "a" },
    ground("a"),
  );
  const pixels = await pixelsOf(drawn(strong(layers(ground("c"), ruled))));
  let other = 0;
  for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 1] < 150) other++;
  assert.equal(other, 0);
});

test("a folded fill that is faded is as faint where it lies double", async () => {
  const one = shape("square", { size: 0.5, colour: "a", at: [0.7, 0.7] });
  const apart = drawn(strong({ ...one, opacity: 0.5 }));
  assert.match(apart, /<g opacity="0.5"[^>]*><path[^>]*\/><path/);
  await alike(apart, drawn({ ...strong(one), opacity: 0.5 }));
  // two tones and no third: the ground, and the fill once over it
  assert.equal(wideTones(await pixelsOf(apart)), 2);
});

test("a folded ink prints once", async () => {
  const print = async (overprint) => {
    const pattern = layers(
      ground("b"),
      cutout({
        shape: "square",
        at: [0.7, 0.7],
        size: 0.5,
        colour: "a",
        overprint,
      }),
    );
    const svg = bend(moquette, strong(pattern), [SIZE, SIZE]);
    return Uint8Array.from(
      Buffer.concat(pixelRows(await toPng(svg, { width: WIDTH }))),
    );
  };
  const [plain, inks, all] = await Promise.all(
    [false, "inks", "all"].map(print),
  );
  assert.equal(changed(plain, inks, WIDTH, 3), 0);
  assert.equal(wideTones(all), 2);
});

for (const overprint of [false, "all"])
  test(`the clip of an ink bent twice shows all of it where it is folded, and no more: overprint ${overprint}`, async () => {
    // each ink is larger than its cell, and cut at the cell's edge: together they fill the region once
    const cell = layers(
      ground("b"),
      perturb(
        "stir",
        {},
        cutout({ shape: "square", size: 1.4, colour: "a", overprint }),
      ),
    );
    const pattern = strong(repeat({ across: 3 }, cell)),
      svg = bend(moquette, pattern, [SIZE, SIZE]),
      png = await toPng(svg, { width: WIDTH });
    // but for the lines where cells meet, which are thinner than a pixel, all of it is the colour of the middle
    const pixels = Buffer.concat(pixelRows(png)),
      middle = 4 * (WIDTH / 2) * (WIDTH + 1);
    let other = 0;
    for (let i = 0; i < pixels.length; i += 4)
      if (
        [0, 1, 2].some((k) => Math.abs(pixels[i + k] - pixels[middle + k]) > 32)
      )
        other++;
    assert.ok(other < 0.01 * WIDTH * WIDTH, `${other} pixels`);
  });

test("only fills are painted again, and only in a drawing that folds", () => {
  const lines = repeat(
    { across: 6 },
    line(
      [
        [-0.4, 0],
        [0.4, 0],
      ],
      { width: 0.1, colour: "a" },
    ),
  );
  for (const pattern of [strong(lines), perturb("fisheye", {}, squares)]) {
    const budget = { n: 0 };
    drawn(pattern, { budget });
    assert.equal(budget.mended, undefined);
  }
});

test("a fold that opens nothing in sight writes nothing over", () => {
  // pleats run across bands, which lie three deep there; only past the region's edge do two lie on each other
  const pleated = within(
      FOLDS["a comb that stops short"],
      moquette.PATTERNS.bands,
    ),
    budget = { n: 0 };
  const written = drawn(pleated, { budget });
  assert.ok(budget.mended > 0);
  // near the limit on work a fold is left as it was
  const left = { n: 0, work: 40000000 - (budget.work - budget.mended) };
  assert.equal(written, drawn(pleated, { budget: left }));
});

test("a cell that comes to a fold isn't a copy of one that doesn't", () => {
  const cells = `<g id="c" transform="translate(0 0)"><path d="M0 0L9 0L9 9L0 9Z" fill="#000000"/><path d="M12 0L15 0L15 9L12 9Z" fill="#000000"/></g><use href="#c" x="20" y="0"/><use href="#c" x="40" y="0"/><use href="#c" x="60" y="0"/>`;
  const copies = (from) => {
    const folding = { reached: false };
    const svg = bendDrawing(cells, {
      // nothing moves, so all land alike
      move: ([x, y]) => {
        if (x >= from) folding.reached = true;
        return [x, y];
      },
      folding,
      finest: Number.POSITIVE_INFINITY,
      box: [0, 0, 80, 20],
      clip: null,
      newId: () => "i",
      written: () => {},
      leftOut: ["sharing"],
    });
    return svg.split("<use").length - 1;
  };
  assert.deepEqual([0, 60, 80].map(copies), [3, 2, 3]);
});

test("painting a folded fill whole never makes a drawing pass the limit on work", () => {
  const pattern = strong(squares),
    budget = { n: 0 },
    whole = drawn(pattern, { budget }),
    limit = 40000000,
    plain = budget.work - budget.mended;
  assert.ok(budget.mended > plain);
  // room for the bending and a little more, then for all but the last of it
  const near = [plain + 1000, budget.work - budget.mended / 20].map((room) => {
    const begun = { n: 0, work: limit - room },
      svg = drawn(pattern, { budget: begun });
    assert.ok(begun.work - begun.mended <= limit);
    return svg;
  });
  assert.ok(near[0].length < near[1].length);
  assert.ok(near[1].length < whole.length);
  assert.equal(
    drawn(pattern, { budget: { n: 0, work: limit - budget.work } }),
    whole,
  );
  assert.throws(
    () => drawn(pattern, { budget: { n: 0, work: limit - plain + 1000 } }),
    /passes the limit on work/,
  );
});
