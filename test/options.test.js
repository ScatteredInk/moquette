import { test } from "node:test";
import assert from "node:assert/strict";
import { createGenerator, fill, over, solid, cutout } from "../src/index.js";
import { composeSeeds } from "../src/generator.js";

const palette = {
  colours: {
    red: "#e8402a",
    orange: "#ff9f1c",
    yellow: "#ffd23f",
    green: "#1f9e5a",
    teal: "#0fa3a3",
    blue: "#2b59c3",
    navy: "#1d2a6b",
    violet: "#6a3fb5",
    pink: "#ff8fb1",
    mint: "#86e3c3",
    coolgrey: "#a3adbb",
    white: "#ffffff",
  },
  loud: ["red", "orange", "yellow", "green", "teal", "blue", "violet"],
};
const gen = createGenerator({
  palette,
  motifs: ["triangle", "circle", "diamond"],
  patterns: ["dots", "checker", "zigzag", "target", "tiles"],
  layouts: {
    cover: {
      plain: fill("primary"),
      framed: over(solid("base"), cutout({ size: 0.6 }, fill("secondary"))),
    },
    divider: fill("trim"),
  },
  sizes: { cover: [200, 300], divider: [300, 20] },
});
const ids = (n) => Array.from({ length: n }, (_, i) => `post-${i}`);
const series = (n) =>
  gen.compose(ids(n).map((id) => ({ id, text: { title: id } }))).collection;
const PARTS = {
  colours: ["base", "accents", "contrast"],
  patterns: ["patterns"],
  windows: ["windows"],
  layouts: ["layouts"],
  seed: ["seed"],
};
const pick = (design, parts) =>
  Object.fromEntries(
    parts
      .flatMap((p) => PARTS[p])
      .filter((k) => design[k] !== undefined)
      .map((k) => [k, design[k]]),
  );
// the context options compose an item after: the stored designs before place n, as compose pins them
const contextOf = (collection, n) =>
  gen
    .compose(collection)
    .collection.slice(0, n)
    .map((item) => ({ seed: item.id, pinned: item.design }));

test("options returns up to count distinct designs that pass check, and stores nothing", () => {
  const c = series(10);
  const before = structuredClone(c);
  const opts = gen.options(c, "post-5");
  assert.equal(opts.length, 6);
  assert.equal(gen.options(c, "post-5", { count: 3 }).length, 3);
  assert.equal(new Set(opts.map((d) => JSON.stringify(d))).size, opts.length);
  for (const d of opts) gen.check(d);
  assert.deepEqual(c, before);
});

test("the same arguments give the same options; another roll gives others", () => {
  const c = series(10);
  const a = gen.options(c, "post-5", { roll: 3 });
  assert.deepEqual(a, gen.options(structuredClone(c), "post-5", { roll: 3 }));
  assert.notDeepEqual(a, gen.options(c, "post-5", { roll: 4 }));
  // items after the item don't change its options
  assert.deepEqual(a, gen.options(c.slice(0, 6), "post-5", { roll: 3 }));
});

test("each option is what compose gives the item in its place, with the kept parts", () => {
  const c = series(10);
  // without keep: option i is the design compose gives an item composed after the same items, with the option's seed
  gen.options(c, "post-5").forEach((d, i) => {
    const { design } = gen.compose([...c.slice(0, 5), { id: `~0~${i}` }])
      .collection[5];
    assert.deepEqual(d, design);
  });
  // with keep: the same, with the kept parts fixed
  const keep = ["colours", "layouts"];
  const kept = pick(c[5].design, keep);
  const opts = gen.options(c, "post-5", { keep, roll: 2 });
  const tried = [];
  for (let i = 0; tried.length < 48; i++)
    tried.push(
      composeSeeds(gen, [
        ...contextOf(c, 5),
        { seed: `~2~${i}`, pinned: kept },
      ]).pop(),
    );
  const distinct = [
    ...new Map(tried.map((d) => [JSON.stringify(d), d])).values(),
  ].slice(0, 6);
  assert.deepEqual(opts, distinct);
});

test("keep fixes the listed parts in every option, from the stored design", () => {
  const c = series(8);
  const stored = c[4].design;
  for (const part of Object.keys(PARTS)) {
    const opts = gen.options(c, "post-4", { keep: [part] });
    assert.ok(opts.length > 1, part);
    for (const d of opts)
      assert.deepEqual(pick(d, [part]), pick(stored, [part]));
  }
  // the other parts still vary
  const opts = gen.options(c, "post-4", { keep: ["colours"] });
  assert.ok(new Set(opts.map((d) => JSON.stringify(d.patterns))).size > 1);
  // "colors" is read as "colours"
  assert.deepEqual(
    gen.options(c, "post-4", { keep: ["colors"] }),
    gen.options(c, "post-4", { keep: ["colours"] }),
  );
});

test("keep takes the parts from current when it is given, as in a design not stored yet", () => {
  const c = series(8);
  const base = c[4].design.accents.includes("teal")
    ? c[4].design.base
    : c[4].design.base === "teal"
      ? "navy"
      : "teal";
  const current = { ...c[4].design, base };
  gen.check(current);
  const opts = gen.options(c, "post-4", { current, keep: ["colours"] });
  for (const d of opts) {
    assert.equal(d.base, base);
    assert.deepEqual(d.accents, current.accents);
  }
  // current for a new item
  for (const d of gen.options(c, "new", {
    current,
    keep: ["seed", "patterns"],
  }))
    assert.deepEqual(
      pick(d, ["seed", "patterns"]),
      pick(current, ["seed", "patterns"]),
    );
  assert.throws(
    () => gen.options(c, "post-4", { current: { ...current, base: "nope" } }),
    /options: the current design of item "post-4" doesn't fit this generator: /,
  );
});

test("keep with no design to keep from is an error naming the item", () => {
  const c = [...series(4), { id: "draft" }];
  assert.throws(
    () => gen.options(c, "new", { keep: ["colours"] }),
    /options: item "new" has no stored design to keep colours from; give the design as current/,
  );
  assert.throws(
    () => gen.options(c, "draft", { keep: ["seed"] }),
    /options: item "draft" has no stored design to keep seed from/,
  );
  assert.throws(
    () => gen.options(c, "post-1", { keep: ["base"] }),
    /options can't keep "base"; the parts are colours, patterns, windows, layouts, seed/,
  );
});

test("a design stored with variant, as 0.1 saved it, is read as its seed", () => {
  const c = series(6);
  const { seed, ...rest } = c[3].design;
  const old = c.map((item, n) =>
    n === 3 ? { ...item, design: { ...rest, variant: seed } } : item,
  );
  assert.deepEqual(
    gen.options(old, "post-3", { keep: ["seed", "colours"] }),
    gen.options(c, "post-3", { keep: ["seed", "colours"] }),
  );
  assert.deepEqual(gen.options(old, "post-5"), gen.options(c, "post-5"));
  const chosen = gen.choose(old, "post-3", old[3].design);
  assert.deepEqual(chosen, old);
});

test("a new item's options are composed after the whole collection, or before place at", () => {
  const c = series(10);
  assert.deepEqual(
    gen.options(c, "new", { roll: 1 }),
    gen.options([...c, { id: "new" }], "new", { roll: 1 }),
  );
  const at = gen.options(c, "backdated", { at: 4, roll: 1 });
  assert.deepEqual(at, gen.options(c.slice(0, 4), "backdated", { roll: 1 }));
  assert.deepEqual(gen.options(c, "first", { at: 0 }), gen.options([], "x"));
  assert.throws(
    () => gen.options(c, "post-2", { at: 1 }),
    /options: item "post-2" is already at place 2; at places a new item only/,
  );
  for (const bad of [-1, 11, 1.5, "2"])
    assert.throws(
      () => gen.options(c, "new", { at: bad }),
      /options: at, the place of the new item "new", must be a whole number from 0 to 10/,
    );
});

test("options for an item after drafts are composed after the designs compose gives the drafts", () => {
  const c = series(8);
  const drafts = c.map((item, n) =>
    n < 5 ? { id: item.id, text: item.text } : item,
  );
  assert.deepEqual(gen.options(drafts, "post-6"), gen.options(c, "post-6"));
});

test("fewer than count options are returned when the look can't make more distinct ones", () => {
  const c = series(4);
  const all = Object.keys(PARTS);
  const one = gen.options(c, "post-2", { keep: all, count: 6 });
  assert.equal(one.length, 1);
  assert.deepEqual(one[0], c[2].design);
  const tiny = createGenerator({
    palette,
    patterns: ["dots"],
    layouts: { l: fill("p") },
  });
  const t = tiny.compose([{ id: "a" }]).collection;
  // only the seed varies: up to count * 8 seeds are tried
  assert.equal(tiny.options(t, "a", { keep: ["colours"], count: 4 }).length, 4);
  const fixed = tiny.options(t, "a", {
    keep: ["colours", "patterns", "seed"],
    count: 4,
  });
  assert.equal(fixed.length, 1);
});

test("options' arguments are checked", () => {
  const c = series(3);
  assert.throws(
    () => gen.options(c, ""),
    /options names an item by its id, a non-empty string; got ""/,
  );
  assert.throws(() => gen.options(c, 2), /options names an item by its id/);
  assert.throws(
    () => gen.options(c, "x", { pinned: {} }),
    /options has no option "pinned"; its options are count, roll, keep, current, at, variant/,
  );
  assert.throws(
    () => gen.options(c, "x", null),
    /options' options must be an object: \{ count, roll, keep, current, at, variant \}/,
  );
  assert.throws(
    () => gen.options(c, "x", { count: 0 }),
    /options' count must be a whole number from 1; got 0/,
  );
  assert.throws(
    () => gen.options(c, "x", { roll: 0.5 }),
    /options' roll must be a whole number; got 0.5/,
  );
  assert.throws(
    () => gen.options(c, "x", { keep: "colours" }),
    /options' keep must be a list of parts/,
  );
  assert.throws(
    () => gen.options([{ id: "a" }, { id: "a" }], "x"),
    /appears twice/,
  );
  const bad = c.map((item, n) =>
    n === 2 ? { ...item, design: { ...item.design, base: "nope" } } : item,
  );
  // every stored design is checked, as compose checks it, even one after the item
  assert.throws(
    () => gen.options(bad, "post-0"),
    /item "post-2": its design doesn't fit this generator/,
  );
});

test("choose stores the design on the item and changes nothing else", () => {
  const c = series(8);
  c[3] = { ...c[3], data: { slug: "x" }, sizes: { cover: [100, 150] } };
  const before = structuredClone(c);
  const design = gen.options(c, "post-3", { roll: 7 })[2];
  const out = gen.choose(c, "post-3", design);
  assert.deepEqual(c, before);
  assert.notEqual(out, c);
  assert.equal(out.length, c.length);
  out.forEach((item, n) => {
    if (n === 3) assert.deepEqual(item, { ...c[3], design });
    else assert.equal(item, c[n]);
  });
  assert.deepEqual(out.slice(0, 3), before.slice(0, 3));
  assert.deepEqual(out.slice(4), before.slice(4));
  // the stored design draws, and keeping every part gives it back
  gen.draw(out[3], "cover");
  assert.deepEqual(gen.options(out, "post-3", { keep: Object.keys(PARTS) }), [
    design,
  ]);
});

test("choose adds a new id as an item at place at, the end by default", () => {
  const c = series(5);
  const before = structuredClone(c);
  const [d] = gen.options(c, "new");
  const end = gen.choose(c, "new", d);
  assert.deepEqual(end, [...c, { id: "new", design: d }]);
  const [b] = gen.options(c, "backdated", { at: 2 });
  const mid = gen.choose(c, "backdated", b, { at: 2 });
  assert.deepEqual(
    mid.map((item) => item.id),
    ["post-0", "post-1", "backdated", "post-2", "post-3", "post-4"],
  );
  assert.deepEqual(mid[2], { id: "backdated", design: b });
  assert.deepEqual(c, before);
  // the backdated item's options were composed in the place it now has
  assert.deepEqual(
    gen.options(mid, "backdated", { keep: Object.keys(PARTS) }),
    [b],
  );
  assert.throws(
    () => gen.choose(c, "post-1", d, { at: 0 }),
    /choose: item "post-1" is already at place 1; at places a new item only/,
  );
  assert.throws(
    () => gen.choose(c, "new", d, { at: 6 }),
    /choose: at, the place of the new item "new", must be a whole number from 0 to 5/,
  );
  assert.throws(
    () => gen.choose(c, "new", d, { roll: 1 }),
    /choose has no option "roll"; its options are at/,
  );
});

test("choose refuses a design that fails check, naming the item, and adds no rule of its own", () => {
  const c = series(4);
  const d = c[1].design;
  for (const [design, message] of [
    [
      { ...d, base: "nope" },
      /choose: the design for item "post-1" doesn't fit this generator: /,
    ],
    [
      { ...d, patterns: { ...d.patterns, trim: "nope" } },
      /"nope" is not a pattern here/,
    ],
    [null, /a design must be an object/],
  ])
    assert.throws(() => gen.choose(c, "post-1", design), message);
  // any design check accepts is stored, whether or not options gave it
  const own = { ...d, seed: 12345 };
  gen.check(own);
  assert.deepEqual(gen.choose(c, "post-1", own)[1].design, own);
});

test("a design whose contrast is its base or one of its accents fails check, compose, draw, choose and options", () => {
  const c = series(4);
  const d = c[2].design;
  const other = Object.keys(palette.colours).find(
    (k) => k !== d.base && !d.accents.includes(k),
  );
  gen.check({ ...d, contrast: other });
  for (const contrast of [d.base, d.accents[1]]) {
    const bad = { ...d, contrast };
    const what = contrast === d.base ? "base" : "accent";
    const message = new RegExp(
      `the design's contrast "${contrast}" is also its ${what}; a design's contrast must differ from its base and accents`,
    );
    assert.throws(() => gen.check(bad), message);
    const stored = c.map((item, n) =>
      n === 2 ? { ...item, design: bad } : item,
    );
    assert.throws(
      () => gen.compose(stored),
      /item "post-2": its design doesn't fit this generator: the design's contrast/,
    );
    assert.throws(
      () => gen.draw(stored[2], "cover"),
      /item "post-2": its design doesn't fit this generator: the design's contrast/,
    );
    assert.throws(
      () => gen.choose(c, "post-2", bad),
      /choose: the design for item "post-2" doesn't fit this generator: the design's contrast/,
    );
    assert.throws(
      () => gen.options(c, "post-2", { current: bad }),
      /options: the current design of item "post-2" doesn't fit this generator: the design's contrast/,
    );
  }
  // a contrast of "" is refused, as any name that isn't a colour in the palette
  assert.throws(
    () =>
      gen.options(c, "post-2", {
        keep: ["colours"],
        current: { ...d, contrast: "" },
      }),
    /^Error: options: the current design of item "post-2" doesn't fit this generator: "" is not a colour in this palette$/,
  );
  // a pinned contrast that is also a pinned accent is refused too
  assert.throws(
    () =>
      composeSeeds(gen, [
        { seed: "a", pinned: { accents: d.accents, contrast: d.accents[0] } },
      ]),
    /the design's contrast/,
  );
});
