import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createGenerator,
  toPng,
  over,
  solid,
  fill,
  cutout,
  layers,
  ground,
  shape,
  repeat,
  range,
  pick,
  chance,
  once,
  cycle,
  step,
  shared,
  param,
  lookup,
  split,
} from "../src/index.js";
import { shapesFor, checkBuiltShapes } from "../src/shapes.js";
import { pixel } from "./pixel.js";
import { SHAPES } from "../src/geometry.js";
import { accentRoles } from "./look-roles.js";

// Shapes built from other shapes: `userShapes` entries `{ parts: [...] }`, each part placed in the unit box and joined to
// the area or cut from it, in order. The fixtures are the deck's suits: a spade made from a heart turned over and a stem,
// an abstract club of three leaves of one random size, and a heart with a hole
const HEART = [
  ["M", 0, 0.425],
  ["L", -0.4, -0.005],
  ["A", 0.25, 1, 1, 0, -0.294],
  ["A", 0.25, 1, 1, 0.4, -0.005],
  ["Z"],
];
// a circle wound the other way from the built-in one
const CW = [
  ["M", -0.5, 0],
  ["A", 0.5, 0, 0, 0.5, 0],
  ["A", 0.5, 0, 0, -0.5, 0],
  ["Z"],
];
const leaf = () => once(range(0.38, 0.44), "leaf");
const SUITS = {
  heart: HEART,
  cw: CW,
  spade: {
    parts: [
      { shape: "heart", at: [0.5, 0.42], size: 0.84, mirror: "y" },
      { shape: "triangle", at: [0.5, 0.82], size: [0.3, 0.36] },
    ],
  },
  club: {
    parts: [
      { shape: "circle", at: [0.5, range(0.26, 0.3)], size: leaf() },
      { shape: "circle", at: [range(0.27, 0.31), 0.55], size: leaf() },
      { shape: "circle", at: [range(0.69, 0.73), 0.55], size: leaf() },
      { shape: "circle", at: [0.5, 0.48], size: 0.3 },
      { shape: "triangle", at: [0.5, 0.72], size: [0.22, 0.56] },
    ],
  },
  "open-heart": {
    parts: [
      { shape: "heart" },
      { shape: "circle", at: [0.5, 0.45], size: 0.2, cut: true },
    ],
  },
};
const palette = {
  colours: {
    vermilion: "#d23c2a",
    ochre: "#d9a227",
    teal: "#1f6f78",
    navy: "#1d2f5a",
    sage: "#9db39a",
    plum: "#5b2a4e",
  },
};
const inks = { ink: "#141414", paper: "#f6f0e1", red: "#a8182a" };
const S = 300;
// a look without a palette, laying out one cutout of each named shape at size 1, so outlines are in a 300px box
const sketch = (userShapes, names = Object.keys(userShapes), extra = {}) =>
  createGenerator({
    userShapes,
    layouts: Object.fromEntries(
      names.map((n) => [n, cutout({ shape: n, size: 1 })]),
    ),
    sizes: Object.fromEntries(names.map((n) => [n, [S, S]])),
    ...extra,
  });
const seeded = (seed) => ({ id: `card-${seed}`, design: { seed } });
const outline = (gen, name, item = seeded(1)) =>
  gen.geometry(item, name).regions.find((r) => r.type === "cutout").outline;
const subpaths = (d) => d.split("M").filter(Boolean);
// the points of path data, as [x, y]
const points = (d) =>
  [
    ...d.matchAll(
      /([ML])([-\d.]+) ([-\d.]+)|A[-\d.]+ [-\d.]+ 0 [01] [01] ([-\d.]+) ([-\d.]+)/g,
    ),
  ].map((m) => (m[1] ? [+m[2], +m[3]] : [+m[4], +m[5]]));
const radii = (d) => [...d.matchAll(/A([-\d.]+) /g)].map((m) => +m[1]);

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

test("a built shape is drawn by name: the spade, the club and the open heart", () => {
  const gen = sketch(SUITS, ["spade", "club", "open-heart"]);
  const spade = outline(gen, "spade");
  // one piece: the heart's lobes at the bottom, its point at the top, and the stem's foot on the box's bottom edge
  assert.equal(subpaths(spade).length, 1);
  const ys = points(spade).map((p) => p[1]);
  assert.ok(Math.min(...ys) < 40, spade);
  assert.equal(Math.max(...ys), 300);
  // the open heart: the heart and its hole, wound against it
  const open = outline(gen, "open-heart");
  assert.equal(subpaths(open).length, 2);
  assert.match(subpaths(open)[1], /A30 30 0 0 0 /);
  // the club: one outline round the leaves, the centre and the stem
  assert.equal(subpaths(outline(gen, "club")).length, 1);
});

test("joins and cuts work whichever way the outlines are wound; a cut leaves its hole unfilled in the PNG", async () => {
  const shapes = {
    ...SUITS,
    "hole-cw": {
      parts: [
        { shape: "heart" },
        { shape: "cw", at: [0.5, 0.45], size: 0.2, cut: true },
      ],
    },
    // a circle wound against the heart, joined: still filled, no hole
    "join-cw": {
      parts: [{ shape: "heart" }, { shape: "cw", at: [0.5, 0.45], size: 0.2 }],
    },
  };
  const gen = sketch(shapes, ["open-heart", "hole-cw", "join-cw"]);
  assert.equal(outline(gen, "hole-cw"), outline(gen, "open-heart"));
  assert.equal(subpaths(outline(gen, "join-cw")).length, 1);

  const look = createGenerator({
    palette,
    roles: accentRoles(3, inks),
    userShapes: shapes,
    layouts: {
      card: over(
        solid("paper"),
        cutout({ shape: "open-heart", size: 1, colour: "red" }),
      ),
      reversed: over(
        solid("paper"),
        cutout({ shape: "hole-cw", size: 1, colour: "red" }),
      ),
      joined: over(
        solid("paper"),
        cutout({ shape: "join-cw", size: 1, colour: "red" }),
      ),
    },
    sizes: { card: [S, S], reversed: [S, S], joined: [S, S] },
  });
  const [item] = look.compose([{ id: "ace" }]).collection;
  // the hole's centre is at (.5, .45) of the box; a point of the heart beside the hole is at (.5, .65)
  for (const name of ["card", "reversed"]) {
    const png = await toPng(look.draw(item, name).svg);
    assert.deepEqual(pixel(png, 150, 135), [...hex("#f6f0e1"), 255], name);
    assert.deepEqual(pixel(png, 150, 195), [...hex("#a8182a"), 255], name);
  }
  const png = await toPng(look.draw(item, "joined").svg);
  assert.deepEqual(pixel(png, 150, 135), [...hex("#a8182a"), 255]);
});

test("parts that share an edge join without a seam; a cut along an edge leaves no sliver; parts that touch at a point stay apart", () => {
  const gen = sketch({
    halves: {
      parts: [
        { shape: "square", at: [0.25, 0.5], size: [0.5, 1] },
        { shape: "square", at: [0.75, 0.5], size: [0.5, 1] },
      ],
    },
    left: {
      parts: [
        { shape: "square" },
        { shape: "square", at: [0.75, 0.5], size: [0.5, 1], cut: true },
      ],
    },
    corners: {
      parts: [
        { shape: "square", at: [0.25, 0.25], size: 0.5 },
        { shape: "square", at: [0.75, 0.75], size: 0.5 },
      ],
    },
    rings: {
      parts: [
        { shape: "circle", at: [0.25, 0.5], size: 0.5 },
        { shape: "circle", at: [0.75, 0.5], size: 0.5 },
      ],
    },
  });
  // the two halves are the whole box, its edges on the box's edges: four corners and no line down the middle
  const halves = outline(gen, "halves");
  assert.equal(subpaths(halves).length, 1);
  assert.equal(points(halves).length, 4, halves);
  assert.ok(!points(halves).some(([x]) => x === 150), halves);
  // the left half only: four corners
  const left = outline(gen, "left");
  assert.equal(subpaths(left).length, 1);
  assert.deepEqual(
    points(left)
      .map((p) => p.join(","))
      .sort(),
    ["0,0", "0,300", "150,0", "150,300"],
  );
  // squares meeting at a corner, and circles touching at a point, are two pieces each
  assert.equal(subpaths(outline(gen, "corners")).length, 2);
  assert.equal(subpaths(outline(gen, "rings")).length, 2);
});

test("a built shape is clipped to its box, with a straight edge where a part crosses it; a cutout's child keeps its box", () => {
  const gen = sketch({
    edge: { parts: [{ shape: "circle", at: [0.9, 0.5], size: 0.6 }] },
  });
  const d = outline(gen, "edge");
  for (const [x, y] of points(d)) assert.ok(x <= 300 && y >= 0 && y <= 300, d);
  assert.match(d, /L300 /);
  // the child is painted in 1.2 × the cutout's size, as for a shape inside its box
  const look = createGenerator({
    palette,
    roles: accentRoles(3, inks),
    userShapes: {
      edge: { parts: [{ shape: "circle", at: [0.9, 0.5], size: 0.6 }] },
    },
    patterns: ["dots"],
    layouts: { card: cutout({ shape: "edge", size: 0.5 }, fill("p")) },
    sizes: { card: [S, S] },
  });
  const [item] = look.compose([{ id: "c" }]).collection;
  const child = look
    .geometry(item, "card")
    .regions.find((r) => r.path.at(-1) === "child");
  assert.deepEqual(child.box, [60, 60, 180, 180]);
});

test("a built shape can name another; one that reaches itself is refused, naming the chain", () => {
  const gen = sketch(
    {
      ...SUITS,
      // the open heart, small, cut from a spade
      stencil: {
        parts: [
          { shape: "spade" },
          { shape: "open-heart", at: [0.5, 0.4], size: 0.3, cut: true },
        ],
      },
    },
    ["stencil"],
  );
  // the spade, the heart's hole (now filled again, as a piece inside the cut) and the cut heart's outline
  assert.equal(subpaths(outline(gen, "stencil")).length, 3);
  assert.throws(
    () =>
      sketch(
        {
          a: { parts: [{ shape: "b" }] },
          b: { parts: [{ shape: pick("circle", "a") }] },
        },
        ["a"],
      ),
    /userShapes\.a reaches itself: a → b → a/,
  );
  assert.throws(
    () => sketch({ a: { parts: [{ shape: "a" }] } }),
    /userShapes\.a reaches itself: a → a/,
  );
});

test("createGenerator refuses what a part can't hold, naming the path", () => {
  const refused = (part, message) =>
    assert.throws(
      () => sketch({ s: { parts: [part] } }),
      (e) =>
        message.test(e.message) && /userShapes\.s\.parts\[0\]/.test(e.message),
      JSON.stringify(part),
    );
  refused({ shape: "circle", colour: "a" }, /has no option "colour"/);
  refused({ at: [0.5, 0.5] }, /needs "shape"/);
  refused(
    { shape: "circle", size: cycle(0.2, 0.4) },
    /can't use cycle: a shape belongs to the item, not to a cell/,
  );
  refused({ shape: "circle", size: step(0.2, 0.1) }, /can't use step/);
  refused(
    { shape: "circle", size: shared(range(0.2, 0.4), "k") },
    /can't use shared/,
  );
  refused(
    { shape: "circle", size: once(range(0.2, 0.4)) },
    /once only with a key/,
  );
  refused({ shape: param("kind") }, /can't be a param/);
  refused(
    { shape: range(0, 1) },
    /a shape's name, or a pick, lookup, byVariant, byChoice, byContrast or once\(…, key\) of names/,
  );
  refused({ shape: pick("circle", "blob") }, /"blob" is not a shape/);
  refused(
    { shape: lookup("suit", { spade: "spade" }) },
    /"spade" is not a shape/,
  );
  refused({ shape: "circle", key: param("k") }, /key must be a string/);
  refused({ shape: "circle", at: [0.5] }, /must be a point/);
  refused({ shape: "circle", size: "big" }, /size must be a number/);
  refused({ shape: "circle", mirror: "z" }, /mirror must be "x" or "y"/);
  refused({ shape: "circle", cut: "yes" }, /cut must be true or false/);
  // [w, h] only when no shape the part can name keeps its proportions; a built shape keeps them when any of its parts does
  refused(
    { shape: "circle", size: [0.5, 0.4] },
    /\[w, h\] can't size a part whose shape keeps its proportions \(circle\)/,
  );
  refused(
    { shape: pick("square", "hexagon"), size: [0.5, 0.4] },
    /\(hexagon\)/,
  );
  assert.throws(
    () =>
      sketch({
        ...SUITS,
        s: { parts: [{ shape: "club", size: [0.5, 0.4] }] },
      }),
    /userShapes\.s\.parts\[0\]\.size: \[w, h\] can't size a part whose shape keeps its proportions \(club\)/,
  );
  sketch({
    bars: {
      parts: [
        { shape: "square", size: [0.2, 1] },
        { shape: "square", size: [1, 0.2] },
      ],
    },
    t: { parts: [{ shape: "bars", size: [0.5, 1] }] },
  });
  assert.throws(
    () => sketch({ s: { parts: [], colour: "a" } }),
    /userShapes\.s: a built shape has "colour"; it is \{ parts: \[\.\.\.\] \}/,
  );
  // a value that resolves badly is refused when drawn, naming the path
  const gen = sketch({ s: { parts: [{ shape: "circle", size: param("s") }] } });
  assert.throws(
    () => gen.geometry({ ...seeded(1), params: { s: "big" } }, "s"),
    /userShapes\.s\.parts\[0\]\.size: a part's size must be a number, not "big"/,
  );
});

test("random values are drawn once per design from its seed: two seeds draw different clubs", () => {
  const gen = sketch(SUITS, ["club"]);
  const clubs = [1, 2, 3].map((seed) => outline(gen, "club", seeded(seed)));
  assert.equal(new Set(clubs).size, 3);
  assert.equal(outline(gen, "club", seeded(2)), clubs[1]);
  // once with a key: the three leaves share one size; the centre circle is the only other radius
  for (const d of clubs) {
    const leaves = new Set(radii(d).filter((r) => r !== 45));
    assert.equal(leaves.size, 1, d);
  }
});

test("on one design, a cutout's club and a pattern cell's club are the same club", () => {
  const look = createGenerator({
    palette,
    roles: accentRoles(3, inks),
    userShapes: SUITS,
    patterns: {
      pips: layers(ground("base"), shape("club", { colour: "a" })),
      field: layers(
        ground("base"),
        repeat(
          { lattice: "square", across: 3 },
          shape("club", { colour: "b" }),
        ),
      ),
    },
    slots: { p: ["pips"], f: ["field"] },
    layouts: {
      card: over(fill("p"), cutout({ shape: "club", size: 1, colour: "ink" })),
      field: fill("f"),
    },
    sizes: { card: [S, S], field: [S, S] },
  });
  const items = look.compose([{ id: "a" }, { id: "b" }]).collection;
  for (const item of items) {
    const d = look
      .geometry(item, "card")
      .regions.find((r) => r.type === "cutout").outline;
    const svg = look.draw(item, "card").svg;
    // the pattern's club (size 1 in the 300px region, centred) and the cutout's club are one path
    assert.equal(svg.split(`d="${d}"`).length - 1, 2, item.id);
    // a cell's club in the field is the same club, smaller: the same radii, in proportion
    const cell = look
      .draw(item, "field")
      .svg.match(/<path d="(M[^"]*A[^"]*)" fill/)[1];
    assert.deepEqual(
      radii(cell).map((r) => Math.round(r * 3)),
      radii(d).map((r) => Math.round(r)),
    );
  }
  const [a, b] = items.map(
    (item) =>
      look.geometry(item, "card").regions.find((r) => r.type === "cutout")
        .outline,
  );
  assert.notEqual(a, b);
});

test("a part's numbers are keyed by its key or its place: adding a part after the others, or inserting a keyed one, changes no other", () => {
  const dot = (x, key) => ({
    shape: "square",
    at: [range(x, x + 0.1), range(0.1, 0.9)],
    size: 0.05,
    ...(key ? { key } : {}),
  });
  const shapesOf = (parts) => sketch({ dots: { parts } }, ["dots"]);
  const set = (parts) => new Set(subpaths(outline(shapesOf(parts), "dots")));
  const two = set([dot(0.2), dot(0.6)]);
  // a part added after them
  const three = set([dot(0.2), dot(0.6), dot(0.4)]);
  for (const p of two) assert.ok(three.has(p));
  // a part inserted before them, without keys: their places change, and so do their numbers
  const inserted = set([dot(0.4), dot(0.2), dot(0.6)]);
  assert.ok([...two].some((p) => !inserted.has(p)));
  // with keys, they keep them
  const keyed = set([dot(0.2, "a"), dot(0.6, "b")]);
  const keyedInserted = set([dot(0.4, "c"), dot(0.2, "a"), dot(0.6, "b")]);
  for (const p of keyed) assert.ok(keyedInserted.has(p));
  // renaming the shape redraws it
  const renamed = sketch({ spots: { parts: [dot(0.2), dot(0.6)] } }, ["spots"]);
  assert.notDeepEqual(new Set(subpaths(outline(renamed, "spots"))), two);
});

test("once with a key is shared by the parts of one shape only; two parts that name the same built shape draw the same", () => {
  const gen = sketch(
    {
      a: { parts: [{ shape: "circle", size: once(range(0.2, 0.9), "k") }] },
      b: { parts: [{ shape: "circle", size: once(range(0.2, 0.9), "k") }] },
      pair: {
        parts: [
          { shape: "a", at: [0.25, 0.5], size: 0.5 },
          { shape: "a", at: [0.75, 0.5], size: 0.5 },
        ],
      },
    },
    ["a", "b", "pair"],
  );
  const item = seeded(7);
  assert.notDeepEqual(
    radii(outline(gen, "a", item)),
    radii(outline(gen, "b", item)),
  );
  const [left, right] = subpaths(outline(gen, "pair", item));
  assert.deepEqual(radii(left), radii(right));
  assert.ok(
    Math.abs(radii(left)[0] - radii(outline(gen, "a", item))[0] / 2) <= 0.01,
  );
});

test("a part's when, cut, size of 0 and a shape that ends up empty", () => {
  const gen = sketch({
    maybe: {
      parts: [
        { shape: "square", size: 0.4 },
        {
          shape: "circle",
          at: [0.5, 0.1],
          size: 0.1,
          when: param("dot", false),
        },
        { shape: "circle", at: [0.5, 0.9], size: param("foot", 0) },
      ],
    },
    none: {
      parts: [
        { shape: "square", size: 0.4 },
        { shape: "square", size: 0.6, cut: true },
      ],
    },
  });
  assert.equal(subpaths(outline(gen, "maybe")).length, 1);
  assert.equal(
    subpaths(outline(gen, "maybe", { ...seeded(1), params: { dot: true } }))
      .length,
    2,
  );
  assert.equal(
    subpaths(outline(gen, "maybe", { ...seeded(1), params: { foot: 0.1 } }))
      .length,
    2,
  );
  // an empty shape: outline "", the anchor still its size square; drawn, nothing at all
  const [region] = gen.geometry(seeded(1), "none").regions;
  assert.equal(region.outline, "");
  assert.deepEqual(region.box, [0, 0, 300, 300]);
  const look = createGenerator({
    palette,
    roles: accentRoles(3, inks),
    userShapes: {
      none: {
        parts: [
          { shape: "square", size: 0.4 },
          { shape: "square", size: 0.6, cut: true },
        ],
      },
    },
    layouts: {
      card: over(
        solid("paper"),
        cutout({
          shape: "none",
          content: "photo",
          stroke: "ink",
          strokeWidth: 4,
        }),
      ),
    },
    sizes: { card: [S, S] },
  });
  const [item] = look.compose([{ id: "e" }]).collection;
  const { svg } = look.draw(item, "card", { placeholders: true });
  assert.equal(svg.match(/<path/g), null, svg);
});

test("a cutout's stroke follows the whole outline, with no line inside joined parts; patterns stretch a built shape only when it can stretch", () => {
  const look = createGenerator({
    palette,
    roles: accentRoles(3, inks),
    userShapes: {
      ...SUITS,
      cross: {
        parts: [
          { shape: "square", size: [0.3, 1] },
          { shape: "square", size: [1, 0.3] },
        ],
      },
    },
    patterns: {
      wide: layers(
        ground("base"),
        shape("cross", { stretch: true, colour: "a" }),
        shape("club", { stretch: true, colour: "b" }),
      ),
    },
    layouts: {
      card: over(
        solid("paper"),
        cutout({
          shape: "club",
          size: 1,
          colour: "red",
          stroke: "ink",
          strokeWidth: 4,
        }),
      ),
      wide: fill("p"),
    },
    sizes: { card: [S, S], wide: [S, S / 2] },
  });
  const [item] = look.compose([{ id: "s" }]).collection;
  const d = look
    .geometry(item, "card")
    .regions.find((r) => r.type === "cutout").outline;
  const { svg } = look.draw(item, "card");
  assert.ok(
    svg.includes(
      `<path d="${d}" fill="none" stroke="#141414" stroke-width="4"/>`,
    ),
  );
  assert.equal(subpaths(d).length, 1);
  // the cross fills the wide region's whole width and height; the club keeps its proportions
  const wide = look.draw(item, "wide").svg,
    // the ground, then the cross and the club
    [, cross, club] = [...wide.matchAll(/<path d="([^"]+)" fill/g)].map((m) =>
      points(m[1]),
    );
  const span = (pts, i) =>
    Math.max(...pts.map((p) => p[i])) - Math.min(...pts.map((p) => p[i]));
  assert.deepEqual([span(cross, 0), span(cross, 1)], [300, 150]);
  assert.ok(span(club, 0) <= 150, String(span(club, 0)));
});

test("a look's own command shapes, used alone, draw as before", () => {
  const layouts = {
    card: over(
      solid("paper"),
      cutout({ shape: "heart", size: 0.8, colour: "red" }),
    ),
  };
  const plain = createGenerator({
    palette,
    roles: accentRoles(3, inks),
    userShapes: { heart: HEART },
    layouts,
    sizes: { card: [S, S] },
  });
  const both = createGenerator({
    palette,
    roles: accentRoles(3, inks),
    userShapes: SUITS,
    layouts,
    sizes: { card: [S, S] },
  });
  const [a] = plain.compose([{ id: "h" }]).collection;
  const [b] = both.compose([{ id: "h" }]).collection;
  assert.deepEqual(a, b);
  assert.equal(plain.draw(a, "card").svg, both.draw(b, "card").svg);
  assert.match(
    plain.draw(a, "card").svg,
    /M150 252L54 148\.8A60 60 0 1 1 150 79\.44A60 60 0 1 1 246 148\.8Z/,
  );
});

test("the outline is the same in every engine: pinned for one design, and for parts turned by other than right angles", () => {
  // the numbers come from the seed's stream, the outline from arithmetic and square roots on points rounded to 6 places;
  // a turn by other than a right angle uses sine and cosine, before the rounding
  const built = {
    spade: SUITS.spade,
    club: SUITS.club,
    turned: {
      parts: [
        { shape: "square", size: 0.5, rotate: 30, at: [0.4, 0.45] },
        { shape: "circle", size: 0.44, rotate: 17, at: [0.62, 0.6], cut: true },
      ],
    },
  };
  const plain = { heart: HEART };
  const shapes = shapesFor(
    plain,
    built,
    checkBuiltShapes(built, plain),
    986781,
    {},
  );
  assert.deepEqual(
    [...shapes.club],
    [
      ["M", -0.408967, 0.05],
      ["A", 0.205256, 0, 1, -0.192734, -0.154962],
      ["A", 0.205256, 0, 1, 0, -0.430813],
      ["A", 0.205256, 0, 1, 0.19284, -0.155251],
      ["A", 0.205256, 0, 1, 0.396701, 0.05],
      ["A", 0.205256, 0, 1, 0.051011, 0.199694],
      ["L", 0.11, 0.5],
      ["L", -0.11, 0.5],
      ["L", -0.047839, 0.183544],
      ["A", 0.205256, 0, 1, -0.203711, 0.255256],
      ["A", 0.205256, 0, 1, -0.408967, 0.05],
      ["Z"],
    ],
  );
  assert.deepEqual(
    [...shapes.spade],
    [
      ["M", -0.397799, 0.072983],
      ["A", 0.21, 0, 1, -0.336, -0.0758],
      ["L", 0, -0.437],
      ["L", 0.336, -0.0758],
      ["A", 0.21, 0, 1, 0.397799, 0.072983],
      ["A", 0.21, 0, 1, 0.187799, 0.282983],
      ["A", 0.21, 0, 1, 0.029638, 0.211132],
      ["L", 0.15, 0.5],
      ["L", -0.15, 0.5],
      ["L", -0.029638, 0.211132],
      ["A", 0.21, 0, 1, -0.187799, 0.282983],
      ["A", 0.21, 0, 1, -0.397799, 0.072983],
      ["Z"],
    ],
  );
  assert.deepEqual(
    [...shapes.turned],
    [
      ["M", -0.441506, 0.041506],
      ["L", -0.191506, -0.391506],
      ["L", 0.241506, -0.141506],
      ["L", 0.21628, -0.097813],
      ["A", 0.22, 0, 0, -0.1, 0.1],
      ["A", 0.22, 0, 0, -0.003172, 0.282287],
      ["L", -0.008494, 0.291506],
      ["Z"],
    ],
  );
  // and as SVG
  assert.equal(
    outline(sketch(SUITS, ["club"]), "club", seeded(986781)),
    "M27.31 165A61.58 61.58 0 0 1 92.18 103.51A61.58 61.58 0 0 1 150 20.76A61.58 61.58 0 0 1 207.85 103.42A61.58 61.58 0 0 1 269.01 165A61.58 61.58 0 0 1 165.3 209.91L183 300L117 300L135.65 205.06A61.58 61.58 0 0 1 88.89 226.58A61.58 61.58 0 0 1 27.31 165Z",
  );
});

test("a part is sized and mirrored, then turned, then placed; a turned circle keeps its centre", () => {
  const gen = sketch({
    // a half-square triangle, a quarter of the box, flipped across x, turned a quarter turn, centred at [.25, .25]
    order: {
      parts: [
        { shape: "half", size: 0.5, mirror: "x", rotate: 90, at: [0.25, 0.25] },
      ],
    },
    // a bar sized before it is turned: tall, not wide
    upright: { parts: [{ shape: "square", size: [0.5, 0.1], rotate: 90 }] },
    turned: {
      parts: [{ shape: "circle", size: 0.44, rotate: 17, at: [0.413, 0.577] }],
    },
  });
  // sized: (-.25,-.25) (.25,-.25) (-.25,.25); mirrored: (.25,-.25) (-.25,-.25) (.25,.25); turned: (.25,.25) (.25,-.25)
  // (-.25,.25); placed: (0,0) (0,-.5) (-.5,0), at 300px
  assert.deepEqual(points(outline(gen, "order")).map(String).sort(), [
    "0,150",
    "150,0",
    "150,150",
  ]);
  const xs = points(outline(gen, "upright")).map(([x]) => x),
    ys = points(outline(gen, "upright")).map(([, y]) => y);
  assert.equal(Math.max(...xs) - Math.min(...xs), 30);
  assert.equal(Math.max(...ys) - Math.min(...ys), 150);
  // every arc of the turned circle has its radius, and every point lies on the circle round the placed centre
  const d = outline(gen, "turned");
  for (const r of radii(d)) assert.equal(r, 66);
  for (const [x, y] of points(d))
    assert.ok(Math.abs(Math.hypot(x - 123.9, y - 173.1) - 66) < 0.02, d);
});

// A deck's suits as built shapes, for reads: badge takes its suit's shape by lookup, a hole for queens only, an inset
// square for kings only (by a param), and a dot on about half the cards (by chance, so it can't be resolved)
const readsLook = (extra = {}) => ({
  palette,
  roles: accentRoles(3, inks),
  userShapes: {
    ...SUITS,
    seal: { parts: [{ shape: "circle", size: param("seal") }] },
    badge: {
      parts: [
        { shape: lookup("suit", { spade: "spade", heart: "heart" }) },
        {
          shape: "circle",
          size: 0.3,
          cut: true,
          when: lookup("rank", { 12: true }, false),
        },
        {
          shape: "square",
          size: param("inset"),
          when: lookup("rank", { 13: true }, false),
        },
        {
          shape: "circle",
          size: 0.1,
          at: [param("dotx"), 0.5],
          when: chance(0.5),
        },
      ],
    },
  },
  patterns: {
    byParam: layers(ground("base"), shape(param("kind"), { colour: "a" })),
    byLookup: layers(
      ground("base"),
      shape(lookup("suit", { spade: "seal", heart: "badge" }), { colour: "a" }),
    ),
    byPick: layers(
      ground("base"),
      shape(pick("seal", "badge"), { colour: "a" }),
    ),
  },
  slots: { k: ["byParam"], l: ["byLookup"], p: ["byPick"] },
  windows: ["circle", "seal"],
  layouts: {
    big: over(solid("paper"), cutout({ shape: "badge", size: 0.8 })),
    kinds: fill("k"),
    looked: fill("l"),
    picked: fill("p"),
    window: over(solid("paper"), cutout({ windowSlot: "window" })),
  },
  sizes: {
    big: [S, S],
    kinds: [S, S],
    looked: [S, S],
    picked: [S, S],
    window: [S, S],
  },
  ...extra,
});
// the fields of an item's problems, layout by layout: "layout kind field problem"
const listed = (problems, layout) =>
  problems
    .filter((p) => p.layout === layout)
    .map((p) => `${p.field} ${p.problem}`)
    .sort();

test("reads: a shape's parts are read wherever it is reached; a param read only by parts is read, and closed by lookups", () => {
  const gen = createGenerator(readsLook());
  // big reaches badge through its cutout: every part, without an item
  assert.deepEqual(gen.reads.big.params, {
    suit: { required: true, values: ["spade", "heart"], closed: true },
    rank: { required: false, values: ["12", "13"] },
    inset: { required: true },
    dotx: { required: true },
  });
  // a kind given by param could name any built shape: every one is read
  assert.deepEqual(Object.keys(gen.reads.kinds.params).sort(), [
    "dotx",
    "inset",
    "kind",
    "rank",
    "seal",
    "suit",
  ]);
  // a lookup or a pick of kinds, without an item: every entry
  assert.deepEqual(Object.keys(gen.reads.looked.params).sort(), [
    "dotx",
    "inset",
    "rank",
    "seal",
    "suit",
  ]);
  assert.deepEqual(Object.keys(gen.reads.picked.params).sort(), [
    "dotx",
    "inset",
    "rank",
    "seal",
    "suit",
  ]);
  // a cutout without a shape of its own reaches every window
  assert.deepEqual(gen.reads.window.params, { seal: { required: true } });
  // a look without built shapes reads as before
  const plain = createGenerator({
    ...readsLook(),
    userShapes: { heart: HEART },
    patterns: { byParam: readsLook().patterns.byParam },
    slots: { k: ["byParam"] },
    windows: ["circle", "heart"],
    layouts: {
      kinds: fill("k"),
      window: over(solid("paper"), cutout({ windowSlot: "window" })),
    },
  });
  assert.deepEqual(plain.reads.kinds.params, { kind: { required: true } });
  assert.deepEqual(plain.reads.window.params, {});
});

test("reads for an item: a part's when that reads only params is resolved; one with a random value isn't; lookups choose", () => {
  const gen = createGenerator(readsLook());
  const designed = (params) => {
    const [item] = gen.compose([{ id: "card", params }]).collection;
    return item;
  };
  // a queen of spades: the hole's part is kept, the king's inset isn't, so inset isn't needed; the dot's part is read
  const queen = designed({ suit: "spade", rank: 12, dotx: 0.5 });
  assert.deepEqual(listed(gen.problems(queen), "big"), []);
  const king = designed({ suit: "spade", rank: 13, dotx: 0.5 });
  assert.deepEqual(listed(gen.problems(king), "big"), ["inset missing"]);
  assert.throws(
    () => gen.draw(king, "big"),
    /layout "big" needs params "inset"/,
  );
  const noDot = designed({ suit: "spade", rank: 12 });
  assert.deepEqual(listed(gen.problems(noDot), "big"), ["dotx missing"]);
  // a suit no table names is unmatched, in the parts too
  const club = designed({ suit: "club", rank: 12, dotx: 0.5 });
  assert.deepEqual(listed(gen.problems(club), "big"), ["suit unmatched"]);
  // a kind by param reaches the shape the item names; by lookup, the chosen entry; by pick, every shape it can name
  const sealed = designed({
    kind: "seal",
    seal: 0.5,
    suit: "spade",
    rank: 1,
    dotx: 0.5,
  });
  assert.deepEqual(listed(gen.problems(sealed), "kinds"), []);
  assert.deepEqual(listed(gen.problems(designed({ kind: "seal" })), "kinds"), [
    "seal missing",
  ]);
  assert.deepEqual(
    listed(gen.problems(designed({ suit: "spade" })), "looked"),
    ["seal missing"],
  );
  assert.deepEqual(
    listed(gen.problems(designed({ suit: "heart" })), "looked"),
    ["dotx missing"],
  );
  assert.deepEqual(
    listed(gen.problems(designed({ suit: "spade" })), "picked"),
    ["dotx missing", "seal missing"],
  );
  // a param read only by parts is read, not unread
  assert.ok(!gen.problems(queen).some((p) => p.field === "dotx"));
});

test("reads for drafts and windows: a draft reaches every window, a design its own", () => {
  const gen = createGenerator(readsLook());
  const draft = { id: "draft", params: {} };
  assert.deepEqual(listed(gen.problems(draft), "window"), ["seal missing"]);
  const [item] = gen.compose([{ id: "w" }]).collection;
  const inWindow = (window) => ({
    ...item,
    design: { ...item.design, windows: { window } },
  });
  assert.deepEqual(listed(gen.problems(inWindow("circle")), "window"), []);
  assert.deepEqual(listed(gen.problems(inWindow("seal")), "window"), [
    "seal missing",
  ]);
  // a draft's part whens are resolved by its params too
  assert.deepEqual(
    listed(
      gen.problems({ id: "q", params: { suit: "heart", rank: 12, dotx: 0.5 } }),
      "big",
    ),
    [],
  );
  assert.deepEqual(
    listed(
      gen.problems({ id: "k", params: { suit: "heart", rank: 13, dotx: 0.5 } }),
      "big",
    ),
    ["inset missing"],
  );
  // an open pattern's motif: for a draft every motif, for a design its own
  const open = createGenerator({
    palette,
    roles: accentRoles(3, inks),
    userShapes: { seal: { parts: [{ shape: "circle", size: param("seal") }] } },
    motifs: ["circle", "seal"],
    patterns: { tiles: true },
    layouts: { card: fill("p") },
    sizes: { card: [S, S] },
  });
  assert.deepEqual(listed(open.problems({ id: "d" }), "card"), [
    "seal missing",
  ]);
  const [o] = open.compose([{ id: "o" }]).collection;
  const motif = (m) => ({
    ...o,
    design: { ...o.design, patterns: { p: `tiles(${m})` } },
  });
  assert.deepEqual(listed(open.problems(motif("circle")), "card"), []);
  assert.deepEqual(listed(open.problems(motif("seal")), "card"), [
    "seal missing",
  ]);
});

test("geometry gives a cutout's built outline and the shape's name; it throws for an unmatched lookup in a reached cutout's shape", () => {
  const gen = createGenerator(readsLook());
  const [item] = gen.compose([
    { id: "q", params: { suit: "spade", rank: 12, dotx: 0.5 } },
  ]).collection;
  const regions = gen.geometry(item, "big").regions;
  // the solid, the cutout; parts are not regions
  assert.deepEqual(
    regions.map((r) => r.type),
    ["over", "solid", "cutout"],
  );
  const cut = regions[2];
  assert.equal(cut.shape, "badge");
  // the spade and the queen's hole, and the dot inside it on about half the cards
  assert.ok([2, 3].includes(subpaths(cut.outline).length), cut.outline);
  assert.ok(gen.draw(item, "big").svg.includes(`d="${cut.outline}"`));
  assert.throws(
    () =>
      gen.geometry(
        { ...item, params: { ...item.params, suit: "club" } },
        "big",
      ),
    /has no entry for params "suit" \("club"\)/,
  );
});

// A reference for the fuzz below, independent of the outline module: shape commands flattened to polygons (with sine and
// cosine, which a test may use), and the nonzero winding number of a point
function flatten(cmds, n = 128) {
  const polys = [];
  let at = null,
    cur = null;
  for (const c of cmds) {
    if (c[0] === "M") {
      cur = [[c[1], c[2]]];
      polys.push(cur);
      at = [c[1], c[2]];
    } else if (c[0] === "L") {
      cur.push([c[1], c[2]]);
      at = [c[1], c[2]];
    } else if (c[0] === "A") {
      let [, r, large, sweep, x, y] = c;
      const dx = x - at[0],
        dy = y - at[1],
        l = Math.hypot(dx, dy);
      if (l === 0) continue;
      r = Math.max(r, l / 2);
      const off = Math.sqrt(Math.max(0, r * r - (l * l) / 4)) / l,
        side = sweep !== large ? 1 : -1;
      const cx = (at[0] + x) / 2 - side * off * dy,
        cy = (at[1] + y) / 2 + side * off * dx;
      const a0 = Math.atan2(at[1] - cy, at[0] - cx);
      let d = Math.atan2(y - cy, x - cx) - a0;
      if (sweep === 1) while (d <= 0) d += 2 * Math.PI;
      else while (d >= 0) d -= 2 * Math.PI;
      const k = Math.max(2, Math.ceil((n * Math.abs(d)) / (2 * Math.PI)));
      for (let i = 1; i <= k; i++)
        cur.push([
          cx + r * Math.cos(a0 + (d * i) / k),
          cy + r * Math.sin(a0 + (d * i) / k),
        ]);
      at = [x, y];
    }
  }
  return polys;
}
function winding(polys, [px, py]) {
  let w = 0;
  for (const poly of polys)
    for (let i = 0; i < poly.length; i++) {
      const [ax, ay] = poly[i],
        [bx, by] = poly[(i + 1) % poly.length],
        side = (bx - ax) * (py - ay) - (px - ax) * (by - ay);
      if (ay <= py) {
        if (by > py && side > 0) w++;
      } else if (by <= py && side < 0) w--;
    }
  return w;
}
// how many of `samples` points the built shape fills differently from its parts, each filled by the nonzero rule, joined
// or cut in turn and clipped to the box
function mismatches(parts, samples = 500) {
  const built = { s: { parts } },
    plain = { heart: HEART };
  const got = flatten(
    shapesFor(plain, built, checkBuiltShapes(built, plain), 1, {}).s,
  );
  const placed = parts.map((p) => {
    const [sw, sh] = Array.isArray(p.size)
        ? p.size
        : [p.size ?? 1, p.size ?? 1],
      t = ((p.rotate ?? 0) * Math.PI) / 180,
      [ax, ay] = p.at ?? [0.5, 0.5];
    const pt = (x, y) => [
      Math.cos(t) * x * sw - Math.sin(t) * y * sh + ax - 0.5,
      Math.sin(t) * x * sw + Math.cos(t) * y * sh + ay - 0.5,
    ];
    const cmds = shapeOf(p.shape).map((c) =>
      c[0] === "Z"
        ? c
        : c[0] === "A"
          ? ["A", c[1] * sw, c[2], c[3], ...pt(c[4], c[5])]
          : [c[0], ...pt(c[1], c[2])],
    );
    return { cut: !!p.cut, polys: flatten(cmds) };
  });
  let bad = 0,
    s = 7;
  for (let i = 0; i < samples; i++) {
    s = (s * 16807) % 2147483647;
    const x = (s / 2147483647) * 1.1 - 0.55;
    s = (s * 16807) % 2147483647;
    const y = (s / 2147483647) * 1.1 - 0.55;
    let inside = false;
    for (const pl of placed) {
      const b = winding(pl.polys, [x, y]) !== 0;
      inside = pl.cut ? inside && !b : inside || b;
    }
    inside = inside && Math.abs(x) < 0.5 && Math.abs(y) < 0.5;
    if (inside !== (winding(got, [x, y]) !== 0)) bad++;
  }
  return bad;
}
const shapeOf = (name) => (name === "heart" ? HEART : SHAPES[name]);

// Near coincidences, in tests of their own so that none takes long. First, a sample of the two-part shapes on the grid of
// thirds, every 211th, by the first part's shape
const onThirds = {};
{
  const thirds = [0.166667, 0.333333, 0.5, 0.666667, 0.833333],
    sizes = [0.166667, 0.333333, 0.666667, 0.5, 1],
    kinds = ["circle", "square", "semi", "quarter", "triangle", "diamond"];
  let n = 0;
  for (const s1 of kinds) {
    onThirds[s1] = [];
    for (const x1 of thirds)
      for (const y1 of thirds)
        for (const z1 of sizes)
          for (const s2 of kinds)
            for (const x2 of thirds)
              for (const y2 of thirds)
                for (const z2 of sizes) {
                  if (n++ % 211) continue;
                  onThirds[s1].push([
                    { shape: s1, at: [x1, y1], size: z1 },
                    { shape: s2, at: [x2, y2], size: z2, cut: n % 2 === 0 },
                  ]);
                }
  }
}
for (const [kind, cases] of Object.entries(onThirds))
  test(`near coincidences: parts placed in thirds written to 6 places build closed and right: ${kind} first`, () => {
    for (const parts of cases)
      assert.ok(mismatches(parts) <= 3, JSON.stringify(parts));
  });
test("near coincidences: the parts placed in thirds are more than 1500 shapes", () => {
  const checked = Object.values(onThirds).flat().length;
  assert.ok(checked > 1500);
});

test("near coincidences: two circles nearly one build closed and right", () => {
  // their centres 1e-4 apart: an arc between two points bulges, by less than a cell, past the leftmost of them, so that
  // point is not on the outline round the whole
  assert.ok(
    mismatches(
      [
        { shape: "circle", at: [0.250002, 0.75], size: 1.000002, rotate: 30 },
        { shape: "circle", at: [0.25, 0.7501], size: 0.999999, rotate: 180 },
      ],
      4000,
    ) <= 3,
  );
});

// grid places, sizes and turns, nudged by a few millionths, two to six parts: 400 shapes, by their number of parts
const nudged = { 2: [], 3: [], 4: [], 5: [], 6: [] };
{
  const names = [
      "circle",
      "square",
      "triangle",
      "semi",
      "quarter",
      "arc",
      "diamond",
      "hexagon",
      "band",
      "bar",
      "half",
    ],
    nudges = [0, 0, 1e-6, -1e-6, 2e-6, 5e-7, 1e-5, -3e-6, 1e-4];
  let seed = 12345;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const r6 = (x) => Math.round(x * 1e6) / 1e6;
  for (let t = 0; t < 400; t++) {
    const k = 2 + Math.floor(rnd() * 5);
    nudged[k].push(
      Array.from({ length: k }, (_, i) => ({
        shape: names[Math.floor(rnd() * names.length)],
        at: [0, 0].map(() =>
          r6(
            Math.round(rnd() * 4) / 4 +
              nudges[Math.floor(rnd() * nudges.length)],
          ),
        ),
        size: r6(
          [0.25, 0.5, 0.5, 1][Math.floor(rnd() * 4)] +
            nudges[Math.floor(rnd() * nudges.length)],
        ),
        rotate: [0, 0, 90, 180, 45, 30][Math.floor(rnd() * 6)],
        cut: i > 0 && rnd() < 0.4,
      })),
    );
  }
}
for (const [k, cases] of Object.entries(nudged))
  test(`near coincidences: ${k} parts at grid places nudged by millionths build closed and right`, () => {
    for (const parts of cases)
      assert.ok(mismatches(parts) <= 3, JSON.stringify(parts));
  });

test("keep: ['seed'] keeps a design's built shapes; keep: ['windows'] keeps only the window's name", () => {
  const look = createGenerator({
    palette,
    roles: accentRoles(3, inks),
    userShapes: SUITS,
    windows: ["club", "circle"],
    patterns: ["dots", "stripes"],
    layouts: {
      card: over(
        fill("p"),
        cutout({ windowSlot: "window", size: 1, colour: "ink" }),
      ),
    },
    sizes: { card: [S, S] },
  });
  const collection = look.compose(
    ["a", "b", "c", "d"].map((id) => ({ id })),
  ).collection;
  const item = collection.find((it) => it.design.windows.window === "club");
  const clubOf = (design) =>
    look
      .geometry({ ...item, design }, "card")
      .regions.find((r) => r.type === "cutout");
  const mine = clubOf(item.design).outline;
  // the same seed: the same club, whatever else changes
  for (const d of look.options(collection, item.id, {
    keep: ["seed", "windows"],
  }))
    assert.equal(clubOf(d).outline, mine);
  // the window kept, a new seed: a club, but another one
  const others = look
    .options(collection, item.id, { keep: ["windows"] })
    .filter((d) => d.seed !== item.design.seed);
  assert.ok(others.length > 0);
  for (const d of others) {
    assert.equal(d.windows.window, "club");
    assert.notEqual(clubOf(d).outline, mine);
  }
});

test("changes lists the items an edit to a built shape redraws", () => {
  const lookWith = (spade) => ({
    palette,
    roles: accentRoles(3, inks),
    userShapes: { ...SUITS, spade },
    layouts: {
      card: over(
        solid("paper"),
        cutout({
          shape: "spade",
          size: 0.8,
          colour: "ink",
          when: param("spade", false),
        }),
        cutout({
          shape: "heart",
          size: 0.8,
          colour: "red",
          when: param("heart", false),
        }),
      ),
    },
    sizes: { card: [S, S] },
  });
  const before = createGenerator(lookWith(SUITS.spade));
  const longer = {
    parts: [
      SUITS.spade.parts[0],
      { ...SUITS.spade.parts[1], size: [0.3, 0.5] },
    ],
  };
  const after = createGenerator(lookWith(longer));
  const { collection } = before.compose([
    { id: "spades", params: { spade: true } },
    { id: "hearts", params: { heart: true } },
  ]);
  assert.deepEqual(
    before.changes(collection, after).items.map((c) => c.id),
    ["spades"],
  );
});

test("a built shape holding a layout frames it by its outline, which moves from design to design; a fill keeps its box", () => {
  const blob = {
    parts: [
      {
        shape: "square",
        at: [range(0.3, 0.7), range(0.3, 0.7)],
        size: range(0.3, 0.6),
      },
      { shape: "diamond", at: [range(0.3, 0.7), 0.5], size: 0.3 },
    ],
  };
  const gen = createGenerator({
    userShapes: { blob },
    layouts: {
      halves: cutout(
        { shape: "blob", size: 1 },
        split("y", [
          [0.5, solid("ink")],
          ["*", solid("paper")],
        ]),
      ),
      filled: cutout({ shape: "blob", size: 1 }, fill("p")),
    },
    sizes: { halves: [S, S], filled: [S, S] },
  });
  const boxesOf = (seed, layout) =>
    gen
      .geometry(seeded(seed), layout)
      .regions.filter((r) => r.type !== "cutout")
      .map((r) => r.box);
  const outlineOf = (seed) =>
    gen.geometry(seeded(seed), "halves").regions[0].outline;
  const split1 = boxesOf(1, "halves"),
    split2 = boxesOf(2, "halves");
  // the split is framed by the outline's bounding box (its parts have no arcs, so their corners bound it)
  for (const seed of [1, 2]) {
    const pts = points(outlineOf(seed)),
      [box] = boxesOf(seed, "halves");
    const xs = pts.map((p) => p[0]),
      ys = pts.map((p) => p[1]);
    const bound = [
      Math.min(...xs),
      Math.min(...ys),
      Math.max(...xs) - Math.min(...xs),
      Math.max(...ys) - Math.min(...ys),
    ];
    box.forEach((n, i) => {
      assert.ok(Math.abs(n - bound[i]) <= 0.02, `${box} ${bound}`);
    });
  }
  assert.notDeepEqual(split1, split2);
  // a fill is painted in 1.2 × the cutout's size, whatever the outline
  assert.deepEqual(boxesOf(1, "filled"), [[-30, -30, 360, 360]]);
  assert.deepEqual(boxesOf(2, "filled"), [[-30, -30, 360, 360]]);
});

test("reads: a built shape reached only inside a pattern's region, in a cutout or a shape holding a child, is read", () => {
  const seal = { parts: [{ shape: "circle", size: param("seal") }] };
  const gen = createGenerator({
    palette,
    roles: accentRoles(3, inks),
    userShapes: { seal },
    patterns: {
      // a cutout in each cell of a lattice
      cells: layers(
        ground("base"),
        repeat(
          { lattice: "square", across: 2 },
          cutout({ shape: "seal", size: 0.8, colour: "a" }),
        ),
      ),
      // a shape holding a child
      held: layers(ground("base"), shape("seal", { size: 0.8 }, solid("a"))),
    },
    slots: { c: ["cells"], h: ["held"] },
    layouts: { inCells: fill("c"), inShape: fill("h") },
    sizes: { inCells: [S, S], inShape: [S, S] },
  });
  for (const layout of ["inCells", "inShape"]) {
    assert.deepEqual(gen.reads[layout].params, { seal: { required: true } });
    const [item] = gen.compose([{ id: layout }]).collection;
    assert.deepEqual(listed(gen.problems(item), layout), ["seal missing"]);
    assert.deepEqual(
      listed(gen.problems({ ...item, params: { seal: 0.5 } }), layout),
      [],
    );
    assert.ok(gen.draw({ ...item, params: { seal: 0.5 } }, layout).svg);
  }
});

test("a built shape with a hole, holding a layout, leaves the hole unfilled, in a cutout and in a pattern's shape", async () => {
  const halves = split("y", [
    [0.5, solid("red")],
    ["*", solid("ink")],
  ]);
  const look = createGenerator({
    palette,
    roles: accentRoles(3, inks),
    userShapes: SUITS,
    patterns: {
      held: layers(ground("paper"), shape("open-heart", { size: 1 }, halves)),
    },
    slots: { h: ["held"] },
    layouts: {
      cut: over(
        solid("paper"),
        cutout({ shape: "open-heart", size: 1 }, halves),
      ),
      pattern: fill("h"),
    },
    sizes: { cut: [S, S], pattern: [S, S] },
  });
  const [item] = look.compose([{ id: "ace" }]).collection;
  for (const layout of ["cut", "pattern"]) {
    const png = await toPng(look.draw(item, layout).svg);
    // the hole's centre is paper; beside it, the top half of the split is red, and below the hole the ink half
    assert.deepEqual(pixel(png, 150, 135), [...hex("#f6f0e1"), 255], layout);
    assert.deepEqual(pixel(png, 150, 100), [...hex("#a8182a"), 255], layout);
    assert.deepEqual(pixel(png, 150, 200), [...hex("#141414"), 255], layout);
  }
});

test("geometry gives no regions inside an empty built shape, as draw paints nothing there; changes compares it", () => {
  const look = (none) => ({
    userShapes: { none },
    layouts: {
      l: cutout(
        { shape: "none", size: 0.8, anchor: "badge" },
        split("y", [
          [0.5, solid("ink")],
          ["*", solid("paper")],
        ]),
      ),
      f: cutout({ shape: "none", size: 0.8 }, fill("p")),
    },
    sizes: { l: [S, S], f: [S, S] },
  });
  const none = { parts: [{ shape: "circle", when: param("on", false) }] };
  const gen = createGenerator(look(none));
  // the cutout's own region, its outline empty and its box and anchor its size square; nothing under its path
  for (const layout of ["l", "f"]) {
    const g = gen.geometry(seeded(1), layout);
    assert.deepEqual(
      g.regions.map((r) => r.type),
      ["cutout"],
    );
    assert.equal(g.regions[0].outline, "");
    assert.deepEqual(g.regions[0].box, [30, 30, 240, 240]);
  }
  assert.deepEqual(gen.geometry(seeded(1), "l").anchors.badge, {
    x: 30,
    y: 30,
    w: 240,
    h: 240,
  });
  // with the part on, the child is framed as usual, every box a number
  const on = gen.geometry({ ...seeded(1), params: { on: true } }, "l").regions;
  assert.equal(on.length, 4);
  for (const r of on) for (const n of r.box) assert.ok(Number.isFinite(n));
  // changes, comparing geometry in a look without a palette, lists the item the part redraws and no error
  const always = createGenerator(
    look({ parts: [{ shape: "circle", when: param("on", true) }] }),
  );
  const items = [seeded(1), { ...seeded(2), params: { on: true } }];
  assert.deepEqual(
    gen.changes(items, always).items.map((c) => [c.id, c.errors]),
    [["card-1", []]],
  );
});

// the limits count each part of a built shape as a node drawn, every time the shape is drawn, with the parts of the built
// shapes it names; over a limit, draw throws the limit's error
const OVER = /this drawing would write more than 250000 pattern nodes/;
// a look drawing `cell` in each cell of a lattice, holding a child, so each cell is written in full
const latticeOf = (userShapes, cell, across = 50, size = 500) => {
  const gen = createGenerator({
    palette,
    roles: accentRoles(3, inks),
    userShapes,
    motifs: ["motif"],
    patterns: {
      grid: repeat({ lattice: "square", across }, cell),
      pip: ground("a"),
    },
    slots: { face: ["grid"], pip: ["pip"] },
    layouts: { tile: fill("face") },
    sizes: { tile: [size, size] },
  });
  return () => gen.draw(gen.compose([{ id: "tile" }]).collection[0], "tile");
};
// n squares, one inside another, each a part; together the box
const nest = (n) => ({
  parts: Array.from({ length: n }, (_, i) => ({
    shape: "square",
    size: (i + 1) / n,
  })),
});

test("the limits count a built shape's parts: 60 parts holding a child in a 100 × 100 lattice are refused", () => {
  const draw = latticeOf(
    { many: nest(60), motif: nest(2) },
    shape("many", { size: 0.9 }, fill("pip")),
    100,
    600,
  );
  assert.throws(draw, OVER);
});

test("the limits count the parts of the built shapes a part names, in a pattern's shape, a motif and a cutout", () => {
  // `nested` has four parts, each the 30 parts of `inner`: 124 nodes each time it is drawn; `flat` has four squares
  const quad = (kind) => ({
    parts: [0.25, 0.75].flatMap((x) =>
      [0.25, 0.75].map((y) => ({ shape: kind, at: [x, y], size: 0.5 })),
    ),
  });
  const shapes = {
    inner: nest(30),
    nested: quad("inner"),
    flat: quad("square"),
  };
  const cells = {
    shape: (kind) => shape(kind, { size: 0.9 }, fill("pip")),
    motif: () => shape("$motif", { size: 0.9 }, fill("pip")),
    cutout: (kind) =>
      cutout({ shape: kind, size: 0.9, colour: "a" }, fill("pip")),
  };
  for (const [where, cell] of Object.entries(cells)) {
    // as a motif, the look's only motif is the shape
    const drawOf = (kind) =>
      latticeOf({ ...shapes, motif: shapes[kind] }, cell(kind));
    assert.throws(drawOf("nested"), OVER, where);
    // the shape it names, drawn alone, and a shape of as many parts that names no built shape, stay within the limits
    assert.ok(drawOf("inner")().svg, where);
    assert.ok(drawOf("flat")().svg, where);
  }
});

test("a look of built shapes within the limits draws: a lattice of spades, clubs and open hearts", () => {
  for (const kind of ["spade", "club", "open-heart"]) {
    const draw = latticeOf(
      { ...SUITS, motif: SUITS.spade },
      shape(kind, { size: 0.9 }, fill("pip")),
      20,
    );
    assert.match(draw().svg, /<path d="M/, kind);
  }
});

// `levels` built shapes, each of 8 parts naming the one below: the top one draws 8 + 64 + … + 8^levels parts
const deep = (levels) => {
  const out = {};
  for (let l = 0; l < levels; l++)
    out[`level${l}`] = {
      parts: Array.from({ length: 8 }, (_, i) => ({
        shape: l ? `level${l - 1}` : "square",
        size: (i + 1) / 8,
      })),
    };
  return out;
};

test("the limits count a built shape's parts in a cutout outside any pattern, and in a window", () => {
  const drawOf = (levels) => {
    const top = `level${levels - 1}`;
    const gen = createGenerator({
      palette,
      roles: accentRoles(3, inks),
      userShapes: deep(levels),
      windows: [top],
      layouts: {
        cut: over(solid("base"), cutout({ shape: top, size: 0.8 })),
        window: over(solid("base"), cutout({ size: 0.8 })),
      },
      sizes: { cut: [S, S], window: [S, S] },
    });
    const [item] = gen.compose([{ id: "deep" }]).collection;
    return (layout) => () => gen.draw(item, layout);
  };
  // 8 + … + 8^6 parts, drawn once, are over the written limit; 8 + … + 8^5 aren't
  for (const layout of ["cut", "window"]) {
    assert.throws(drawOf(6)(layout), OVER, layout);
    assert.ok(drawOf(5)(layout)().svg, layout);
  }
});

test("a part left out by its when counts as one node; the built shape it names doesn't count", () => {
  // n parts, all but the last left out, or every one when `all`
  const off = (n, kind = "square", all = false) => ({
    parts: Array.from({ length: n }, (_, i) => ({
      shape: kind,
      size: (i + 1) / n,
      when: !all && i === n - 1,
    })),
  });
  const cell = (kind) => shape(kind, { size: 0.9 }, fill("pip"));
  // 59 of 60 parts left out: still 60 nodes each time, so the issue's lattice is still refused
  assert.throws(
    latticeOf({ many: off(60), motif: nest(2) }, cell("many"), 100, 600),
    OVER,
  );
  assert.ok(
    latticeOf({ one: nest(1), motif: nest(2) }, cell("one"), 100, 600)().svg,
  );
  // 5 parts left out, each naming a 60-part shape: 5 nodes each time, not 300
  assert.ok(
    latticeOf(
      { many: nest(60), five: off(5, "many", true), motif: nest(2) },
      cell("five"),
      100,
      600,
    )().svg,
  );
});

test("built shapes' parts count against the visited limit, in lattice cells written as copies", () => {
  const cell = (kind) => shape(kind, { size: 0.9, colour: "a" });
  assert.throws(
    latticeOf({ many: nest(300), motif: nest(2) }, cell("many"), 100),
    /this drawing would visit more than 2500000 pattern nodes/,
  );
  assert.ok(
    latticeOf({ many: nest(100), motif: nest(2) }, cell("many"), 100)().svg,
  );
});

test("a built shape's error comes after those of the look's colours and roles", () => {
  // a look with several mistakes reports the same one first
  const bad = { parts: [{ shape: "circle", size: cycle(1, 2) }] };
  const colours = {
    a: "#e8488a",
    b: "#d8322a",
    c: "#f4c82a",
    d: "#2f8a4a",
    e: "#2b56b0",
    f: "#1d2444",
  };
  for (const [more, message] of [
    [{ roles: { base: "zz" } }, /^Error: roles\.base must be a hex colour/],
    [{ palette: { colours: { a: "zz" } } }, /^Error: colour "a" must be a hex/],
    [{ accents: 2 }, /^Error: the look has accents: /],
    [
      { userShapes: { a: [["Q"]], s: bad } },
      /^Error: shape "a" must be a list/,
    ],
    [{ motifs: ["nosuch"] }, /^Error: userShapes\.s\.parts\[0\]\.size: /],
    [{ windows: ["nosuch"] }, /^Error: userShapes\.s\.parts\[0\]\.size: /],
  ])
    assert.throws(
      () =>
        createGenerator({
          palette: { colours },
          userShapes: { s: bad },
          layouts: { m: solid("a") },
          ...more,
        }),
      message,
    );
});
