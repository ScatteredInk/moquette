import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createGenerator,
  split,
  fill,
  solid,
  over,
  cutout,
  ground,
  layers,
  repeat,
  shape,
} from "../src/index.js";
import { composeSeeds } from "../src/generator.js";
import { listed as result } from "./listed.js";

// changes(collection, next) lists the items a look change would alter; next.refit(collection) applies it
const colours = {
  red: "#e63946",
  teal: "#2a9d8f",
  navy: "#1d3557",
  lemon: "#f4e04d",
  pink: "#ff8fab",
  white: "#ffffff",
  green: "#57cc99",
  orange: "#f4a261",
  violet: "#7b2cbf",
  sand: "#e9c46a",
};
const layouts = {
  spine: split("y", [
    [0.25, fill("top")],
    ["*", solid("base")],
    [0.3, fill("bottom")],
  ]),
  face: over(
    solid("base"),
    split("y", [
      [0.3, fill("band")],
      ["*", solid("base")],
    ]),
    cutout({ windowSlot: "window", at: [0.5, 0.4], size: 0.6 }, fill("inset")),
  ),
  rule: {
    plain: fill("top"),
    split: split("x", [
      ["*", fill("top")],
      ["*", fill("bottom")],
    ]),
  },
};
const sizes = { spine: [40, 170], face: [150, 150], rule: [300, 8] };
const config = (extra = {}) => ({
  palette: { colours },
  motifs: ["triangle", "semi", "circle"],
  windows: ["circle", "hexagon", "square"],
  patterns: ["bands", "stripes", "dots", "checker", "tiles", "target"],
  layouts,
  sizes,
  ...extra,
});
const gen = createGenerator(config());
const ids = (n) => Array.from({ length: n }, (_, i) => `post-${i + 1}`);
const series = (n = 30) =>
  gen.compose(ids(n).map((id) => ({ id, data: { n: id } }))).collection;
const { red, ...withoutRed } = colours;
const fewer = createGenerator(config({ palette: { colours: withoutRed } }));
const more = createGenerator(
  config({ palette: { colours: { ...colours, plum: "#5e2750" } } }),
);
// the look with a new pattern slot (banner) and a new window slot (porthole), each in a layout of its own
const gained = config({
  layouts: {
    ...layouts,
    banner: fill("banner"),
    badge: over(solid("base"), cutout({ windowSlot: "porthole" }, fill("top"))),
  },
  sizes: { ...sizes, banner: [300, 60], badge: [80, 80] },
});
const gain = createGenerator(gained);
// the contrast a generator derives for a design without one: the one compose stores
const derived = (g, { contrast, ...rest }) =>
  composeSeeds(g, [{ seed: "x", pinned: rest }]).pop().contrast;
const usesRed = (d) => [d.base, ...d.accents, d.contrast].includes("red");
// every drawing of every item, with the default SVG ids
const drawings = (g, collection) =>
  collection.flatMap((item) =>
    g.vocabulary.layouts.map((name) => g.draw(item, name).svg),
  );

test("adding a colour, a pattern or a layout lists nothing", () => {
  const c = series();
  assert.deepEqual(gen.changes(c, more), result());
  const pats = createGenerator(
    config({ patterns: [...config().patterns, "zigzag"] }),
  );
  assert.deepEqual(gen.changes(c, pats), result());
  const lay = createGenerator(
    config({ layouts: { ...layouts, extra: solid("a") } }),
  );
  assert.deepEqual(gen.changes(c, lay), result());
});

test("removing a colour lists exactly the items that use it, by id, with the reason", () => {
  const c = series();
  const users = c.filter((x) => usesRed(x.design)).map((x) => x.id);
  assert.ok(users.length > 0 && users.length < c.length);
  const found = gen.changes(c, fewer);
  assert.deepEqual(
    found.items.map((f) => f.id),
    users,
  );
  for (const { id, errors, ...rest } of found.items) {
    assert.deepEqual(rest, { layouts: [], unsized: [], problems: [] });
    // one error, for the whole design
    assert.equal(errors.length, 1);
    assert.deepEqual(Object.keys(errors[0]), ["error"]);
    assert.match(
      errors[0].error,
      /^the new look can't draw its design: "red" is not a colour in this palette/,
    );
  }
});

test("a changed layout lists the items whose drawings differ, for that layout only; drafts are skipped", () => {
  const c = series(10);
  const next = createGenerator(
    config({
      layouts: {
        ...layouts,
        spine: split("y", [
          [0.4, fill("top")],
          ["*", solid("base")],
        ]),
      },
    }),
  );
  const found = gen.changes([...c, { id: "draft" }], next);
  assert.deepEqual(
    found,
    result(c.map((x) => ({ id: x.id, layouts: ["spine"], problems: [] }))),
  );
});

test("a layout the new look doesn't have counts as a change", () => {
  const c = series(5);
  const { rule, ...rest } = layouts;
  const next = createGenerator(config({ layouts: rest }));
  assert.deepEqual(
    gen.changes(c, next),
    result(c.map((x) => ({ id: x.id, layouts: ["rule"], problems: [] }))),
  );
});

test("an item the current look can't draw is listed with an error saying so", () => {
  const c = series(4);
  const bad = c.map((x, n) =>
    n === 1 ? { ...x, design: { ...x.design, base: "nope" } } : x,
  );
  const found = gen.changes(bad, more);
  assert.deepEqual(
    found.items.map((f) => f.id),
    ["post-2"],
  );
  assert.match(
    found.items[0].errors[0].error,
    /^the current look can't draw its design: "nope" is not a colour/,
  );
  // when neither look can draw it, each gives its error
  const both = gen
    .changes(bad, fewer)
    .items.find((f) => f.id === "post-2").errors;
  assert.deepEqual(
    both.map((e) => [e.layout, e.error.slice(0, 16)]),
    [
      [undefined, "the current look"],
      [undefined, "the new look can"],
    ],
  );
});

test("sizes: the item's, else the look's, plus those the options add; a layout with none is listed as unsized", () => {
  const { face, ...unsizedLook } = sizes;
  const a = createGenerator(config({ sizes: unsizedLook }));
  const changed = createGenerator(
    config({
      sizes: unsizedLook,
      layouts: { ...layouts, face: over(solid("a"), fill("band")) },
    }),
  );
  const c = a.compose([
    { id: "one" },
    { id: "two", sizes: { face: [90, 90] } },
  ]).collection;
  // "one" has no size for face: not compared, and listed; "two" is compared at its own size
  assert.deepEqual(
    a.changes(c, changed),
    result([
      { id: "one", unsized: ["face"], problems: [] },
      { id: "two", layouts: ["face"], problems: [] },
    ]),
  );
  assert.deepEqual(
    a.changes(c, a),
    result([{ id: "one", unsized: ["face"], problems: [] }]),
  );
  // sizes given in the options are compared for every item
  assert.deepEqual(
    a.changes(c, changed, { sizes: { face: [[60, 60]] } }),
    result([
      { id: "one", layouts: ["face"], problems: [] },
      { id: "two", layouts: ["face"], problems: [] },
    ]),
  );
  assert.deepEqual(
    a.changes(c, a, {
      sizes: {
        face: [
          [60, 60],
          [30, 50],
        ],
      },
    }),
    result(),
  );
  for (const [opts, message] of [
    [
      { sizes: { nope: [[1, 1]] } },
      /"nope" is not one of this generator's layouts/,
    ],
    [
      { sizes: { face: [60, 60] } },
      /sizes.face must be a list of \[width, height\]/,
    ],
    [{ size: {} }, /changes has no option "size"/],
  ])
    assert.throws(() => a.changes(c, a, opts), message);
  assert.throws(() => a.changes(c, {}), /a generator from createGenerator/);
});

test("changes changes nothing", () => {
  const c = series(8);
  const copy = structuredClone(c);
  gen.changes(c, fewer);
  gen.changes(c, gain);
  assert.deepEqual(c, copy);
});

test("a design lacking a slot the look has gained passes check, and draw fills it from the design's seed", () => {
  const c = series(10);
  for (const x of c) assert.equal(gain.check(x.design), x.design);
  assert.deepEqual(gen.changes(c, gain), result());
  // layouts that don't use the new slots draw as before
  for (const x of c)
    for (const name of gen.vocabulary.layouts)
      assert.equal(
        gain.draw(x, name, { id: "a" }).svg,
        gen.draw(x, name, { id: "a" }).svg,
      );
  // the filled choice depends on the design alone: the same alone as in the series, and one the look could choose
  const lone = { id: "elsewhere", design: structuredClone(c[5].design) };
  assert.equal(
    gain.draw(lone, "banner", { id: "a" }).svg,
    gain.draw(c[5], "banner", { id: "a" }).svg,
  );
  const { collection } = gain.refit(c);
  const d = collection[5].design;
  assert.ok(gain.vocabulary.patterns.includes(d.patterns.banner));
  assert.ok(gain.vocabulary.windows.includes(d.windows.porthole));
  // a design lacking every window slot (no windows at all) is filled too
  const noWindows = { ...c[2].design };
  delete noWindows.windows;
  assert.equal(gain.check(noWindows), noWindows);
  assert.ok(gain.draw({ id: "x", design: noWindows }, "badge").svg);
});

test("a pattern stored for a slot the look no longer has isn't read, once the pattern is removed or can't be chosen", () => {
  const checks = layers(
    ground("base"),
    repeat({ across: 4 }, shape("circle", { colour: "a", size: 0.5 })),
  );
  const both = { face: fill("band"), back: fill("rest") };
  const withStrip = (patterns, layouts, slots) => ({
    palette: { colours },
    patterns,
    layouts,
    slots,
    sizes: { face: [150, 150], back: [40, 170] },
  });
  const old = createGenerator(
    withStrip({ dots: true, bands: true, checks }, both, { rest: ["checks"] }),
  );
  const { collection } = old.compose(ids(4).map((id) => ({ id })));
  for (const patterns of [
    { dots: true, bands: true },
    { dots: true, bands: true, checks: { pattern: checks, choice: false } },
  ]) {
    const next = createGenerator(
      withStrip(patterns, { face: both.face }, { band: ["dots", "bands"] }),
    );
    const fits = collection.filter((x) => x.design.patterns.band !== "checks");
    assert.ok(fits.length);
    // only the layout the new look leaves out is a change
    assert.deepEqual(
      old.changes(fits, next),
      result(fits.map(({ id }) => ({ id, layouts: ["back"], problems: [] }))),
    );
    for (const item of fits) {
      const { band } = item.design.patterns;
      for (const d of next.options([item], item.id, { keep: ["patterns"] }))
        assert.deepEqual(d.patterns, { band });
      assert.equal(item.design.patterns.rest, "checks");
      assert.equal(next.check(item.design), item.design);
      // it draws as it did, its ids included: they are made from the design as it is stored
      assert.equal(next.draw(item, "face").svg, old.draw(item, "face").svg);
      assert.deepEqual(next.compose([item]).collection, [item]);
      assert.equal(next.refit([item]).collection[0], item);
      assert.deepEqual(next.choose([], item.id, item.design), [
        { id: item.id, design: item.design },
      ]);
    }
    // a slot items' designs choose is read as before
    assert.throws(
      () =>
        next.check({ ...collection[0].design, patterns: { band: "checks" } }),
      /"checks" (is not a pattern here|has choice: false)/,
    );
  }
});

test("compose uses the filled choice of a stored design as context", () => {
  const c = series(6);
  const added = gain.compose([...c, { id: "next" }]).collection[6].design;
  const filled = gain.refit(c).collection;
  const context = filled.map((x) => ({ seed: x.id, pinned: x.design }));
  assert.deepEqual(
    added,
    composeSeeds(gain, [...context, { seed: "next" }]).pop(),
  );
  // and options, for the items after
  assert.deepEqual(
    gain.options(c, "next", { count: 2 }),
    gain.options(filled, "next", { count: 2 }),
  );
});

test("refit keeps every design the look can draw and renews the rest in place, keeping the parts it accepts", () => {
  const c = [...series(), { id: "draft", data: { n: "d" } }];
  const copy = structuredClone(c);
  const listed = gen.changes(c, fewer).items.map((f) => f.id);
  const { collection, renewed } = fewer.refit(c);
  assert.deepEqual(c, copy);
  assert.deepEqual(renewed, listed);
  assert.equal(collection.length, c.length);
  assert.equal(collection[30], c[30]);
  collection.forEach((now, n) => {
    const was = c[n];
    if (!renewed.includes(was.id)) {
      assert.equal(now, was);
      return;
    }
    assert.deepEqual({ ...now, design: null }, { ...was, design: null });
    assert.ok(!usesRed(now.design));
    fewer.check(now.design);
    for (const k of ["seed", "patterns", "windows", "layouts"])
      assert.deepEqual(now.design[k], was.design[k], k);
    // the base and every other accent are kept in place; only red is chosen again
    if (was.design.base !== "red")
      assert.equal(now.design.base, was.design.base);
    was.design.accents.forEach((c, i) => {
      if (c !== "red" && c !== now.design.base)
        assert.equal(now.design.accents[i], c);
    });
    // the stored contrast is kept when the look still has it; otherwise it is derived from the new base and accents
    if (was.design.contrast !== "red")
      assert.equal(now.design.contrast, was.design.contrast);
    else assert.equal(now.design.contrast, derived(fewer, now.design));
    // a new base is the one composed in its place, with the kept contrast: after the items before it, as refit left them
    if (was.design.base === "red") {
      const context = collection
        .slice(0, n)
        .map((x) => ({ seed: x.id, pinned: x.design }));
      const { base, accents, contrast, ...rest } = was.design;
      assert.equal(
        now.design.base,
        composeSeeds(fewer, [
          ...context,
          { seed: was.id, pinned: { ...rest, contrast } },
        ]).pop().base,
      );
    }
  });
  // the same inputs give the same result, and the result lists nothing more
  assert.deepEqual(fewer.refit(c), { collection, renewed });
  assert.deepEqual(fewer.changes(collection, fewer), result());
  assert.deepEqual(fewer.refit(collection), {
    collection,
    renewed: [],
  });
});

test("removing a pattern renews only the slots that used it", () => {
  const c = series();
  const next = createGenerator(
    config({ patterns: config().patterns.filter((p) => p !== "dots") }),
  );
  const users = c.filter((x) =>
    Object.values(x.design.patterns).includes("dots"),
  );
  assert.ok(users.length > 0);
  const { collection, renewed } = next.refit(c);
  assert.deepEqual(
    renewed,
    users.map((x) => x.id),
  );
  collection.forEach((now, n) => {
    const was = c[n].design;
    if (!renewed.includes(c[n].id)) {
      assert.equal(now, c[n]);
      return;
    }
    for (const [slot, p] of Object.entries(was.patterns))
      if (p === "dots") assert.notEqual(now.design.patterns[slot], "dots");
      else assert.equal(now.design.patterns[slot], p, slot);
    for (const k of ["base", "accents", "seed", "windows", "layouts"])
      assert.deepEqual(now.design[k], was[k], k);
  });
});

test("removing an accent colour keeps the base and the other accents in place", () => {
  const c = series();
  const users = c.filter(
    (x) => x.design.accents.includes("red") && x.design.base !== "red",
  );
  assert.ok(users.length > 0);
  const { collection } = fewer.refit(c);
  for (const x of users) {
    const now = collection.find((y) => y.id === x.id).design;
    assert.equal(now.base, x.design.base);
    x.design.accents.forEach((col, i) => {
      if (col === "red") assert.ok(!x.design.accents.includes(now.accents[i]));
      else assert.equal(now.accents[i], col);
    });
    for (const k of ["patterns", "seed", "windows", "layouts"])
      assert.deepEqual(now[k], x.design[k], k);
  }
});

test("a change to the new look's sizes is a change, for the layouts whose drawings it changes", () => {
  const c = gen.compose([
    { id: "a" },
    { id: "b", sizes: { face: [150, 150], spine: [40, 170] } },
  ]).collection;
  const resized = createGenerator(
    config({ sizes: { ...sizes, face: [200, 200], spine: [50, 200] } }),
  );
  // "b" has its own sizes, so only "a" is drawn differently
  assert.deepEqual(
    gen.changes(c, resized),
    result([{ id: "a", layouts: ["spine", "face"], problems: [] }]),
  );
  // a layout the new look has no size for can't be drawn as it was
  const { rule, ...noRule } = sizes;
  assert.deepEqual(
    gen.changes(c, createGenerator(config({ sizes: noRule }))),
    result([
      { id: "a", layouts: ["rule"], problems: [] },
      { id: "b", layouts: ["rule"], problems: [] },
    ]),
  );
});

test("refit with nothing listed renews nothing: the collection is equal, apart from filled-in choices", () => {
  const c = series(12);
  const same = more.refit(c);
  assert.deepEqual(same, { collection: c, renewed: [] });
  for (const [n, x] of same.collection.entries()) assert.equal(x, c[n]);
  // with a gained slot, only the filled-in choices are added
  const { collection, renewed } = gain.refit(c);
  assert.deepEqual(renewed, []);
  collection.forEach((x, n) => {
    const was = c[n].design;
    assert.deepEqual(
      { ...x.design, patterns: was.patterns, windows: was.windows },
      was,
    );
    assert.deepEqual(
      Object.keys(x.design.patterns).sort(),
      [...Object.keys(was.patterns), "banner"].sort(),
    );
    assert.deepEqual(x.design.windows, {
      ...was.windows,
      porthole: x.design.windows.porthole,
    });
  });
  // the stored choices are the ones drawn: every drawing is the same, ids included
  assert.deepEqual(drawings(gain, collection), drawings(gain, c));
});

test("measure: 30 items; a colour added changes nothing; a slot gained, applied, then a pattern added changes no drawing", () => {
  const c = series(30);
  assert.deepEqual(gen.changes(c, more), result());
  assert.deepEqual(more.refit(c).collection, c);
  assert.deepEqual(drawings(more, c), drawings(gen, c));

  assert.deepEqual(gen.changes(c, gain), result());
  const before = drawings(gain, c);
  const { collection: applied, renewed } = gain.refit(c);
  assert.deepEqual(renewed, []);
  const plus = createGenerator({
    ...gained,
    patterns: [...gained.patterns, "zigzag"],
  });
  assert.deepEqual(gain.changes(applied, plus), result());
  assert.deepEqual(drawings(gain, applied), before);
  assert.deepEqual(drawings(plus, applied), before);
  assert.deepEqual(plus.refit(applied), { collection: applied, renewed: [] });
  // without the stored choices, the added pattern would change the filled-in ones
  assert.ok(gain.changes(c, plus).items.length > 0);
});

test("a stored design without contrast keeps its drawing, ids included, until refit stores the contrast", () => {
  const c = series(20);
  const old = c.map(({ design: { contrast, ...d }, ...x }) => ({
    ...x,
    design: d,
  }));
  // the same image as with the contrast stored; its default ids hash the design as it is, without contrast
  // (test/draw-0.1.1.js compares such drawings, ids included, with 0.1.1's)
  for (const [n, x] of old.entries())
    for (const name of gen.vocabulary.layouts) {
      assert.equal(
        gen.draw(x, name, { id: "a" }).svg,
        gen.draw(c[n], name, { id: "a" }).svg,
      );
      assert.notEqual(gen.draw(x, name).svg, gen.draw(c[n], name).svg);
    }
  // compose and changes leave it without one
  assert.equal(gen.compose(old).collection[3], old[3]);
  assert.deepEqual(gen.changes(old, gen), result());
  // refit stores the contrast it derives, with its own palette
  const { collection, renewed } = gen.refit(old);
  assert.deepEqual(renewed, []);
  assert.deepEqual(collection, c);
  for (const [n, x] of more.refit(old).collection.entries())
    assert.equal(x.design.contrast, derived(more, old[n].design));
});

test("a design's contrast of null is absent: refit stores the one draw derives", () => {
  const c = series(20);
  const old = c.map((x) => ({ ...x, design: { ...x.design, contrast: null } }));
  const { collection, renewed } = gen.refit(old);
  assert.deepEqual(renewed, []);
  assert.deepEqual(collection, c);
  for (const [n, x] of collection.entries()) {
    assert.equal(x.design.contrast, derived(gen, old[n].design));
    for (const name of gen.vocabulary.layouts)
      assert.equal(
        gen.draw(x, name, { id: "a" }).svg,
        gen.draw(old[n], name, { id: "a" }).svg,
      );
  }
  for (const [n, x] of more.refit(old).collection.entries())
    assert.equal(x.design.contrast, derived(more, old[n].design));
});

test('a design\'s contrast of "" fails check, compose and draw', () => {
  const c = series(4);
  const bad = { ...c[2].design, contrast: "" };
  assert.throws(() => gen.check(bad), {
    message: '"" is not a colour in this palette',
  });
  const stored = c.map((item, n) =>
    n === 2 ? { ...item, design: bad } : item,
  );
  const message =
    /^Error: item "post-3": its design doesn't fit this generator: "" is not a colour in this palette$/;
  assert.throws(() => gen.compose(stored), message);
  assert.throws(() => gen.draw(stored[2], "spine"), message);
});

test("refit keeps a base and a contrast that name a colour as a number", () => {
  const numbered = createGenerator({
    palette: {
      colours: {
        1: "#e63946",
        2: "#2a9d8f",
        navy: "#1d3557",
        lemon: "#f4e04d",
        pink: "#ff8fab",
      },
    },
    accents: 2,
    layouts: { face: solid("base") },
  });
  const refitted = (design) =>
    numbered.refit([{ id: "x", design: { patterns: {}, seed: 1, ...design } }])
      .collection[0].design;
  const kept = refitted({
    base: 1,
    accents: ["gone", "navy"],
    contrast: "lemon",
  });
  assert.deepEqual([kept.base, kept.contrast], [1, "lemon"]);
  assert.equal(
    refitted({ base: "navy", accents: ["gone", "pink"], contrast: 2 }).contrast,
    2,
  );
});
