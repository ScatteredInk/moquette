import { test } from "node:test";
import assert from "node:assert/strict";
import {
  chance,
  concentric,
  createGenerator,
  cutout,
  cycle,
  fill,
  ground,
  layers,
  line,
  lookup,
  over,
  pick,
  range,
  rays,
  ref,
  repeat,
  shape,
  shared,
  skew,
  solid,
  subdivide,
  toPng,
  turn,
} from "../src/index.js";
import { paint } from "../src/unstable.js";
import { createGenerator as previous } from "moquette-0.4";
import { pixel, pixelRows } from "./pixel.js";
import { accentRoles, formerLook } from "./look-roles.js";

const previousOf = (look) => previous(formerLook(look));

// A block of subdivide keeps what it holds: it is clipped where something in it can leave it, and written as before,
// byte for byte, where nothing can
const CREAM = [241, 233, 214],
  PINK = [255, 72, 176],
  BLUE = [0, 120, 191];
const both = PINK.map((x, i) => (x * BLUE[i]) / 255);
const drawn = (
  p,
  { layout = fill("s"), make = createGenerator, id = "t", ...more } = {},
) =>
  make({
    palette: {
      colours: {
        pink: "#ff48b0",
        blue: "#0078bf",
        cream: "#f1e9d6",
        teal: "#00838a",
        gold: "#bb8b41",
      },
    },
    roles: accentRoles(2, { ink: "#1b1b1f" }),
    patterns: {
      p,
      flat: { pattern: ground("a"), choice: false },
      turned: { pattern: turn(45, ground("b")), choice: false },
    },
    slots: { s: ["p"] },
    layouts: { tile: layout, other: layout },
    sizes: { tile: [200, 100], other: [100, 100] },
  }).draw(
    {
      id: "x",
      params: { k: "x" },
      design: {
        base: "cream",
        accents: ["pink", "blue"],
        contrast: "gold",
        seed: 3,
        patterns: { s: "p" },
      },
    },
    more.tile ?? "tile",
    id === null ? {} : { id },
  ).svg;
/** the outlines of the clips in a drawing but the slot's own, as [id, path data] */
const clips = (svg) =>
  [...svg.matchAll(/<clipPath id="([^"]+)"><path d="([^"]+)"/g)]
    .map((m) => [m[1], m[2]])
    .filter(([id]) => id !== "t-0");
const count = (svg, what) => svg.split(what).length - 1;
/** two blocks side by side, 100 × 100 each */
const halves = (child, opts = {}) => subdivide({ depth: 1, ...opts }, child);
const LEFT = "M-0.25 -0.25L100.25 -0.25L100.25 100.25L-0.25 100.25Z",
  RIGHT = "M99.75 -0.25L200.25 -0.25L200.25 100.25L99.75 100.25Z";
const dots = repeat(
  { across: 5 },
  shape("circle", { size: 0.7, colour: cycle("a", "b") }),
);

const colours = {
  base: "#f1e9d6",
  a: "#ff48b0",
  b: "#0078bf",
  c: "#bb8b41",
  ink: "#1b1b1f",
};
/** a pattern painted in a 200 × 200 region, as an SVG, and the nodes it counted */
const painted = (p, opts = {}) => {
  const budget = { n: 0 };
  const body = paint(
    p,
    { w: 200, h: 200 },
    { colours, seed: 1, id: "t-0", budget, ...opts },
  );
  return {
    n: budget.n,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">${body}</svg>`,
  };
};

test("a block's child is clipped to the block grown by a quarter pixel, and leaves its neighbour as it is", async () => {
  const svg = drawn(halves(turn(30, ground(cycle("a", "b")))));
  assert.deepEqual(clips(svg), [
    ["t-0-k0", LEFT],
    ["t-0-k1", RIGHT],
  ]);
  const png = await toPng(svg);
  assert.deepEqual(pixel(png, 97, 50).slice(0, 3), PINK);
  assert.deepEqual(pixel(png, 102, 50).slice(0, 3), BLUE);
});

test("whatever can leave a block has it clipped", () => {
  const triangle = (opts) => shape("triangle", { colour: "a", ...opts });
  for (const [name, child] of Object.entries({
    "a lattice": dots,
    "a sheared frame": skew(20, ground("a")),
    rings: concentric({ from: 0.2, count: 2, ratio: 0.5 }, ground("a")),
    rays: rays({ count: 5, colour: "a" }),
    "a layout node": solid("a"),
    "a cutout": cutout({ shape: "circle", size: 0.5 }, solid("a")),
    "a large shape": shape("circle", { size: 1.1, colour: "a" }),
    "a shape off its centre": triangle({ size: 0.5, at: [0.9, 0.5] }),
    "a turned shape": shape("square", { size: 0.9, rotate: 45, colour: "a" }),
    "a shape with a child": shape("circle", { size: 1.1 }, ground("a")),
    "a wide stroke": shape("square", { strokeWidth: 0.02, colour: "a" }),
    "a turned shape's stroke": shape("square", {
      size: 0.66,
      rotate: 45,
      strokeWidth: 0.08,
      colour: "a",
    }),
    "a mitred corner": triangle({ size: 0.9, strokeWidth: 0.08 }),
    "an edge over a child": shape(
      "square",
      { size: 0.995, strokeWidth: 0.02, colour: "b" },
      ground("a"),
    ),
    "a long line": line([[-0.5, 0], [0.5, 0]], { colour: "a", width: 0.05 }), // biome-ignore format: a line's points
    "a ref": ref("turned", { depth: 1 }),
    "a lookup": lookup("k", { x: turn(30, ground("a")) }),
    "one layer of two": layers(ground("b"), turn(30, ground("a"))),
    "a faded node": { ...turn(30, ground("a")), opacity: 0.5 },
  }))
    assert.deepEqual(
      clips(drawn(halves(child)))
        .map(([, d]) => d)
        .filter((d) => d === LEFT || d === RIGHT),
      [LEFT, RIGHT],
      name,
    );
});

test("a block that nothing leaves is written as before, byte for byte", () => {
  for (const [name, child] of Object.entries({
    grounds: ground(cycle("a", "b")),
    "a shape": shape("circle", { size: 0.8, colour: cycle("a", "b") }),
    "a shape as large as the block": shape("square", { colour: "a" }),
    "a stretched shape": shape("diamond", { stretch: true, colour: "a" }),
    "a turned shape": shape("square", { size: 0.7, rotate: 45, colour: "a" }),
    "a stroke inside": shape("square", {
      size: 0.9,
      strokeWidth: 0.1,
      colour: "a",
    }),
    "a mitred corner inside": shape("triangle", {
      size: 0.7,
      strokeWidth: 0.08,
      colour: "a",
    }),
    "a line inside": line([[-0.4, 0], [0.4, 0]], { colour: "a", width: 0.05 }), // biome-ignore format: a line's points
    "a ref": ref("flat", { depth: 1 }),
    "a node whose when is false": layers(ground("a"), {
      ...turn(30, ground("b")),
      when: false,
    }),
    "nodes that draw nothing": layers(
      ground("a"),
      turn(30, ground(null)),
      shape("circle", { size: 3, colour: null }),
      shape("circle", { size: 3, colour: "b", strokeWidth: 0 }),
    ),
    // the lattice's cells past the block are written too, though the shape doesn't show them
    "a lattice in a shape": shape("circle", { size: 1 }, turn(30, dots)),
    "further blocks": subdivide(
      { depth: 3, min: 1, stop: chance(0.3), rule: 0.05, ratio: 0.4 },
      ground(pick("a", "b")),
    ),
  })) {
    const p = halves(child, { rule: 0.02 });
    assert.equal(drawn(p), drawn(p, { make: previousOf }), name);
  }
  assert.equal(
    drawn(halves(lookup("k", { x: ground("a") }))),
    drawn(halves(ground("a"))),
  );
  const cells = repeat(
    { across: 3 },
    subdivide({ depth: 2 }, shape("hexagon", { size: 0.9 }, turn(30, dots))),
  );
  assert.equal(drawn(cells), drawn(cells, { make: previousOf }));
  // in a turned and in a sheared frame too, where a block's edges fall on no pixel
  for (const frame of [turn, skew]) {
    const p = frame(
      17,
      subdivide(
        { depth: 5, ratio: 0.37 },
        shape("square", { stretch: true, colour: cycle("a", "b") }),
      ),
    );
    assert.equal(drawn(p), drawn(p, { make: previousOf }), frame.name);
  }
});

test("a node faded to nothing doesn't have its block clipped", () => {
  const faded = { ...turn(30, ground("b")), opacity: 0 };
  assert.equal(
    drawn(halves(layers(ground("a"), faded))),
    drawn(halves(ground("a"))),
  );
});

test("each block is judged alone, by its values as resolved", () => {
  const turnedSecond = halves(ref(cycle("flat", "turned"), { depth: 1 }), {});
  assert.deepEqual(clips(drawn(turnedSecond)), [["t-0-k0", RIGHT]]);
  const sized = halves(shape("circle", { size: cycle(0.5, 1.5), colour: "a" }));
  assert.deepEqual(clips(drawn(sized)), [["t-0-k0", RIGHT]]);
});

test("a block divided further is clipped only where a rule inside it reaches past it", () => {
  // each inner block clips its own child; the block round them needs no clip
  const inner = (opts) =>
    halves(subdivide({ depth: 1, ...opts }, turn(30, ground("a"))));
  const svg = drawn(inner({ rule: 0.02 }));
  assert.equal(clips(svg).length, 4);
  assert.ok(!clips(svg).some(([, d]) => d === LEFT || d === RIGHT));
  // a cut 1 px from the block's edge, with a rule 10 px wide on it
  const past = drawn(
    halves(subdivide({ depth: 1, ratio: 0.01, rule: 0.1 }, ground("a"))),
  );
  assert.deepEqual(
    clips(past).map(([, d]) => d),
    [LEFT, RIGHT],
  );
});

test("the clip changes no random value, and later clips are numbered on", () => {
  // shapes whose size and colour are random, in blocks cut at random
  const p = subdivide(
    { depth: 4, min: 1, stop: chance(0.3), ratio: range(0.3, 0.7) },
    shape("circle", { size: range(0.8, 2), colour: pick("a", "b") }),
  );
  const paths = (svg) => svg.match(/<path d="[^"]*A[^>]*>/g);
  const svg = drawn(p);
  assert.ok(clips(svg).length > 2);
  assert.deepEqual(paths(svg), paths(drawn(p, { make: previousOf })));
  const after = layers(
    halves(turn(30, ground("a"))),
    shape("circle", { size: 0.4 }, ground("b")),
  );
  assert.deepEqual(
    clips(drawn(after)).map(([id]) => id),
    ["t-0-k0", "t-0-k1", "t-0-k2"],
  );
});

test("blocks of one colour join as plain grounds do", async () => {
  const seams = async (child) => {
    const svg = drawn(
      layers(
        ground("base"),
        subdivide({ depth: 5, min: 5, ratio: 0.37 }, child),
      ),
    );
    let most = 0;
    for (const row of pixelRows(await toPng(svg)))
      for (let i = 0; i < row.length; i += 4)
        for (let k = 0; k < 3; k++)
          most = Math.max(most, Math.abs(row[i + k] - PINK[k]));
    return most;
  };
  assert.ok((await seams(ground("a"))) <= 16);
  assert.ok((await seams(turn(30, ground("a")))) <= 16);
});

test("alike lattice cells that hold clipped blocks are written once, their clips named by the cell", async () => {
  const p = repeat(
    { across: 10 },
    subdivide(
      { depth: 3 },
      turn(30, shape("circle", { size: 1.2, colour: cycle("a", "b", "c") })),
    ),
  );
  const { svg } = painted(p),
    full = painted(p, { reuse: false }).svg;
  assert.equal(count(svg, "<use "), 143);
  assert.deepEqual(
    clips(svg).map(([id]) => id),
    [0, 1, 2, 3, 4, 5, 6, 7].map((n) => `t-0-0b${n}`),
  );
  assert.ok(svg.length < full.length / 20);
  assert.deepEqual(await toPng(svg), await toPng(full));
});

test("cells that differ, cells in blocks and cells in cells each lead to their own clips", async () => {
  const turned = turn(
    range(0, 90),
    shape("half", { size: range(0.8, 1.4), colour: pick("a", "b") }),
  );
  for (const [name, p] of Object.entries({
    "cells that differ": repeat({ across: 4 }, subdivide({ depth: 2 }, turned)),
    "a value shared by a cell": repeat(
      { across: 4 },
      subdivide(
        { depth: 2 },
        shape("circle", { size: shared(pick(0.6, 1.3), "size"), colour: "a" }),
      ),
    ),
    "a lattice in a lattice": repeat(
      { across: 2 },
      subdivide(
        { depth: 1 },
        repeat({ across: 2 }, subdivide({ depth: 1 }, turned)),
      ),
    ),
    "a symmetric lattice, its cells clipped": repeat(
      { across: 2, symmetry: "d2", clip: true },
      subdivide({ depth: 1 }, turned),
    ),
    "a lattice in each block": subdivide(
      { depth: 3 },
      repeat({ across: 2 }, subdivide({ depth: 1 }, turned)),
    ),
    "a shape with a child in the cell": repeat(
      { across: 3 },
      layers(
        shape("circle", {}, ground("c")),
        subdivide({ depth: 1 }, shape("circle", { size: 1.5 }, ground("a"))),
      ),
    ),
    "a cell faded to nothing": repeat(
      { across: 3 },
      layers(ground("a"), {
        ...repeat({ across: 2 }, subdivide({ depth: 1 }, turned)),
        opacity: cycle(1, 0),
      }),
    ),
  })) {
    const { svg } = painted(p);
    const ids = [...svg.matchAll(/ id="([^"]*)"/g)].map((m) => m[1]);
    assert.ok(clips(svg).length > 0, name);
    assert.equal(new Set(ids).size, ids.length, `${name}: ids used twice`);
    for (const [, a, b] of svg.matchAll(/url\(#([^)]*)\)|href="#([^"]*)"/g))
      assert.ok(ids.includes(a ?? b), `${name}: nothing has the id ${a ?? b}`);
    for (const id of ids) assert.match(id, /^t-0(-\w+)?$/, name);
    // the picture is that of every cell written in full, but for the rounding of a cell's place
    const [once, full] = [
      pixelRows(await toPng(svg)),
      pixelRows(await toPng(painted(p, { reuse: false }).svg)),
    ];
    let differ = 0;
    once.forEach((row, y) => {
      row.forEach((v, i) => {
        if (Math.abs(v - full[y][i]) > 32) differ++;
      });
    });
    assert.ok(differ < 40, `${name}: ${differ} values differ`);
  }
});

test("lattice cells that can't show in a block are left out, and not counted", () => {
  // the turned frame of a square block has twice its area, and the lattice in it at least 40 × 40 cells
  const p = subdivide(
    { depth: 2 },
    turn(45, repeat({ across: 40 }, ground("a"))),
  );
  const { n, svg } = painted(p, { reuse: false });
  assert.ok(n < 4 * 40 * 40 * 0.6, `${n} nodes`);
  assert.ok(count(svg, "<path ") <= n);
});

test("a stroke's corner that reaches into a block from a cell beside it is drawn", async () => {
  // two blocks, 100 × 200 each. The triangles point left; those of the column right of the first block end 7.5 px from
  // it, half their stroke is 5 px wide, and its mitred corner reaches 11 px, so 4 px into the block
  const p = subdivide(
    { depth: 1 },
    repeat(
      { cell: 50 },
      shape("triangle", {
        size: 0.7,
        rotate: -90,
        strokeWidth: 0.2,
        colour: cycle("a", "b"),
      }),
    ),
  );
  const [r, g, b] = pixel(await toPng(painted(p).svg), 98, 25);
  assert.ok(g < 160 && r > b, `${r}, ${g}, ${b} is not the triangle's pink`);
});

test("overprint reaches into blocks, and as far as the block from a node in one", async () => {
  const near = (got, want, what) =>
    assert.ok(
      want.every((c, i) => Math.abs(c - got[i]) <= 2),
      `${what}: ${got} is not ${want.map(Math.round)}`,
    );
  // round the blocks: two inks in each, one of them turned
  const inks = await toPng(
    drawn(
      layers(
        ground("base"),
        halves(
          layers(
            shape("circle", { size: 0.5, colour: "b" }),
            turn(45, ground("a")),
          ),
        ),
      ),
      { layout: fill("s", { overprint: "inks" }) },
    ),
  );
  near(pixel(inks, 50, 50), both, "both inks in a block");
  near(pixel(inks, 10, 50), PINK, "one ink");
  // in a block: a cutout multiplies with what the block holds, and no more
  const print = cutout({
    shape: "square",
    size: 0.6,
    colour: "b",
    overprint: "all",
  });
  const inBlock = await toPng(
    drawn(
      layers(ground("a"), halves(layers(ref("flat", { depth: 1 }), print))),
    ),
  );
  near(pixel(inBlock, 50, 50), both, "over the block's own ground");
  const alone = await toPng(drawn(layers(ground("a"), halves(print))));
  near(pixel(alone, 50, 50), BLUE, "over what is under the block");
  near(pixel(alone, 5, 50), PINK, "beside it");
});

test("a clipped block in a shape and in a slot's pattern is drawn whole in a PNG", async () => {
  // a disc 24 times its block's size, which only the clip keeps in
  const far = halves(shape("circle", { size: 24, colour: cycle("a", "b") }));
  const png = await toPng(
    drawn(layers(ground("base"), shape("circle", { size: 0.9 }, far)), {
      layout: over(solid("contrast"), fill("s")),
    }),
  );
  assert.deepEqual(pixel(png, 80, 50).slice(0, 3), PINK);
  assert.deepEqual(pixel(png, 120, 50).slice(0, 3), BLUE);
  assert.deepEqual(pixel(png, 5, 50).slice(0, 3), CREAM);
});

test("an item's layouts drawn on one page share no id", () => {
  const p = repeat({ across: 2 }, halves(turn(30, ground(cycle("a", "b")))));
  const ids = ["tile", "other"].flatMap((tile) =>
    [...drawn(p, { tile, id: null }).matchAll(/ id="([^"]*)"/g)].map(
      (m) => m[1],
    ),
  );
  assert.ok(ids.length > 6);
  assert.equal(new Set(ids).size, ids.length);
});

test("with clip: false every block is written as in 0.4, byte for byte", () => {
  const screen = turn(
    30,
    repeat(
      { across: 6 },
      shape("circle", { size: 1.3, colour: cycle("a", "b") }),
    ),
  );
  for (const [name, p] of Object.entries({
    "a turned lattice": (clip) => halves(screen, { rule: 0.02, ...clip }),
    "a layout node": (clip) =>
      halves(cutout({ shape: "circle", size: 1.2 }, solid("a")), clip),
    "random cuts": (clip) =>
      subdivide(
        {
          depth: 5,
          min: 1,
          stop: chance(0.3),
          ratio: range(0.3, 0.7),
          rule: 0.01,
          ...clip,
        },
        layers(
          ground(pick("a", "base")),
          ref(cycle("turned", "flat"), { depth: 1 }),
        ),
      ),
    "one in another, in a lattice": (clip) =>
      repeat(
        { across: 3 },
        halves(halves(screen, clip), { rule: 0.1, ...clip }),
      ),
    "in a shape": (clip) => shape("circle", {}, halves(screen, clip)),
  })) {
    const svg = drawn(p({ clip: false }));
    assert.equal(svg, drawn(p({}), { make: previousOf }), name);
    assert.notEqual(svg, drawn(p({})), `${name}, clipped`);
    assert.equal(drawn(p({ clip: true })), drawn(p({})), name);
  }
});

test("each subdivide has its own clip", () => {
  const screen = turn(30, ground(cycle("a", "b")));
  const [outer, inner] = [{ clip: false }, {}].map((clip) =>
    clips(drawn(halves(halves(screen, clip)))).map(([, d]) => d),
  );
  // unclipped blocks in clipped ones: only the outer blocks clip
  assert.deepEqual(outer, [LEFT, RIGHT]);
  // clipped blocks: they keep their own in
  assert.equal(inner.length, 4);
  // clipped blocks in unclipped ones
  assert.deepEqual(
    clips(drawn(halves(halves(screen), { clip: false }))).map(([, d]) => d),
    inner,
  );
});

test("subdivide's clip is true or false, as written", () => {
  for (const clip of ["yes", 1, null])
    assert.throws(
      () => drawn(halves(ground("a"), { clip })),
      /patterns\.p\.clip: subdivide's clip must be true or false, not /,
      String(clip),
    );
  assert.throws(
    () => drawn(halves(ground("a"), { clip: pick(true, false) })),
    /subdivide's clip can't be a value node; give it as a plain value/,
  );
});

test("a stroked shape with curves has its block clipped only where it reaches past it", () => {
  // a leaf whose points are on the left and right, its sides bulging a quarter of the way out
  const leaf = [
    ["M", -0.5, 0],
    ["C", -0.2, -0.3, 0.2, -0.3, 0.5, 0],
    ["Q", 0, 0.5, -0.5, 0],
    ["Z"],
  ];
  // a round outline of curves, with no corner, and coordinates of more than 6 decimals
  const r = 0.5,
    k = r * 0.552284749831;
  const blob = [
    ["M", r, 0],
    ["C", r, k, k, r, 0, r],
    ["C", -k, r, -r, k, -r, 0],
    ["C", -r, -k, -k, -r, 0, -r],
    ["C", k, -r, r, -k, r, 0],
    ["Z"],
  ];
  const built = { parts: [{ shape: "leaf" }] };
  const make = (look) =>
    createGenerator({ ...look, userShapes: { leaf, blob, built } });
  const at = (opts) =>
    clips(drawn(halves(shape("leaf", { colour: "a", ...opts })), { make }))
      .length;
  assert.equal(at({ size: 0.9 }), 0);
  assert.equal(at({ size: 1.2 }), 2);
  assert.equal(at({ size: 0.8, strokeWidth: 0.04 }), 0);
  // its box and stroke lie within the block, and the mitred points past it
  assert.equal(at({ size: 0.94, strokeWidth: 0.05 }), 2);
  // so is one built from it
  const drawnAs = (shapeName, opts) =>
    clips(drawn(halves(shape(shapeName, { colour: "a", ...opts })), { make }))
      .length;
  assert.equal(drawnAs("built", { size: 0.8, strokeWidth: 0.04 }), 0);
  assert.equal(drawnAs("built", { size: 0.94, strokeWidth: 0.05 }), 2);
  // where two curves meet smoothly, the stroke reaches half its width
  assert.equal(drawnAs("blob", { size: 0.9, strokeWidth: 0.09 }), 0);
  assert.equal(drawnAs("blob", { size: 0.96, strokeWidth: 0.09 }), 2);
});
