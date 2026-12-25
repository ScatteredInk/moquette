// What a bent drawing leaves unsaid to be small, and that the picture is the one drawn without: cells written once, shapes in
// one path, what paths share said on a group, and shapes left out.
import assert from "node:assert/strict";
import { test } from "node:test";
import { bendDrawing } from "../src/bend.js";
import { patternNamed } from "../src/catalogue.js";
import { allowance, hiddenShapes, outlineName } from "../src/compact.js";
import { foldedSquares } from "../src/folds.js";
import * as moquette from "../src/index.js";
import { frameOf, movePoint, movesOf } from "../src/moves.js";
import { region } from "../src/patterns.js";
import { bend, printed } from "./perturb-cases.js";
import { pixelRows } from "./pixel.js";
import {
  changed,
  dots,
  drawn,
  held,
  keepingLast,
  library,
  NONE,
  pairs,
  SIZE,
  svgOf,
} from "./small-cases.js";

const { layers, perturb, repeat, shape } = moquette;
const pixelsOf = async (body, crisp, zoom) => {
  const rows = pixelRows(
    await moquette.toPng(svgOf(body, crisp), { width: SIZE * zoom }),
  );
  return Uint8Array.from(Buffer.concat(rows));
};

for (const { name, whole, small, crisp, most, squares } of pairs())
  test(`a drawing kept small is the picture drawn without: ${name}`, async () => {
    assert.ok(small.length < most * whole.length);
    for (const zoom of crisp ? [2, 3] : [3]) {
      const [p, q] = [whole, small].map((body) => pixelsOf(body, crisp, zoom));
      const seen = changed(await p, await q, SIZE * zoom);
      assert.ok(seen <= squares, `${seen} squares change, over ${squares}`);
    }
  });

// drawn in one test and compared in the next, so that neither takes long
const bodiesOf = keepingLast(({ whole, small }) => [whole(), small()]);
for (const written of library()) {
  const { name, most } = written;
  test(`every pattern is written no longer for being kept small: ${name}`, () => {
    const [whole, small] = bodiesOf(written);
    assert.ok(small.length <= whole.length);
  });
  test(`every pattern written small is the picture drawn without: ${name}`, async () => {
    const [p, q] = bodiesOf(written).map((body) => pixelsOf(body, false, 3));
    const squares = changed(await p, await q, SIZE * 3);
    assert.ok(squares <= most, `${squares} squares change, over ${most}`);
  });
}

test("a shape drawn twice in a path is left out", () => {
  const bent = perturb("stir", {}, moquette.PATTERNS["rosette-12"]);
  // the first of two alike is hidden by the second, too, so hidden shapes are left in
  const [small, repeating] = [["hidden"], ["hidden", "repeats"]].map(
    (leftOut) => drawn(bent, { leftOut }),
  );
  assert.ok(small.length < 0.9 * repeating.length);
});

test("a shape that comes to a fold neither hides nor is hidden", () => {
  const fills = (strength, under, over) =>
    new Set(
      drawn(
        perturb(
          "fisheye",
          { strength, radius: 0.3 },
          layers(
            shape("circle", { size: under, colour: "a" }),
            shape("square", { size: over, colour: "b" }),
          ),
        ),
      ).match(/ fill="#[^"]+"/g),
    ).size;
  // the disc's outline comes to the fold, then the square's
  for (const [under, over] of [
    [0.36, 0.8],
    [0.1, 0.33],
  ]) {
    assert.equal(fills(0.5, under, over), 1);
    assert.equal(fills(2.5, under, over), 2);
  }
});

test("a bent drawing in each cell of a lattice is written once, however much there is to hide", () => {
  const cells = repeat(
    { across: 2 },
    perturb("comb", {}, moquette.PATTERNS.carpet),
  );
  assert.equal(drawn(cells).match(/<use/g).length, 3);
});

for (const [name, by, pattern] of [
  ["seigaiha", "comb", moquette.PATTERNS.seigaiha],
  ["dots", "fisheye", dots],
  ["held", "fisheye", held],
  ["carpet", "stir", moquette.PATTERNS.carpet],
  ["carpet", "tilt", moquette.PATTERNS.carpet],
  ["mirrored(circle)", "stir", patternNamed("mirrored(circle)")],
  ["a comb in cells", "wave", repeat({ across: 2 }, perturb("comb", {}, held))],
  ["truchet", "fisheye", patternNamed("truchet")],
])
  test(`writing small never counts towards the limit on bending: ${by}, ${name}`, () => {
    const [small, whole] = [[], NONE].map((leftOut) => {
      const budget = { n: 0 };
      drawn(perturb(by, {}, pattern), { budget, leftOut });
      return budget.work;
    });
    assert.ok(small <= whole, `${small}, over ${whole}`);
  });

test("a line's data written again to save counts towards writing small, not bending", () => {
  const { carpet } = moquette.PATTERNS;
  const covered = layers(
    repeat({ across: 9 }, shape("circle", { size: 0.7, colour: "a" })),
    repeat({ across: 3 }, shape("square", { size: 0.8, colour: "b" })),
  );
  // the outer cells of the covered one bend alike, so theirs are tried as copies and in one path
  for (const pattern of [covered, carpet]) {
    const svg = drawn(pattern);
    const [whole, small] = [NONE, []].map((leftOut) => {
      let told = 0;
      bendDrawing(svg, {
        move: ([x, y]) => [x + 0.01 * y + 0.0001 * x * y, y],
        finest: 1,
        box: [0, 0, SIZE, SIZE],
        clip: null,
        newId: () => "i",
        written: (characters) => {
          told += characters;
        },
        leftOut,
      });
      return told;
    });
    assert.ok(small <= whole, `${small}, over ${whole}`);
  }
});

test("with nothing left to spend on writing small, next to nothing is", () => {
  const { carpet } = moquette.PATTERNS;
  const spent = (left) => {
    const allowed = { left, hiding: left };
    drawn(perturb("stir", {}, carpet), { budget: { n: 0, allowed } });
    return left - allowed.left;
  };
  assert.ok(spent(0) < spent(allowance().left) / 50);
});

const covered = layers(
  repeat({ across: 9 }, shape("circle", { size: 0.7, colour: "a" })),
  repeat({ across: 3 }, shape("square", { size: 0.8, colour: "b" })),
);
for (const [name, pattern] of [
  ["a comb", perturb("comb", {}, moquette.PATTERNS.seigaiha)],
  ["a fisheye", perturb("fisheye", {}, covered)],
  ["a comb in cells", repeat({ across: 2 }, perturb("comb", {}, covered))],
])
  test(`once no more may be spent on writing small, the rest is written as it stands: ${name}`, async () => {
    const allowed = allowance(),
      least = drawn(pattern, { budget: { n: 0, allowed } }).length,
      took = allowance().left - allowed.left;
    const whole = drawn(pattern, { leftOut: NONE }),
      pixels = await pixelsOf(whole, false, 2);
    let last = "";
    for (const part of [0, 0.2, 0.5, 0.8]) {
      const left = Math.floor(part * took),
        svg = drawn(pattern, {
          budget: { n: 0, allowed: { left, hiding: left } },
        });
      assert.ok(svg.length >= least);
      if (last === "") assert.ok(svg.length > least);
      last = svg;
      const small = await pixelsOf(svg, false, 2);
      assert.equal(changed(pixels, small, SIZE * 2), 0, `${part}`);
    }
  });

test("cells drawn alike are still written once when no more may be spent on writing small", () => {
  // it runs out among them
  const cells = repeat({ across: 2 }, perturb("comb", {}, covered));
  const one = allowance();
  drawn(perturb("comb", {}, covered), { budget: { n: 0, allowed: one } });
  const left = Math.floor(1.5 * (allowance().left - one.left));
  const clips = (allowed) =>
    drawn(cells, { budget: { n: 0, allowed } }).match(/<clipPath/g).length;
  assert.equal(clips({ left, hiding: left }), clips(allowance()));
});

test("each cell compared with another is counted", () => {
  const cells = 30,
    cell = `<g id="c" transform="translate(0 0)"><path d="M0 0L9 0L9 9L0 9Z" fill="#000000"/></g>${Array.from(
      { length: cells - 1 },
      (_, i) => `<use href="#c" x="${20 * (i + 1)}" y="0"/>`,
    ).join("")}`;
  const allowed = { left: 1e6, hiding: 0 };
  bendDrawing(cell, {
    // one corner of each cell is moved a little farther than the last one's, so none is alike
    move: ([x, y]) => [x, y + (x % 20 > 5 && y < 5 ? x / 100 : 0)],
    finest: Number.POSITIVE_INFINITY,
    box: [0, -50, 20 * cells, 50],
    clip: null,
    newId: () => "i",
    written: () => {},
    allowed,
    leftOut: ["sharing", "hidden"],
  });
  assert.ok(1e6 - allowed.left >= (cells * (cells - 1)) / 2);
});

test("cells that bend alike are written once, under clips and in films too", () => {
  const count = (svg, what) => svg.match(what)?.length ?? 0;
  // a comb moves each column of cells as one, and here the columns alike
  const bent = perturb("comb", {}, dots);
  assert.ok(count(drawn(bent), /<use/g) > 10);
  // a stir moves none alike
  assert.equal(count(drawn(perturb("stir", {}, dots)), /<use/g), 0);
  for (const svg of [
    drawn(perturb("comb", {}, held)),
    drawn(repeat({ across: 2 }, perturb("comb", {}, dots))),
    drawn(perturb("wave", {}, layers(bent, dots))),
    // the same bend in cells that differ by what else they hold
    drawn(
      repeat(
        { across: 2 },
        layers(
          bent,
          shape("circle", {
            size: 0.2,
            colour: moquette.cycle("a", "b", "c", "ink"),
          }),
        ),
      ),
    ),
    bend(moquette, bent, [240, 240], { overprint: "inks" }),
    bend(moquette, bent, [240, 240], { overprint: "all" }),
    bend(moquette, perturb("comb", {}, printed(moquette, "all")), [240, 240]),
  ]) {
    const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length);
    for (const [, id] of svg.matchAll(/(?:href="#|url\(#)([^")]+)/g))
      assert.ok(ids.includes(id), `${id} is not in the drawing`);
    assert.ok(!svg.includes("NaN") && !/<\d+>/.test(svg));
  }
});

test("a copy is within 0.03 of a unit of where its cell bends to", () => {
  // an outline long enough that a copy is shorter
  const teeth = Array.from(
      { length: 20 },
      (_, i) => `L${(i * 9) / 20} ${3 + (i % 2) * 2.3}`,
    ).join(""),
    cell = `<g id="c" transform="translate(0 0)"><path d="M0 0${teeth}L9 9L0 9Z" fill="#000000"/></g><use href="#c" x="20" y="0"/>`;
  const pathsWhen = (off) =>
    bendDrawing(cell, {
      // the second cell's far corner is moved a little farther than the rest
      move: ([x, y]) => [x + (x > 25 ? off : 0), y + 1],
      finest: Number.POSITIVE_INFINITY,
      box: [-50, -50, 50, 50],
      clip: null,
      newId: () => "i",
      written: () => {},
      leftOut: ["sharing"],
    }).match(/<path/g).length;
  assert.equal(pathsWhen(0.05), 1);
  assert.equal(pathsWhen(0.07), 2);
});

test("a repeat is the same outline, wherever it begins and whichever way it runs", () => {
  const outline = (...points) => [
    ["M", ...points[0]],
    ...points.slice(1).map((p) => ["L", ...p]),
    ["Z"],
  ];
  const [a, b, c] = [
    [0, 0],
    [10, 0],
    [10, 7],
  ];
  const name = outlineName(outline(a, b, c));
  for (const same of [
    outline(b, c, a),
    outline(c, b, a),
    [...outline(a, b, c).slice(0, -1), ["L", ...a], ["Z"]],
    outline(a, [10, 0.0004], c),
  ])
    assert.equal(outlineName(same), name);
  for (const other of [
    outline(a, [10, 0.01], c),
    outline(a, b, c, [0, 7]),
    outline(a, b, c).slice(0, -1),
  ])
    assert.notEqual(outlineName(other), name);
  const arc = (sweep, from, to) => [
    ["M", ...from],
    ["A", 5, 0, sweep, ...to],
    ["Z"],
  ];
  assert.equal(outlineName(arc(1, a, b)), outlineName(arc(0, b, a)));
  assert.notEqual(outlineName(arc(1, a, b)), outlineName(arc(0, a, b)));
});

test("a shape is hidden only when those after it cover all of it", () => {
  const box = (x, y, w, h, seals = true) => ({
    commands: [
      ["M", x, y],
      ["L", x + w, y],
      ["L", x + w, y + h],
      ["L", x, y + h],
      ["Z"],
    ],
    seals,
  });
  const hidden = (...shapes) => hiddenShapes(shapes, allowance());
  assert.deepEqual(hidden(box(1, 1, 5, 5), box(0, 0, 9, 9)), [true, false]);
  assert.deepEqual(hidden(box(0, 0, 9, 9), box(1, 1, 5, 5)), [false, false]);
  // by two together, or all but a hundredth of a unit
  const two = [box(0, 0, 5, 9), box(5, 0, 5, 9)];
  assert.deepEqual(hidden(box(1, 1, 8, 5), ...two), [true, false, false]);
  assert.deepEqual(hidden(box(1, 1, 8, 8.01), ...two), [false, false, false]);
  // one that can't hide, and one that can't be hidden
  assert.deepEqual(hidden(box(1, 1, 5, 5), box(0, 0, 9, 9, false)), [
    false,
    false,
  ]);
  assert.deepEqual(hidden(box(1, 1, 5, 5, false), box(0, 0, 9, 9)), [
    false,
    false,
  ]);
  // once what may be spent is, in all or on this, shapes are kept
  const pair = [box(1, 1, 5, 5), box(0, 0, 9, 9)];
  for (const [left, hiding] of [
    [0, 1e6],
    [1e6, 0],
    [12, 1e6],
    [1e6, 12],
  ])
    assert.deepEqual(hiddenShapes(pair, { left, hiding }), [false, false]);
});

test("a fill that comes to a fold keeps a path of its own", () => {
  const folds = perturb("fisheye", { strength: 2.5 }, dots);
  const inOnePath = (pattern, options) =>
    Math.max(
      ...[...drawn(pattern, options).matchAll(/ d="([^"]*)"/g)].map(
        ([, d]) => d.match(/m/gi).length,
      ),
    );
  assert.ok(inOnePath(perturb("fisheye", {}, dots)) > 8);
  const frame = frameOf(region(0, 0, SIZE, SIZE)),
    ctx = { seed: "", key: "", pkey: "", idx: {}, params: {} };
  const read = (name, settings) =>
    movesOf([{ name, settings }], frame, ctx, assert.fail);
  const squares = (name, settings) =>
    foldedSquares(read(name, settings).moves[0], [0, 0, 1, 1]);
  assert.equal(squares("fisheye", {}), null);
  const folded = squares("fisheye", { strength: 2.5 });
  assert.equal(folded([0.5, 0.5]), false);
  assert.equal(folded([0.8, 0.5]), true);
  assert.equal(folded([9, 9]), false);
  // a strong stir only shears
  assert.equal(squares("stir", { strength: 400 }), null);
  // what can't fold isn't measured
  for (const [name, measured] of [
    ["tine", false],
    ["comb", false],
    ["wave", false],
    ["stir", false],
    ["fisheye", true],
    ["tilt", true],
  ])
    assert.deepEqual(read(name, {}).folds, [measured], name);
  // a disc that comes to a square that is folded is by itself
  const reached = [];
  const move = movePoint(frame, read("fisheye", { strength: 2.5 }).moves, {
    before: (_, p) => reached.push(folded(p)),
  });
  move([0.8 * SIZE, 0.5 * SIZE]);
  assert.deepEqual(reached, [true]);
  assert.ok(inOnePath(folds) < inOnePath(perturb("fisheye", {}, dots)));
});

test("a path bent for one film is kept for the others, and counted once", () => {
  const work = (kept) => {
    const budget = { n: 0 };
    const films = [
      { base: "#000000", a: "#ffffff" },
      { base: "#ffffff", a: "#ffffff" },
    ].map((film) =>
      drawn(perturb("stir", {}, dots), {
        budget,
        kept,
        colours: film,
      }),
    );
    return { films, work: budget.work };
  };
  const [apart, together] = [work(), work(new Map())];
  assert.deepEqual(together.films, apart.films);
  assert.ok(together.work < 0.7 * apart.work);
});

test("a film's colours are written in the order they are painted", () => {
  // an ink is known to be covered by a base piece written after it
  const film = drawn(
    perturb(
      "stir",
      {},
      layers(
        repeat({ across: 3 }, shape("circle", { size: 0.9, colour: "a" })),
        repeat({ across: 3 }, shape("circle", { size: 0.5, colour: "base" })),
      ),
    ),
    { colours: { a: "#ffffff", base: "#000000" } },
  );
  assert.ok(film.indexOf('"#ffffff"') < film.lastIndexOf('"#000000"'));
  assert.ok(film.indexOf('"#ffffff"') < film.indexOf('"#000000"'));
});
