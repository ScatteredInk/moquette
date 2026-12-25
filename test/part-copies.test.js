import { test } from "node:test";
import assert from "node:assert/strict";
import {
  among,
  byVariant,
  chance,
  createGenerator,
  cutout,
  cycleBy,
  fill,
  lookup,
  once,
  over,
  param,
  pick,
  range,
  repeat,
  shape,
  solid,
  step,
} from "../src/index.js";
import { resolve } from "../src/values.js";
import { checkBuiltShapes, shapesFor } from "../src/shapes.js";
import { accentRoles } from "./look-roles.js";

// A built shape's parts drawn several times round its centre (copies), a number shared among them (among) and a part that
// draws the shape it names with random values of its own (own)
const PETAL = [
  ["M", 0.05, 0],
  ["C", 0.05, -0.12, 0.155, -0.17, 0.155, -0.3],
  ["C", 0.155, -0.41, 0.086, -0.5, 0, -0.5],
  ["C", -0.086, -0.5, -0.155, -0.41, -0.155, -0.3],
  ["C", -0.155, -0.17, -0.05, -0.12, -0.05, 0],
  ["Z"],
];
const plain = { petal: PETAL };
/** one of some built shapes' outline, for a design's seed and an item's params, as path commands */
const draw = (built, name, seed = 1, params = {}) => [
  ...shapesFor(plain, built, checkBuiltShapes(built, plain), seed, params)[
    name
  ],
];
const one = (part, seed, params) =>
  draw({ x: { parts: [part].flat() } }, "x", seed, params);
const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);

/** a value that differs from copy to copy of the part 0 or 1 of x, and what it is for each */
const byCopy = (option, values) => ({
  value: pick(...values),
  of: (seed, n) =>
    resolve(
      pick(...values),
      { seed: String(seed), key: `userShapes|x|place 1|copy ${n}` },
      option,
    ),
});

const palette = {
  colours: {
    vermilion: "#d23c2a",
    ochre: "#d9a227",
    teal: "#1f6f78",
    navy: "#1d2f5a",
    sage: "#9db39a",
  },
};
const inks = { ink: "#141414" };
const look = (built, layouts, more = {}) =>
  createGenerator({
    palette,
    roles: accentRoles(2, inks),
    userShapes: { ...plain, ...built },
    layouts,
    sizes: Object.fromEntries(
      Object.keys(layouts).map((name) => [name, [100, 100]]),
    ),
    ...more,
  });
const outlines = (gen, item, layout) =>
  gen
    .geometry(item, layout)
    .regions.filter((r) => r.type === "cutout")
    .map((r) => r.outline);

test("a part with copies is placed, then drawn round the box's centre, each copy turned as rotate turns", () => {
  const part = { shape: "petal", size: [0.8, 0.9], rotate: 7 };
  assert.deepEqual(
    one({ ...part, copies: 4 }),
    one([0, 90, 180, 270].map((r) => ({ ...part, rotate: 7 + r }))),
  );
  // away from the centre, the copy's place turns with it, clockwise
  const dot = { shape: "square", size: 0.2, at: [0.5, 0.2] };
  assert.deepEqual(
    one({ ...dot, copies: 4 }),
    one([
      dot,
      { ...dot, at: [0.8, 0.5] },
      { ...dot, at: [0.5, 0.8] },
      { ...dot, at: [0.2, 0.5] },
    ]),
  );
  // one copy is the part as placed
  assert.deepEqual(one({ ...part, copies: 1 }), one(part));
  // where the part stands in the list: copies cut what is before them and not what is after
  const square = { shape: "square" },
    below = { ...dot, at: [0.5, 0.8] };
  assert.deepEqual(
    one([square, { ...dot, copies: 2, cut: true }]),
    one([square, { ...dot, cut: true }, { ...below, cut: true }]),
  );
  assert.deepEqual(
    one([{ ...dot, copies: 2, cut: true }, square]),
    one(square),
  );
});

test("how many copies is drawn once per design, and can be read from the item", () => {
  const count = (cmds) => cmds.filter((c) => c[0] === "M").length;
  const dots = (copies) => ({
    shape: "square",
    size: 0.1,
    at: [0.5, 0.1],
    copies,
  });
  const drawn = SEEDS.map((seed) => count(one(dots(pick(3, 4, 5)), seed)));
  assert.deepEqual([...new Set(drawn)].sort(), [3, 4, 5]);
  assert.equal(count(one(dots(param("n")), 1, { n: 6 })), 6);
  assert.equal(
    count(one(dots(lookup("suit", { spade: 2 }, 7)), 1, { suit: "spade" })),
    2,
  );
  // a keyed once gives two parts one number
  const pair = (seed) =>
    one(
      [
        dots(once(pick(3, 4, 5), "n")),
        { ...dots(once(pick(3, 4, 5), "n")), at: [0.5, 0.3] },
      ],
      seed,
    );
  for (const seed of SEEDS) assert.equal(count(pair(seed)) % 2, 0);
  // and a variant its own
  const gen = look(
    { x: { parts: [dots(byVariant({ few: 2, many: 5 }))] } },
    { l: cutout({ shape: "x", colour: "a", size: 1 }) },
    { variants: { few: {}, many: {} } },
  );
  const { collection } = gen.compose([
    { id: "a", variant: "few" },
    { id: "b", variant: "many" },
  ]);
  assert.deepEqual(
    collection.map((item) => outlines(gen, item, "l")[0].match(/M/g).length),
    [2, 5],
  );
});

test("each copy has random values of its own, by its number; a keyed once is still one for the shape", () => {
  // squares along the top whose sizes are drawn
  const sizes = (cmds) => {
    const out = [];
    for (const [i, c] of cmds.entries())
      if (c[0] === "M") out.push(cmds[i + 1][1] - c[1]);
    return out.map((n) => Math.round(n * 1e5));
  };
  const dot = (size, more) => ({
    shape: "square",
    at: [0.5, 0.2],
    size,
    ...more,
  });
  const own = sizes(one(dot(range(0.1, 0.2), { copies: 2 })));
  assert.notEqual(own[0], own[1]);
  const kept = sizes(one(dot(once(range(0.1, 0.2), "s"), { copies: 2 })));
  assert.equal(kept[0], kept[1]);
  // a copy keeps its values as others are added after it
  const first = (copies) =>
    sizes(
      one([
        dot(range(0.1, 0.2), { copies }),
        // only the first copy is left
        { shape: "square", at: [0.5, 0.75], size: [1, 0.5], cut: true },
      ]),
    ).length;
  assert.equal(first(1), 1);
  // when leaves out copies, one by one
  const some = SEEDS.map(
    (seed) =>
      one(dot(0.1, { copies: 8, when: chance(0.5) }), seed).filter(
        (c) => c[0] === "M",
      ).length,
  );
  assert.ok(new Set(some).size > 3, String(some));
  assert.ok(Math.max(...some) < 9);
});

test("a part without copies keeps its values: pinned", () => {
  assert.deepEqual(one({ shape: "square", size: range(0.2, 0.6) }), [
    ["M", -0.128286, -0.128286],
    ["L", 0.128286, -0.128286],
    ["L", 0.128286, 0.128286],
    ["L", -0.128286, 0.128286],
    ["Z"],
  ]);
});

test("among divides a number by how many copies there are", () => {
  const spoke = { shape: "square", at: [0.5, 0.25] };
  for (const [copies, width] of [
    [4, 0.25],
    [5, 0.2],
  ])
    assert.deepEqual(
      one({ ...spoke, copies, size: [among(1), 0.5] }),
      one({ ...spoke, copies, size: [width, 0.5] }),
    );
  // of a value, in one number for both sides, inside another value, and in rotate
  assert.deepEqual(
    one({ ...spoke, copies: 4, size: among(param("s")) }, 1, { s: 0.8 }),
    one({ ...spoke, copies: 4, size: 0.2 }),
  );
  assert.deepEqual(
    one({ ...spoke, copies: 4, size: once(among(0.8), "s") }),
    one({ ...spoke, copies: 4, size: 0.2 }),
  );
  assert.deepEqual(
    one({ ...spoke, copies: 4, size: 0.2, rotate: among(100) }),
    one({ ...spoke, copies: 4, size: 0.2, rotate: 25 }),
  );
  assert.throws(
    () => one({ ...spoke, copies: 4, size: among(param("s")) }, 1, { s: "1" }),
    /among needs a number, not "1"/,
  );
});

const FORMS = {
  bloom: {
    parts: [
      {
        shape: "petal",
        copies: pick(4, 5, 6, 7),
        rotate: range(-7, 7),
        size: [among(range(3.9, 4.7)), range(0.72, 1)],
      },
    ],
  },
  form: { parts: [{ shape: "bloom", rotate: range(0, 360) }] },
  other: { parts: [{ shape: "form", own: true }] },
  same: { parts: [{ shape: "form" }] },
};

test("own draws a shape, and those it names, again with values for the part alone", () => {
  for (const seed of SEEDS) {
    const [form, other, same] = ["form", "other", "same"].map((name) =>
      JSON.stringify(draw(FORMS, name, seed)),
    );
    assert.equal(same, form);
    assert.notEqual(other, form);
    // the same again: it is the design's
    assert.equal(JSON.stringify(draw(FORMS, "other", seed)), other);
  }
  // the bloom inside it as well: another number of petals in some designs, with nothing but the number drawn
  const plainly = {
    bloom: {
      parts: [{ shape: "petal", copies: pick(4, 5, 6, 7), size: [0.5, 1] }],
    },
    form: { parts: [{ shape: "bloom" }] },
    other: { parts: [{ shape: "form", own: true }] },
  };
  const differ = SEEDS.filter(
    (seed) =>
      JSON.stringify(draw(plainly, "form", seed)) !==
      JSON.stringify(draw(plainly, "other", seed)),
  );
  assert.ok(differ.length > 7, String(differ));
  // two parts are two draws, and so is each copy of one; false and a path change nothing
  const dot = { parts: [{ shape: "square", size: range(0.2, 0.8) }] };
  const areas = (parts) => {
    const cmds = draw({ dot, x: { parts } }, "x"),
      out = [];
    for (const [i, c] of cmds.entries())
      if (c[0] === "M")
        out.push(
          Math.round(
            Math.hypot(cmds[i + 1][1] - c[1], cmds[i + 1][2] - c[2]) * 1e4,
          ),
        );
    return new Set(out).size;
  };
  const at = { shape: "dot", at: [0.5, 0.2], size: 0.2 };
  const down = { ...at, at: [0.5, 0.8] };
  assert.equal(areas([at, down]), 1);
  assert.equal(areas([at, { ...down, own: false }]), 1);
  assert.equal(
    areas([
      { ...at, own: true },
      { ...down, own: true },
    ]),
    2,
  );
  assert.equal(areas([{ ...at, copies: 4 }]), 1);
  assert.equal(areas([{ ...at, copies: 4, own: true }]), 4);
  assert.deepEqual(one({ shape: "petal", own: true }), one({ shape: "petal" }));
  // a keyed once inside it is the part's too
  const keyed = {
    dot: { parts: [{ shape: "square", size: once(range(0.2, 0.8), "s") }] },
    x: { parts: [{ shape: "dot", own: true }] },
  };
  assert.notDeepEqual(draw(keyed, "x"), draw(keyed, "dot"));
});

test("a design has one form in every layout, cutout and cell, and one other", () => {
  const cut = (name, size = 1) => cutout({ shape: name, colour: "a", size });
  const gen = look(
    FORMS,
    {
      one: over(solid("base"), cut("form"), cut("other")),
      two: over(cut("other"), cut("form")),
      cells: fill("primary"),
    },
    {
      patterns: {
        cell: repeat({ across: 1 }, shape("other", { colour: "a" })),
      },
      slots: { primary: ["cell"] },
    },
  );
  const items = gen.compose(SEEDS.map((n) => ({ id: `i${n}` }))).collection;
  const forms = new Set();
  for (const item of items) {
    const [form, other] = outlines(gen, item, "one");
    assert.deepEqual(outlines(gen, item, "two"), [other, form]);
    assert.notEqual(form, other);
    assert.ok(gen.draw(item, "cells").svg.includes(other), item.id);
    forms.add(form);
    // a design records nothing for a shape
    assert.doesNotMatch(JSON.stringify(item.design), /form|other|bloom/);
  }
  assert.equal(forms.size, items.length);
});

test("createGenerator refuses what copies, among and own can't be, naming the path", () => {
  const refused = (part, message) =>
    assert.throws(
      () => one({ shape: "petal", ...part }),
      (e) => {
        assert.match(e.message, message);
        assert.match(e.message, /^userShapes\.x\.parts\[0\]\./);
        return true;
      },
    );
  const whole = /copies must be a whole number from 1 to 360, not /;
  for (const n of [0, 361, 2.5, -3, "4", null, [4]])
    refused({ copies: n }, whole);
  refused({ copies: pick(4, 5.5) }, /copies must be .*, not 5\.5/);
  refused({ copies: param("n", 0) }, whole);
  refused({ copies: range(4, 7) }, /\.copies: .* can't use range/);
  refused(
    { copies: pick(4, param("n", range(5, 7))) },
    /\.copies\.values\[1\]\.otherwise: .* can't use range/,
  );
  refused({ copies: chance(0.5) }, /can't use chance/);
  refused({ copies: once(pick(4, 5)) }, /once only with a key/);
  refused({ copies: step(4, 1) }, /can't use step/);
  // copies are no counter
  refused({ copies: 4, size: cycleBy("copy", 1, 0.5) }, /can't use cycle/);
  const only =
    /among shares a number among the copies .*: only the size and rotate of a part with copies/;
  refused({ size: among(2) }, only);
  refused({ rotate: pick(among(2), 5) }, only);
  refused(
    { copies: 4, size: among(among(8)) },
    /\.size\.of: among can't be inside another among/,
  );
  refused(
    { copies: 4, size: [among(pick(3, among(8))), 1] },
    /\.size\[0\]\.of\.values\[1\]: among can't be inside another among/,
  );
  for (const k of ["at", "when", "cut", "mirror", "copies"])
    refused({ copies: 4, [k]: k === "at" ? [among(2), 0.5] : among(2) }, only);
  refused(
    { copies: 4, size: among(pick([1, 2], 3)) },
    /among's value must be a number, not \[1,2\]/,
  );
  refused(
    { copies: 4, size: among("2") },
    /among's value must be a number, not "2"/,
  );
  refused({ own: chance(0.5) }, /own must be true or false, not a value/);
  refused({ own: 1 }, /own must be true or false, not 1/);
  // in a pattern and a layout
  assert.throws(
    () =>
      look(
        {},
        { l: fill("primary") },
        {
          patterns: { p: shape("circle", { size: among(2) }) },
        },
      ),
    /^Error: patterns\.p\.size: among shares/,
  );
  assert.throws(
    () =>
      look({}, { l: cutout({ shape: "circle", colour: "a", size: among(2) }) }),
    /layouts\.l\.size: among shares/,
  );
});

test("a param's copies are refused when drawn, naming the path", () => {
  for (const n of [2.5, 0, 400, "4"])
    assert.throws(
      () => one({ shape: "petal", copies: param("n") }, 1, { n }),
      /userShapes\.x\.parts\[0\]\.copies: a part's copies must be a whole number from 1 to 360, not /,
    );
});

test("reads: copies and among are read as other options; a when of params alone is resolved once for every copy", () => {
  const gen = look(
    {
      x: {
        parts: [
          {
            shape: "petal",
            when: param("open"),
            copies: param("n"),
            size: [among(param("w")), 1],
          },
        ],
      },
    },
    { l: cutout({ shape: "x", colour: "a", size: 1 }) },
  );
  assert.deepEqual(Object.keys(gen.reads.l.params).sort(), ["n", "open", "w"]);
  // a part left out reads no more, and draws without its number of copies
  const [{ design }] = gen.compose([{ id: "a", params: { open: false } }], {
    strict: false,
  }).collection;
  const shut = { id: "a", params: { open: false }, design };
  assert.ok(gen.draw(shut, "l").svg);
  assert.throws(() => gen.draw({ ...shut, params: { open: true } }, "l"), /n/);
});

test("each copy counts against the drawing's limits, and own can't make a shape without end", () => {
  const cells = (copies, across) =>
    look(
      { x: { parts: [{ shape: "square", size: 0.5, copies }] } },
      { l: fill("primary") },
      {
        patterns: {
          p: repeat(
            { across },
            shape("x", { size: range(0.1, 0.9), colour: "a" }),
          ),
        },
        sizes: { l: [2000, 2000] },
      },
    );
  const drawn = (gen) => () =>
    gen.draw(gen.compose([{ id: "a" }]).collection[0], "l");
  assert.throws(drawn(cells(90, 60)), /more than 250000 pattern nodes/);
  assert.ok(drawn(cells(20, 60))().svg);
  // each level draws the one below 360 times over
  const deep = {
    l0: { parts: [{ shape: "square", copies: 360, when: chance(0) }] },
    l1: { parts: [{ shape: "l0", copies: 360, own: true }] },
    l2: { parts: [{ shape: "l1", copies: 360, own: true }] },
  };
  assert.throws(() => draw(deep, "l2"), /more than 250000 pattern nodes/);
});

test("copies that overlap, turn over and cut cover what the same parts written out do", () => {
  // the area an outline of lines encloses
  const area = (cmds) => {
    let sum = 0,
      start = null,
      from = null;
    for (const c of cmds) {
      const to = c[0] === "Z" ? start : c.slice(-2);
      if (c[0] === "M") start = to;
      else sum += (from[0] * to[1] - to[0] * from[1]) / 2;
      from = to;
    }
    return sum;
  };
  const kite = { shape: "triangle", at: [0.6, 0.3], size: [0.35, 0.5] };
  const flip = byCopy("mirror", ["x", null]),
    cut = byCopy("cut", [true, false, false]);
  let cuts = 0;
  for (const seed of SEEDS) {
    const base = { shape: "square", size: 0.5 };
    const written = Array.from({ length: 9 }, (_, n) => {
      const turn = (n * 40 * Math.PI) / 180,
        [x, y] = [0.1, -0.2];
      return {
        ...kite,
        at: [
          0.5 + x * Math.cos(turn) - y * Math.sin(turn),
          0.5 + x * Math.sin(turn) + y * Math.cos(turn),
        ],
        rotate: n * 40,
        mirror: flip.of(seed, n),
        cut: cut.of(seed, n),
      };
    });
    cuts += written.filter((p) => p.cut).length;
    const copied = one(
      [base, { ...kite, copies: 9, mirror: flip.value, cut: cut.value }],
      seed,
    );
    assert.ok(
      Math.abs(area(copied) - area(one([base, ...written], seed))) < 1e-5,
      `seed ${seed}`,
    );
  }
  assert.ok(cuts > 20, String(cuts));
});

const TOO_MUCH =
  /^Error: userShapes\.x: its parts take too much work to join; use fewer parts or copies, or parts that cross each other less$/;
test("200 petals round one centre are joined", () => {
  const petals = one({ shape: "petal", size: [0.02, 1], copies: 200 });
  assert.ok(petals.length > 200);
});

test("copies that take too much work to join are refused, naming the shape", () => {
  // bars across the box, each crossing the others, copied again: thin ones take the least time to pass the limit
  const grid = { parts: [{ shape: "square", size: [1, 0.002], copies: 60 }] },
    x = { parts: [{ shape: "grid", copies: 360 }] };
  assert.throws(() => draw({ grid, x }, "x"), TOO_MUCH);
});

test("copies a step of the grid apart, or almost on each other, close an outline", () => {
  const near = range(0.5, 0.50001);
  for (const part of [
    { shape: "petal", at: [near, near] },
    { shape: "circle", size: range(0.8, 0.80001) },
    { shape: "hexagon", size: 0.9, rotate: range(0, 0.001) },
  ])
    for (const seed of SEEDS)
      assert.match(
        one({ ...part, copies: 24 }, seed)
          .map((c) => c[0])
          .join(""),
        /^M[ACL]+Z/,
      );
});

test("curves that take too much work to join are refused, without copies too", () => {
  const petals = Array.from({ length: 200 }, (_, i) => ({
    shape: "petal",
    size: [0.02, 1],
    rotate: i * 1.8,
  }));
  assert.throws(() => one(petals), TOO_MUCH);
});

test("parts with own that take too much work to join are refused, and the error says so", () => {
  const bloom = {
    parts: [{ shape: "petal", copies: 7, size: [range(0.6, 0.7), 1] }],
  };
  const x = {
    parts: [
      { shape: "bloom", own: true, copies: 360, size: 0.1, at: [0.5, 0.1] },
    ],
  };
  assert.throws(
    () => draw({ bloom, x }, "x"),
    /^Error: userShapes\.(x|bloom): .* use fewer parts or copies, own on fewer parts, or parts that cross each other less$/,
  );
});

test("in a layout with a fixed design, copies and among take no param or lookup", () => {
  const fixed = (part) =>
    look(
      { x: { parts: [{ shape: "petal", ...part }] } },
      {
        front: fill("primary"),
        back: cutout({ shape: "x", colour: "a", size: 1 }),
      },
      {
        fixed: {
          back: {
            seed: 1,
            base: "teal",
            accents: ["ochre", "navy"],
            contrast: "sage",
            patterns: {},
          },
        },
      },
    );
  assert.ok(fixed({ copies: pick(4, 5), size: [among(range(3, 4)), 1] }));
  assert.throws(
    () => fixed({ copies: param("n", 4) }),
    /userShapes\.x\.parts\[0\]\.copies: a param reads the item's param "n"/,
  );
  assert.throws(
    () => fixed({ copies: 4, size: [among(lookup("k", { a: 1 }, 2)), 1] }),
    /userShapes\.x\.parts\[0\]\.size\[0\]\.of: a lookup reads the item's param "k"/,
  );
});
