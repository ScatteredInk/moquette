import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createGenerator,
  anchor,
  box,
  byChoice,
  byContrast,
  byVariant,
  cutout,
  fill,
  ground,
  over,
  shape,
  solid,
} from "../src/index.js";

// byContrast: one of two entries, by how far one of a design's colours stands off another. Its drawing in every place a
// lookup can stand is in choices.test.js
const palette = {
  colours: {
    butter: "#ffe08a",
    mint: "#bfe8cf",
    navy: "#1b2a5e",
    brick: "#a63d2f",
    plum: "#5b2a52",
  },
};
const roles = { base: {}, a: {}, paper: "#ffffff", ink: "#000000" };
const pale = (then, otherwise) =>
  byContrast("base", { ink: 9 }, then, otherwise);
const look = (more = {}) => ({
  palette,
  roles,
  patterns: { field: ground("base") },
  layouts: { card: solid(pale("a", "paper")) },
  sizes: { card: [100, 100] },
  ...more,
});
const item = (base, more = {}) => ({
  id: "x",
  design: { colours: { base, a: "plum" }, patterns: {}, seed: 1, ...more },
});
const refused = (more, message) =>
  assert.throws(() => createGenerator(look(more)), message);

test("the measure is the WCAG contrast, at least the number given", () => {
  const gen = createGenerator(look());
  const svg = (base) => gen.draw(item(base), "card").svg;
  assert.match(svg("butter"), /#5b2a52/);
  assert.match(svg("navy"), /#ffffff/);
  // white on black is 21 exactly
  const most = createGenerator(
    look({
      layouts: { card: solid(byContrast("paper", { ink: 21 }, "base", "ink")) },
    }),
  );
  assert.match(most.draw(item("butter"), "card").svg, /#ffe08a/);
});

test("in JSON it is the node it makes, and entries can be tables", () => {
  assert.equal(
    JSON.stringify(pale("a", "paper")),
    '{"value":"byContrast","role":"base","against":{"ink":9},"then":"a","otherwise":"paper"}',
  );
  const gen = createGenerator(
    look({
      choices: { mode: ["one", "two"] },
      layouts: {
        card: solid(
          pale(
            byChoice("mode", { one: "a", two: "ink" }),
            pale("base", "paper"),
          ),
        ),
      },
    }),
  );
  const svg = (base, mode) =>
    gen.draw(item(base, { choices: { mode } }), "card").svg;
  assert.match(svg("butter", "one"), /#5b2a52/);
  assert.match(svg("butter", "two"), /#000000/);
  assert.match(svg("navy", "two"), /#ffffff/);
});

test("composed, stored and hand-chosen colours are answered alike, and the design records nothing", () => {
  const gen = createGenerator(look());
  const { collection } = gen.compose(
    Array.from({ length: 12 }, (_, i) => ({ id: `i${i}` })),
  );
  const isWhite = (it) => gen.draw(it, "card").svg.includes("#ffffff");
  const seen = new Set();
  for (const it of collection) {
    assert.deepEqual(Object.keys(it.design), ["colours", "patterns", "seed"]);
    const light = ["butter", "mint"].includes(it.design.colours.base);
    seen.add(light);
    assert.equal(isWhite(it), !light);
  }
  assert.equal(seen.size, 2);
  const [{ id, design }] = collection;
  for (const base of ["navy", "butter"]) {
    const colours = { base, a: "brick" };
    const [chosen] = gen.choose(collection, id, { ...design, colours });
    assert.equal(isWhite(chosen), base === "navy");
  }
});

test("a look whose layout comes to read it lists only the designs it draws differently", () => {
  const before = createGenerator(look({ layouts: { card: solid("a") } })),
    after = createGenerator(look());
  const items = ["butter", "navy", "mint"].map((base, i) => ({
    ...item(base),
    id: `i${i}`,
  }));
  assert.deepEqual(
    before.changes(items, after).items.map(({ id }) => id),
    ["i1"],
  );
});

test("its form is checked, naming its path", () => {
  const at = "layouts\\.card\\.children\\[1\\]\\.colour";
  for (const [v, message] of [
    [byContrast("", { ink: 9 }, "a", "a"), "\\.role: a byContrast's role"],
    [byContrast("base", {}, "a", "a"), "\\.against: a byContrast's against"],
    [
      byContrast("base", { ink: 9, paper: 3 }, "a", "a"),
      "\\.against: a byContrast's against",
    ],
    [byContrast("base", 9, "a", "a"), "\\.against: a byContrast's against"],
    [byContrast("base", { ink: 0.5 }, "a", "a"), "\\.against\\.ink: must be"],
    [byContrast("base", { ink: "9" }, "a", "a"), "\\.against\\.ink: must be"],
    [byContrast("base", { ink: 9 }, "a"), ".*otherwise"],
    [byContrast("base", { ink: 9 }, undefined, "a"), ".*then"],
    [{ ...pale("a", "paper"), values: {} }, ".*values"],
    [pale("mauve", "paper"), '.*"mauve" is not a colour slot'],
    [pale("a", pale("a", "mauve")), '.*"mauve" is not a colour slot'],
    [byContrast("sheet", { ink: 9 }, "a", "a"), '\\.role: "sheet" is not a'],
    [
      byContrast("base", { sheet: 9 }, "a", "a"),
      '\\.against: "sheet" is not a colour slot',
    ],
  ])
    refused(
      { layouts: { card: over(solid("base"), solid(v)) } },
      new RegExp(`${at}${message}`),
    );
});

test("a role the look lacks is refused wherever a layout reaches it", () => {
  const lacks = byContrast("sheet", { ink: 9 }, 0.4, 0.8);
  refused(
    { patterns: { field: shape("circle", { colour: "a", size: lacks }) } },
    /^Error: patterns\.field\.size\.role: "sheet" is not a colour slot/,
  );
  const child = byContrast("sheet", { ink: 9 }, solid("a"), solid("a"));
  refused(
    { layouts: { card: over(child) } },
    /^Error: layouts\.card\.children\[0\]\.role: "sheet"/,
  );
  const userShapes = { gem: { parts: [{ shape: "circle", size: lacks }] } };
  // a shape nothing draws can hold one
  createGenerator(look({ userShapes }));
  const layouts = { card: cutout({ shape: "gem", colour: "a" }) },
    message =
      /^Error: .*a built shape has a byContrast, and "sheet" is not a colour slot/;
  refused({ userShapes, layouts }, message);
  refused(
    { userShapes, layouts, fixed: { card: item("butter").design } },
    message,
  );
});

test("in variants, each that reaches it has both roles", () => {
  const variants = { plain: {}, sheeted: { roles: { sheet: "#ffffff" } } };
  const by = byContrast("sheet", { base: 9 }, "a", "ink");
  refused({ variants, layouts: { card: solid(by) } }, /plain.*"sheet"/s);
  const gen = createGenerator(
    look({
      variants,
      layouts: { card: solid(byVariant({ plain: "a", sheeted: by })) },
    }),
  );
  const svg = (variant, base) =>
    gen.draw({ ...item(base), variant }, "card").svg;
  assert.match(svg("plain", "butter"), /#5b2a52/);
  assert.match(svg("sheeted", "butter"), /#000000/);
  assert.match(svg("sheeted", "navy"), /#5b2a52/);
});

test("a look without a palette refuses it, naming its path", () => {
  assert.throws(
    () =>
      createGenerator({
        layouts: { card: solid(pale("a", "b")) },
        sizes: { card: [10, 10] },
      }),
    /^Error: layouts\.card\.colour: byContrast reads a design's colours, and the look has no palette/,
  );
});

test("reads lists both entries' reads; a design's are those of the entry it gives", () => {
  const picture = (content) => cutout({ shape: "circle", content });
  const gen = createGenerator(
    look({
      layouts: {
        card: over(solid("base"), pale(picture("photo"), picture("sketch"))),
      },
    }),
  );
  assert.deepEqual(Object.keys(gen.reads.card.content), ["photo", "sketch"]);
  const fields = (it) => gen.problems(it).map((p) => p.field);
  assert.deepEqual(fields({ id: "x" }), ["photo", "sketch"]);
  assert.deepEqual(fields(item("butter")), ["photo"]);
  assert.deepEqual(fields(item("navy")), ["sketch"]);
});

test("a fixed design is answered by its own colours, and needs only what the entry given draws", () => {
  const layouts = {
    card: over(
      solid("base"),
      pale(box({}, solid("a")), box({}, fill("field"))),
    ),
  };
  const fixed = (base) => ({ card: item(base).design });
  const gen = createGenerator(look({ layouts, fixed: fixed("butter") }));
  assert.match(gen.draw({ id: "y" }, "card").svg, /#5b2a52/);
  refused(
    { layouts, fixed: fixed("navy") },
    /fixed\.card\.patterns\.field is missing/,
  );
  // so with a named choice only the other entry reads
  const chosen = {
    choices: { mode: ["one", "two"] },
    layouts: {
      card: solid(pale("a", byChoice("mode", { one: "a", two: "ink" }))),
    },
  };
  createGenerator(look({ ...chosen, fixed: fixed("butter") }));
  refused(
    { ...chosen, fixed: fixed("navy") },
    /fixed\.card\.choices\.mode is missing/,
  );
});

test("geometry gives the entry draw draws, by its path in the look", () => {
  const gen = createGenerator(
    look({
      layouts: {
        card: over(
          solid("base"),
          pale(anchor("light"), cutout({ shape: "circle", colour: "a" })),
        ),
        plain: solid("a"),
      },
      sizes: { card: [100, 100], plain: [50, 50] },
    }),
  );
  const { anchors } = gen.geometry(item("butter"), "card");
  assert.deepEqual(Object.keys(anchors), ["light"]);
  assert.deepEqual(anchors, gen.draw(item("butter"), "card").anchors);
  const other = gen.geometry(item("navy"), "card");
  assert.deepEqual(other.anchors, {});
  assert.deepEqual(other.regions.at(-1).path, [
    "layouts",
    "card",
    "children",
    1,
    "otherwise",
  ]);
  // layout choices only: there is no colour to measure where the layout reaches one
  const only = { id: "x", design: { seed: 1 } };
  assert.throws(
    () => gen.geometry(only, "card"),
    /item "x": layout "card" has a byContrast, and the design holds only layout choices/,
  );
  assert.equal(gen.geometry(only, "plain").regions.length, 1);
});
