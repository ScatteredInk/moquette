// What changes and changesSince return: { fixed, items }, each entry with the layouts that differ, the errors and the
// layouts with no size, so that an error hides nothing. Each rule is tested with both calls where both have it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createGenerator as previousVersion } from "moquette-0.3";
import { createGenerator as version04 } from "moquette-0.4";
import {
  createGenerator,
  cutout,
  fill,
  loadFont,
  over,
  param,
  solid,
  repeat,
  shape,
} from "../src/index.js";
import { listed } from "./listed.js";
import { formerLook } from "./look-roles.js";

const colours = {
  red: "#e63946",
  teal: "#2a9d8f",
  navy: "#1d3557",
  lemon: "#f4e04d",
  pink: "#ff8fab",
  white: "#ffffff",
  green: "#57cc99",
  orange: "#f4a261",
};
const layouts = { one: fill("field"), two: fill("grid"), three: solid("a") };
const sizes = { one: [40, 40], two: [40, 40], three: [40, 40] };
const back = {
  base: "navy",
  accents: ["red", "teal", "lemon"],
  contrast: "white",
  patterns: { grid: "grid" },
  seed: 7,
};
// two is drawn with cells `cell` wide, which moquette refuses to draw over 20000 of: with cells of .4 it can't be drawn at
// 100 x 100, with cells of 1 not at 200 x 200, and with cells of 5 it can at every size here
const make = ({ cell = 5, ...extra } = {}) =>
  createGenerator({
    palette: { colours },
    motifs: ["circle"],
    windows: ["circle"],
    patterns: {
      bands: true,
      stripes: true,
      grid: repeat({ cell }, shape("circle", { size: 0.5, colour: "a" })),
    },
    slots: { field: ["bands", "stripes"], grid: ["grid"] },
    layouts,
    sizes,
    ...extra,
  });
const gen = make();
const collection = gen.compose([{ id: "a" }, { id: "b" }]).collection;
const [item] = collection;

// both calls with an older and a newer generator, and the older and newer side's names in their errors
const CALLS = [
  {
    call: "changes",
    run: (older, newer, items, opts) => older.changes(items, newer, opts),
    names: ["the current look", "the new look"],
    problems: { problems: [] },
  },
  {
    call: "changesSince",
    run: (older, newer, items, opts) => newer.changesSince(items, older, opts),
    names: ["the previous version", "this version"],
    problems: {},
  },
];
const TOO_MANY = "a lattice would draw more than 20000 cells";
const failure = (side, layout, size) => ({
  layout,
  error: `${side} can't draw it in "${layout}" at ${size.join(" x ")}: ${TOO_MANY}`,
});

for (const { call, run, names, problems } of CALLS) {
  const [older, newer] = names;
  const entry = (id, rest) => ({ id, ...problems, ...rest });

  test(`${call}: an empty result, and drafts are skipped`, () => {
    const empty = {
      fixed: { layouts: [], errors: [], unsized: [] },
      items: [],
    };
    assert.deepEqual(run(gen, make(), collection), empty);
    assert.deepEqual(run(gen, make(), []), empty);
    // drafts: neither they nor the fixed layouts are compared
    const fixed = (seed) => make({ fixed: { two: { ...back, seed } } });
    const other = { ...layouts, one: solid("a") };
    assert.deepEqual(
      run(fixed(1), make({ layouts: other, fixed: { two: back } }), [
        { id: "draft" },
      ]),
      empty,
    );
  });

  test(`${call}: an error in one layout hides no other layout, for each item in the series' order`, () => {
    // the older look can't draw two; one and three, before and after it, differ
    const fine = make({
      cell: 0.2,
      layouts: { ...layouts, one: solid("a"), three: solid("b") },
    });
    const result = run(fine, gen, collection);
    assert.deepEqual(
      result,
      listed(
        ["a", "b"].map((id) =>
          entry(id, {
            layouts: ["one", "three"],
            errors: [failure(older, "two", [40, 40])],
          }),
        ),
      ),
    );
    // the same error from the newer side begins with its name
    assert.deepEqual(run(gen, fine, [item]).items[0].errors, [
      failure(newer, "two", [40, 40]),
    ]);
  });

  test(`${call}: a layout that differs at one size and fails at another is in both lists, whichever comes first`, () => {
    const { two: _, ...noTwo } = sizes;
    const fine = make({ cell: 0.4, sizes: noTwo });
    for (const two of [
      [
        [40, 40],
        [100, 100],
      ],
      [
        [100, 100],
        [40, 40],
      ],
    ])
      assert.deepEqual(
        run(make({ sizes: noTwo }), fine, [item], { sizes: { two } }),
        listed([
          entry("a", {
            layouts: ["two"],
            errors: [failure(newer, "two", [100, 100])],
          }),
        ]),
      );
  });

  test(`${call}: a layout has at most one error from each side, for the first size that side fails at`, () => {
    const opts = {
      sizes: {
        two: [
          [100, 100],
          [200, 200],
          [300, 300],
        ],
      },
    };
    const errors = [
      failure(older, "two", [100, 100]),
      failure(newer, "two", [200, 200]),
    ];
    assert.deepEqual(
      run(make({ cell: 0.4 }), make({ cell: 1 }), [item], opts),
      listed([entry("a", { layouts: ["two"], errors })]),
    );
    // and in fixed, for a layout both fix
    const fixed = { two: back };
    const result = run(
      make({ cell: 0.4, fixed }),
      make({ cell: 1, fixed }),
      [item],
      opts,
    );
    assert.deepEqual(result.items, []);
    assert.deepEqual(result.fixed.layouts, ["two"]);
    assert.deepEqual(result.fixed.errors[1], errors[1]);
    assert.equal(result.fixed.errors.length, 2);
    if (call === "changes") assert.deepEqual(result.fixed.errors, errors);
  });

  test(`${call}: a design a side can't draw at all gives one error without layout, and no other list`, () => {
    const { red, ...rest } = colours;
    const fewer = make({ palette: { colours: rest }, sizes: {} });
    const unsized = make({ sizes: {} });
    const red1 = {
      id: "a",
      design: { ...back, patterns: { field: "bands", grid: "grid" } },
    };
    const because = (side) => ({
      error: `${side} can't draw its design: "red" is not a colour in this palette`,
    });
    // no size either: unsized stays empty
    for (const [before, after, sides] of [
      [fewer, unsized, [older]],
      [unsized, fewer, [newer]],
      [fewer, fewer, [older, newer]],
    ]) {
      const { items, fixed } = run(before, after, [red1]);
      assert.deepEqual(fixed, listed().fixed);
      assert.equal(items.length, 1);
      const [{ errors, ...others }] = items;
      assert.deepEqual(
        others,
        entry("a", { layouts: [], unsized: [], ...problems }),
      );
      assert.equal(errors.length, sides.length);
      sides.forEach((side, i) => {
        assert.deepEqual(Object.keys(errors[i]), ["error"]);
        assert.ok(errors[i].error.startsWith(because(side).error));
      });
    }
  });

  test(`${call}: an item's layout with no size is unsized, and the others are still compared`, () => {
    const { two, ...noTwo } = sizes;
    const before = make({ sizes: noTwo });
    const after = make({
      sizes: noTwo,
      cell: 6,
      layouts: { ...layouts, one: solid("a") },
    });
    const own = { ...collection[1], sizes: { two: [60, 60] } };
    assert.deepEqual(
      run(before, after, [item, own]),
      listed([
        entry("a", { layouts: ["one"], unsized: ["two"] }),
        entry("b", { layouts: ["one", "two"] }),
      ]),
    );
    // the sizes option gives it one
    assert.deepEqual(
      run(before, after, [item], { sizes: { two: [[60, 60]] } }),
      listed([entry("a", { layouts: ["one", "two"] })]),
    );
    // listed for it alone
    assert.deepEqual(
      run(before, before, [item]),
      listed([entry("a", { unsized: ["two"] })]),
    );
  });

  test(`${call}: a fixed layout is compared once in fixed, with its differences, its missing size and no item`, () => {
    const { three, ...noThree } = sizes;
    const fixed = { two: back, three: back };
    const before = make({ sizes: noThree, fixed });
    const after = make({
      sizes: noThree,
      fixed: { ...fixed, two: { ...back, accents: ["pink", "teal", "lemon"] } },
    });
    assert.deepEqual(
      run(before, after, collection),
      listed([], { layouts: ["two"], unsized: ["three"] }),
    );
    // a size only one stored item gives
    const own = { ...collection[1], sizes: { three: [60, 60] } };
    assert.deepEqual(
      run(before, after, [item, own]),
      listed([], { layouts: ["two"] }),
    );
  });
}

test("changes: a fixed layout a look can't draw is an error in fixed, for either look or both", () => {
  const fixed = { two: back };
  const fine = make({ cell: 0.2, fixed });
  const good = make({ fixed });
  const [current, next] = CALLS[0].names.map((side) =>
    failure(side, "two", [40, 40]),
  );
  for (const [a, b, errors] of [
    [fine, good, [current]],
    [good, fine, [next]],
    // alike on both sides: still not drawn
    [fine, fine, [current, next]],
  ])
    assert.deepEqual(a.changes(collection, b), listed([], { errors }));
});

test("changesSince: a fixed layout the previous version can't draw is an error in fixed, which says how to compare it (#183)", () => {
  const current = make({ fixed: { two: back } });
  const error =
    'the previous version\'s look gives "two" no fixed design: compare the look without `fixed` first, then add it and check "two" with `changes`';
  const expected = listed([], { errors: [{ layout: "two", error }] });
  // one error, whatever the sizes; the look the previous version has is the same, without fixed
  assert.deepEqual(current.changesSince(collection, gen), expected);
  assert.deepEqual(
    current.changesSince(collection, gen, { sizes: { two: [[80, 80]] } }),
    expected,
  );
  // nor the layout itself
  const { two, ...without } = layouts;
  assert.deepEqual(
    current.changesSince(collection, make({ layouts: without })),
    listed([], {
      errors: [
        {
          layout: "two",
          error: `the previous version's look has no layout "two"`,
        },
      ],
    }),
  );
  // fixed there too, but not drawn: the previous version's own error
  assert.deepEqual(
    current.changesSince(collection, make({ cell: 0.2, fixed: { two: back } })),
    listed([], {
      errors: [failure("the previous version", "two", [40, 40])],
    }),
  );
  // the other order: without fixed first, then changes
  assert.deepEqual(gen.changesSince(collection, gen), listed());
  assert.ok(
    gen
      .changes(collection, current)
      .items.every((entry) => entry.layouts.join() === "two"),
  );
});

test("changesSince: a layout the look of 0.3, 0.4 or this version has but doesn't fix is told from one it lacks", () => {
  const plain = { one: solid("a"), two: solid("b") };
  const look = (extra) => ({
    palette: { colours },
    layouts: plain,
    sizes: { one: [10, 10], two: [10, 10] },
    ...extra,
  });
  const design = { ...back, patterns: {} };
  const current = createGenerator(look({ fixed: { two: design } }));
  const stored = [{ id: "a", design }];
  const unfixed =
    'the previous version\'s look gives "two" no fixed design: compare the look without `fixed` first, then add it and check "two" with `changes`';
  const lacking = `the previous version's look has no layout "two"`;
  for (const [version, older] of [
    ["0.3", (look) => previousVersion(formerLook(look))],
    ["0.4", (look) => version04(formerLook(look))],
    ["this version", createGenerator],
  ]) {
    const without = older(look());
    // the refusal changesSince knows a layout without a fixed design by
    assert.throws(
      () => without.draw({ id: "fixed" }, "two"),
      /^Error: item "fixed" has no design/,
      version,
    );
    for (const [previous, error] of [
      [without, unfixed],
      [older(look({ layouts: { one: plain.one } })), lacking],
    ])
      assert.deepEqual(
        current.changesSince(stored, previous),
        listed([], { errors: [{ layout: "two", error }] }),
        version,
      );
  }
  // 0.4 fixes layouts too
  assert.deepEqual(
    current.changesSince(
      stored,
      version04(formerLook(look({ fixed: { two: design } }))),
    ),
    listed(),
  );
  // in a look with variants and no defaultVariant, a layout that isn't fixed is refused for its variant
  const varied = (extra) =>
    createGenerator(look({ variants: { x: {}, y: {} }, ...extra }));
  assert.deepEqual(
    varied({ fixed: { two: { variant: "x", design } } }).changesSince(
      [{ id: "a", variant: "x", design }],
      varied(),
    ),
    listed([], { errors: [{ layout: "two", error: unfixed }] }),
  );
});

test("a layout only one look has: changes lists the one lost and not the one gained; changesSince gives an error for the one the previous version lacks", () => {
  const more = make({
    layouts: { ...layouts, four: solid("b") },
    sizes: { ...sizes, four: [40, 40] },
  });
  assert.deepEqual(gen.changes([item], more), listed());
  assert.deepEqual(
    more.changes([item], gen),
    listed([{ id: "a", layouts: ["four"], problems: [] }]),
  );
  const { fixed, items } = more.changesSince(collection, gen);
  assert.deepEqual(fixed, listed().fixed);
  assert.deepEqual(
    items.map((entry) => [entry.id, entry.layouts, entry.unsized]),
    [
      ["a", [], []],
      ["b", [], []],
    ],
  );
  for (const { errors } of items) {
    assert.equal(errors.length, 1);
    assert.equal(errors[0].layout, "four");
    assert.equal(
      errors[0].error,
      `the previous version's look has no layout "four"`,
    );
  }
  // one only the previous version has isn't listed
  assert.deepEqual(gen.changesSince(collection, more), listed());
});

test("changes: a layout the new look has no size for differs, and is still compared at the sizes added", () => {
  const { two, ...noTwo } = sizes;
  const fine = make({ cell: 0.4, sizes: noTwo });
  assert.deepEqual(
    gen.changes([item], fine),
    listed([{ id: "a", layouts: ["two"], problems: [] }]),
  );
  assert.deepEqual(
    gen.changes([item], fine, { sizes: { two: [[100, 100]] } }),
    listed([
      {
        id: "a",
        layouts: ["two"],
        errors: [failure("the new look", "two", [100, 100])],
        problems: [],
      },
    ]),
  );
});

test("a layout only one look fixes is compared per item", () => {
  const current = make({ fixed: { two: back } });
  for (const result of [
    gen.changes(collection, current),
    current.changes(collection, gen),
    // the previous look fixes it, this one doesn't
    gen.changesSince(collection, current),
  ]) {
    assert.deepEqual(result.fixed, listed().fixed);
    assert.deepEqual(
      result.items.map((entry) => [entry.id, entry.layouts, entry.errors]),
      [
        ["a", ["two"], []],
        ["b", ["two"], []],
      ],
    );
  }
});

test("only changes gives problems, and lists an item for them alone", () => {
  const extra = { ...item, text: { extra: "x" } };
  const problems = [
    { item: "a", kind: "text", field: "extra", problem: "unread" },
  ];
  assert.deepEqual(
    gen.changes([extra, collection[1]], make()),
    listed([{ id: "a", problems }]),
  );
  assert.deepEqual(gen.changesSince([extra], make()), listed());
  // beside an error, for a param the new look needs
  const needs = make({
    layouts: { ...layouts, one: solid(param("tone")) },
  });
  const [entry] = gen.changes([item], needs).items;
  assert.deepEqual(entry.layouts, []);
  assert.deepEqual(
    entry.errors.map((e) => e.layout),
    ["one"],
  );
  assert.deepEqual(
    entry.problems.map((p) => [p.layout, p.field, p.problem]),
    [["one", "tone", "missing"]],
  );
  // changesSince lists the error without them
  assert.deepEqual(Object.keys(needs.changesSince([item], gen).items[0]), [
    "id",
    "layouts",
    "errors",
    "unsized",
  ]);
});

test("without a palette, geometry is compared by the same rules", () => {
  const sketch = (extra) =>
    make({ palette: undefined, fixed: undefined, ...extra });
  const plain = sketch();
  const items = plain.compose([{ id: "a" }]).collection;
  // two needs a param the item doesn't hold
  const next = sketch({
    layouts: {
      ...layouts,
      one: over(solid("a"), cutout({ shape: "circle", size: 0.5 })),
      two: cutout({ shape: "circle", size: param("hole") }),
    },
  });
  for (const { run, names } of CALLS) {
    const { fixed, items: found } = run(plain, next, items);
    assert.deepEqual(fixed, listed().fixed);
    assert.deepEqual(
      found.map(({ id, layouts, unsized }) => [id, layouts, unsized]),
      [["a", ["one"], []]],
    );
    const [{ layout, error }, ...others] = found[0].errors;
    assert.deepEqual(others, []);
    assert.equal(layout, "two");
    assert.ok(
      error.startsWith(`${names[1]} can't draw it in "two" at 40 x 40`),
    );
    assert.match(error, /needs params "hole"/);
  }
});

test("the records series moved from 0.3, its look with a layout and a fixed design added", () => {
  const read = (p) =>
    JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
  const records = read("../examples/records.json");
  for (const [k, f] of Object.entries(records.fonts))
    records.fonts[k] = loadFont(
      readFileSync(new URL(`../examples/${f}`, import.meta.url)),
    );
  const inner = read("./fixtures/records-inner.json");
  const look = {
    ...records,
    layouts: { ...records.layouts, ...inner.layouts },
    sizes: { ...records.sizes, ...inner.sizes },
    fixed: inner.fixed,
  };
  // the look 0.3 drew: without picture and inner, and with rainbow's rings stepping from .12
  const { picture, ...before } = records.layouts;
  const patterns = structuredClone(records.patterns);
  patterns.rainbow.children[1].step.of.min = 0.12;
  const previous = previousVersion(
    formerLook({ ...records, layouts: before, patterns }),
  );
  const one = read("../examples/records.collection.json").filter(
    ({ id }) => id === "telephone-exchange",
  );
  const result = createGenerator(look).changesSince(one, previous);
  assert.deepEqual(result, {
    fixed: {
      layouts: [],
      unsized: [],
      errors: [
        {
          layout: "inner",
          error: `the previous version's look has no layout "inner"`,
        },
      ],
    },
    items: [
      {
        id: "telephone-exchange",
        layouts: ["sleeve", "disc"],
        unsized: [],
        errors: [
          {
            layout: "picture",
            error: `the previous version's look has no layout "picture"`,
          },
        ],
      },
    ],
  });
  // a look change that alters only inner's fixed design
  const next = createGenerator({
    ...look,
    fixed: {
      inner: {
        ...inner.fixed.inner,
        colours: {
          ...inner.fixed.inner.colours,
          base: "teal",
          contrast: "cream",
        },
      },
    },
  });
  assert.deepEqual(createGenerator(look).changes(one, next), {
    fixed: { layouts: ["inner"], errors: [], unsized: [] },
    items: [],
  });
});
