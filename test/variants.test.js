import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createGenerator,
  loadFont,
  byVariant,
  lookup,
  param,
  pick,
  cycle,
  range,
  over,
  panels,
  box,
  split,
  solid,
  fill,
  border,
  cutout,
  text,
  layers,
  ground,
  shape,
  repeat,
  ref,
  checkCollection,
  parseCollection,
  formatCollection,
} from "../src/index.js";

// variants: named settings laid over a look's, named on the item, and byVariant, a table read by the item's variant. The
// fixture is a small magazine: its art issues have three accents, their own ink and paper and a cover cut from a big
// shape; its tools issues a plain patterned cover, and its research issues pale stocks and a pattern of their own
const font = loadFont(
  readFileSync(
    new URL("../examples/fonts/ArchivoBlack-Regular.ttf", import.meta.url),
  ),
);
const colours = {
  pink: "#e8488a",
  red: "#d8322a",
  yellow: "#f4c82a",
  green: "#2f8a4a",
  blue: "#2b56b0",
  navy: "#1d2444",
  natural: "#e9dfc8",
  newsprint: "#d9d5cc",
  blush: "#f0d3cc",
  mint: "#cfe6d6",
};
const DARK = ["pink", "red", "yellow", "green", "blue", "navy"];
const patterns = {
  spots: layers(
    ground("base"),
    repeat({ lattice: "square", across: 5 }, shape("circle", { colour: "a" })),
  ),
  cells: layers(
    ground("base"),
    repeat(
      { lattice: "square", across: 3 },
      shape("circle", { colour: cycle("a", "b"), size: range(0.3, 0.8) }),
    ),
  ),
  // three accents, so only art can draw it
  shards: layers(
    ground("a"),
    ref("shard", { depth: 1 }),
    shape("square", { size: 0.3, colour: "b" }),
  ),
  shard: { pattern: shape("triangle", { colour: "c" }), choice: false },
};
const artCover = over(
  solid("a"),
  fill("cut"),
  cutout({ shape: "drop", size: 0.5, colour: "c" }),
  text({ field: "title", colour: "paper" }),
);
const look = (over_ = {}) => ({
  palette: {
    colours,
    loud: ["pink", "red"],
    ink: "#1b1b1f",
    fixed: { paper: "#f4efe4", white: "#ffffff" },
  },
  accents: 2,
  rules: { minContrast: 1.2, rhythm: [0, 1] },
  patterns,
  slots: {
    cut: ["shards"],
    research: ["cells"],
    ground: ["spots", "cells"],
  },
  fonts: { display: font },
  userShapes: {
    drop: {
      parts: [
        {
          shape: byVariant({ tools: "square", research: "diamond" }, "circle"),
          rotate: range(0, 90),
        },
      ],
    },
  },
  variants: {
    art: {
      accents: 3,
      palette: {
        colours: ["blue", ...DARK.filter((c) => c !== "blue")],
        loud: ["blue", "red"],
        ink: "#17171b",
        fixed: { paper: "#f5efe2" },
      },
      rules: { rhythm: [1] },
    },
    tools: { palette: { colours: [...DARK, "natural"] } },
    research: {
      palette: {
        colours: ["natural", "newsprint", "blush", "mint", "blue", "red"],
      },
    },
  },
  layouts: {
    cover: over(
      byVariant({ art: artCover, research: fill("research") }, fill("ground")),
      cutout({ shape: "drop", at: [0.8, 0.8], size: 0.2, colour: "ink" }),
    ),
    mark: split("x", [
      [byVariant({ art: 0.2 }, 0.5), solid("a")],
      ["*", solid(byVariant({ art: "c" }, "b"))],
    ]),
    tile: {
      plain: solid("base"),
      framed: border({
        slot: "ground",
        thickness: 4,
        when: byVariant({ research: false }, true),
      }),
    },
  },
  sizes: { cover: [300, 400], mark: [100, 50], tile: [80, 80] },
  ...over_,
});
const NAMES = ["art", "tools", "research"];
const make = (more) => createGenerator(look(more));

// the look each variant makes, written out by hand: what drawing in the variant must equal
const one = (name) => {
  const l = look();
  const pick_ = (names) =>
    Object.fromEntries(names.map((n) => [n, colours[n]]));
  const drop = { art: "circle", tools: "square", research: "diamond" }[name];
  const paper = name === "art" ? "#f5efe2" : "#f4efe4";
  const art = name === "art";
  return {
    ...l,
    variants: undefined,
    palette: {
      colours: pick_(l.variants[name].palette.colours),
      loud: art
        ? ["blue", "red"]
        : name === "research"
          ? ["red"]
          : ["pink", "red"],
      ink: art ? "#17171b" : "#1b1b1f",
      fixed: { paper, white: "#ffffff" },
    },
    accents: art ? 3 : 2,
    rules: { minContrast: 1.2, rhythm: art ? [1] : [0, 1] },
    patterns: art ? patterns : { spots: patterns.spots, cells: patterns.cells },
    slots: art ? l.slots : { ground: ["spots", "cells"], research: ["cells"] },
    userShapes: { drop: { parts: [{ shape: drop, rotate: range(0, 90) }] } },
    layouts: {
      cover: over(
        art ? artCover : fill(name === "research" ? "research" : "ground"),
        cutout({ shape: "drop", at: [0.8, 0.8], size: 0.2, colour: "ink" }),
      ),
      mark: split("x", [
        [art ? 0.2 : 0.5, solid("a")],
        ["*", solid(art ? "c" : "b")],
      ]),
      tile: {
        plain: solid("base"),
        framed: border({
          slot: "ground",
          thickness: 4,
          when: name !== "research",
        }),
      },
    },
  };
};
const alone = Object.fromEntries(
  NAMES.map((name) => [name, createGenerator(one(name))]),
);
const gen = make();
const issues = Object.fromEntries(
  NAMES.map((name) => [
    name,
    alone[name]
      .compose([1, 2, 3, 4].map((n) => ({ id: `${name}-${n}` })))
      .collection.map(({ id, design }) => ({
        id,
        variant: name,
        text: { title: "Aerial history" },
        design,
      })),
  ]),
);
const [artIssue] = issues.art,
  [toolsIssue] = issues.tools,
  [researchIssue] = issues.research;
const { variant: _, ...unnamed } = toolsIssue;
const LIST = "the variants are art, tools, research";

test("each variant draws, places and colours as a look of its own", () => {
  for (const name of NAMES)
    for (const item of issues[name]) {
      assert.equal(gen.check(item.design, { variant: name }), item.design);
      assert.deepEqual(
        gen.colours(item.design, { variant: name }),
        alone[name].colours(item.design),
      );
      const on = { on: "base", colour: "paper", light: "ink" };
      assert.equal(
        gen.textColour(item.design, { ...on, variant: name }),
        alone[name].textColour(item.design, on),
      );
      for (const layout of Object.keys(look().layouts)) {
        assert.equal(
          gen.draw(item, layout, { id: "x" }).svg,
          alone[name].draw(item, layout, { id: "x" }).svg,
          `${item.id}, ${layout}`,
        );
        const bare = ({ regions, ...rest }) => ({
          ...rest,
          regions: regions.map(({ path: _path, ...r }) => r),
        });
        assert.deepEqual(
          bare(gen.geometry(item, layout)),
          bare(alone[name].geometry(item, layout)),
        );
      }
    }
});

test("one design draws in the variant the item names, with its ink and fixed colours", () => {
  const design = {
    base: "blue",
    accents: ["red", "natural"],
    patterns: { ground: "spots", research: "cells" },
    seed: 7,
    contrast: "newsprint",
  };
  const g = make({
    variants: { day: {}, night: { palette: { ink: "#ff00ff" } } },
    layouts: {
      cover: over(
        fill("ground"),
        solid("ink", { when: byVariant({ night: true }, false) }),
      ),
    },
    userShapes: {},
    slots: { ground: ["spots"] },
    patterns: { spots: patterns.spots, cells: patterns.cells },
  });
  const svg = (variant) => g.draw({ id: "a", variant, design }, "cover").svg;
  assert.ok(!svg("day").includes("#ff00ff"));
  assert.ok(svg("night").includes("#ff00ff"));
  assert.equal(g.colours(design, { variant: "day" }).ink, "#1b1b1f");
  assert.equal(g.colours(design, { variant: "night" }).ink, "#ff00ff");
});

test("what a variant leaves out is the look's", () => {
  // rules and fixed colours name by name, a list the variant inherits without what it leaves out
  assert.deepEqual(
    gen.colours(artIssue.design, { variant: "art" }).white,
    "#ffffff",
  );
  assert.equal(
    gen.colours(artIssue.design, { variant: "art" }).paper,
    "#f5efe2",
  );
  assert.equal(
    gen.colours(toolsIssue.design, { variant: "tools" }).paper,
    "#f4efe4",
  );
  // a slot's inherited list loses the patterns the variant leaves out
  const g = make({
    variants: {
      ...look().variants,
      tools: { ...look().variants.tools, patterns: ["cells"] },
    },
  });
  const spots = {
    ...toolsIssue.design,
    patterns: { ground: "spots" },
  };
  assert.equal(gen.check(spots, { variant: "tools" }), spots);
  assert.throws(() => g.check(spots, { variant: "tools" }), /"spots" is not/);
  // American spellings
  assert.ok(
    make({
      variants: {
        a: { palette: { colors: [...DARK] } },
        b: {},
        art: { accents: 3 },
      },
      layouts: { cover: byBox(solid("a")) },
      userShapes: {},
    }),
  );
});
const byBox = (child) => box({}, byVariant({}, child));

test("a variant's settings are checked, naming the variant", () => {
  const art = look().variants.art;
  const refused = (variants, message, more = {}) =>
    assert.throws(
      () => make({ variants, ...more }),
      (e) => {
        assert.match(e.message, message);
        return true;
      },
    );
  const withArt = (more) => ({ ...look().variants, art: { ...art, ...more } });
  const withPalette = (more) =>
    withArt({ palette: { ...art.palette, ...more } });
  refused([], /^variants must be an object/);
  refused({}, /at least one/);
  refused({ art: null }, /^variants\.art must be an object/);
  for (const name of ["type", "value"])
    refused({ [name]: {} }, /can't be named/);
  refused(
    withArt({ fonts: {} }),
    /^variants\.art has "fonts"; a variant has roles, accents, rules, patterns, slots, palette/,
  );
  refused(
    withArt({ palette: [] }),
    /^variant "art": variants\.art\.palette must be an object/,
  );
  refused(withPalette({ paper: "#ffffff" }), /palette has "paper"/);
  refused(withPalette({ colours: colours }), /palette\.colours must be a list/);
  refused(
    withPalette({ colours: [...DARK, "mauve"] }),
    /palette\.colours: "mauve" is not one of the look's colours/,
  );
  refused(
    withPalette({ colours: DARK.slice(0, 5) }),
    /^variant "art": a palette needs at least 6 colours for 3 accents/,
  );
  refused(
    withPalette({ loud: ["natural"] }),
    /^variant "art": "natural" is not a colour in this palette/,
  );
  refused(withPalette({ loud: "red" }), /loud must be a list/);
  refused(withPalette({ ink: null }), /ink must be a hex colour/);
  refused(
    withPalette({ ink: "black" }),
    /^variant "art": palette\.ink must be a hex colour/,
  );
  refused(
    withPalette({ fixed: { card: "#ffffff" } }),
    /palette\.fixed: "card" is not one of the look's fixed colours, paper, white/,
  );
  refused(
    withPalette({ fixed: { paper: "cream" } }),
    /^variant "art": fixed colour "paper"/,
  );
  refused(
    withArt({ rules: { rythm: [1] } }),
    /^variant "art": rules has "rythm"/,
  );
  refused(withArt({ rules: [] }), /rules must be an object/);
  refused(withArt({ patterns: { shards: true } }), /patterns must be a list/);
  refused(
    withArt({ patterns: ["dots"] }),
    /patterns: "dots" is not one of the look's patterns to choose from/,
  );
  // a pattern with choice: false is drawn only through ref
  refused(
    withArt({ patterns: ["shards", "shard"] }),
    /patterns: "shard" has choice: false/,
  );
  refused(
    withArt({ slots: { cut: [] } }),
    /^variant "art": slots\.cut must be a list/,
  );
  refused(withArt({ slots: [] }), /slots must be an object/);
  refused(
    withArt({ patterns: ["spots"], slots: { cut: ["shards"] } }),
    /^variant "art": slots: "cut" lists "shards"/,
  );
  refused(
    withArt({ accents: "3" }),
    /^variant "art": accents must be a whole number/,
  );
  refused(
    withPalette({ colours: [...DARK, "red"] }),
    /palette\.colours lists "red" twice/,
  );
  refused(
    withArt({ patterns: [] }),
    /^variant "art": the layouts have pattern slots \(cut, ground\), but variants\.art\.patterns lists none to choose/,
  );
  // a slot it reaches needs a pattern
  refused(
    withArt({ patterns: ["spots", "cells"] }),
    /^variant "art": slots\.cut leaves no pattern to choose/,
  );
  // a fixed colour with the name of an accent slot only one variant has
  refused(look().variants, /^variant "art": fixed colour "c" uses/, {
    palette: { ...look().palette, fixed: { paper: "#ffffff", c: "#ffffff" } },
  });
});

test("each variant is checked with its own entries: the look's own settings only as part of each", () => {
  // c is art's third accent, reached in the others by no layout or slot
  assert.ok(gen);
  assert.throws(
    () =>
      make({
        layouts: {
          cover: over(solid("a"), byVariant({ tools: artCover }, solid("a"))),
        },
      }),
    /^Error: variant "tools": layouts\.cover\.children\[1\]\.values\["tools"\]\.children\[2\]\.colour: "c" is not a colour slot here; the colour slots are base, a, b,/,
  );
  // through otherwise, and a table inside a table
  assert.throws(
    () =>
      make({
        layouts: {
          cover: box(
            {},
            lookup(
              "x",
              { y: byVariant({ art: solid("a") }, byVariant({}, solid("c"))) },
              solid("a"),
            ),
          ),
        },
      }),
    /^Error: variant "tools": layouts\.cover\.child\.values\["y"\]\.otherwise\.otherwise\.colour: "c"/,
  );
  // a slot another variant reaches needs no pattern in this one, but one it reaches needs one it can draw
  assert.throws(
    () => make({ slots: { ...look().slots, ground: ["spots", "shards"] } }),
    /^Error: variant "tools": patterns\.shard\.colour: "c" is not a colour slot/,
  );
  // the look's own accents need more colours than it has, but no variant uses them
  assert.ok(
    make({
      accents: 9,
      layouts: { cover: solid("base") },
      variants: { a: { accents: 1 }, b: { accents: 3 } },
      userShapes: {},
      slots: {},
    }),
  );
  // a value that counts by a row, in one variant only
  assert.throws(
    () =>
      make({
        layouts: {
          cover: byBox(
            fill("ground", {
              when: byVariant(
                { art: { value: "cycle", by: "row", values: [true] } },
                true,
              ),
            }),
          ),
        },
      }),
    /^Error: variant "art": layouts\.cover\.child\.otherwise\.when\.by: cycle counts by "row"/,
  );
  // text's options are checked as constants are, once the entry is known
  assert.throws(
    () =>
      make({
        layouts: {
          cover: text({
            field: "t",
            align: byVariant({ art: "middle" }, "left"),
          }),
        },
      }),
    /^Error: variant "art": layouts\.cover\.align: "middle" is not a choice/,
  );
});

test("a pattern no variant's slots reach is checked with the most accents", () => {
  const more = (colour) => ({
    patterns: { ...patterns, spare: ground(colour) },
    slots: { ...look().slots },
  });
  const unreached = (colour) =>
    make({
      ...more(colour),
      layouts: {
        cover: over(
          fill("ground"),
          byVariant(
            { art: fill("cut"), research: fill("research") },
            solid("a"),
          ),
        ),
      },
    });
  assert.ok(unreached("c"));
  assert.throws(
    () => unreached("d"),
    /^Error: variant "art": patterns\.spare\.colour: "d" is not a colour slot here; the colour slots are base, a, b, c,/,
  );
});

test("byVariant is refused where its table doesn't fit the look's variants", () => {
  const refused = (value, message, more = {}) =>
    assert.throws(
      () => make({ layouts: { cover: over(solid(value)) }, ...more }),
      { message },
    );
  const at = "layouts.cover.children[0].colour";
  refused(
    byVariant({ art: "a", tools: "b" }),
    `${at}.values has no entry for "research"; a byVariant without otherwise needs one for every variant`,
  );
  refused(
    byVariant({ arts: "a" }, "b"),
    `${at}.values: "arts" is not one of the look's variants; ${LIST}`,
  );
  refused(
    pick("a", byVariant({ art: "a" })),
    `${at}.values[1].values has no entry for "tools", "research"; a byVariant without otherwise needs one for every variant`,
  );
  for (const key of ["type", "value"])
    refused(
      byVariant({ [key]: "a" }, "b"),
      `${at}.values: a byVariant's table can't have the key "${key}", which marks a node`,
    );
  refused(
    { value: "byVariant", name: "x", values: {}, otherwise: "a" },
    `${at}: value "byVariant" has no option "name"; its options are values, otherwise, value`,
  );
  // in a look without variants
  const plain = { variants: undefined, userShapes: {} };
  refused(
    byVariant({}, "a"),
    `${at}: byVariant reads the item's variant, and the look has no variants`,
    plain,
  );
  assert.throws(
    () =>
      make({
        ...plain,
        patterns: { p: ground(byVariant({}, "a")) },
        slots: {},
        layouts: { cover: fill("x") },
      }),
    /^Error: patterns\.p\.colour: byVariant reads the item's variant/,
  );
  assert.throws(
    () => make({ variants: undefined, layouts: { cover: solid("a") } }),
    /^Error: userShapes\.drop\.parts\[0\]\.shape: byVariant reads the item's variant/,
  );
  // a shape written as path commands can't be one, or hold one
  const square = [["M", -0.5, -0.5], ["L", 0.5, -0.5], ["L", 0, 0.5], ["Z"]];
  for (const odd of [
    byVariant({ nope: square }, square),
    byVariant({}, square),
    [["M", byVariant({}, 0), -0.5], ...square.slice(1)],
  ])
    assert.throws(
      () => make({ userShapes: { ...look().userShapes, odd } }),
      /^Error: variant "art": .*odd/,
    );
  // where a lookup can't stand
  const node = byVariant({}, solid("a"));
  for (const [layouts, message] of [
    [{ cover: node }, /a layout can't be a byVariant/],
    [{ cover: { x: node } }, /an alternative can't be a byVariant/],
    [
      { cover: cutout({ windowSlot: byVariant({}, "window") }) },
      /windowSlot can't be a value node/,
    ],
  ])
    assert.throws(() => make({ layouts }), message);
  assert.throws(
    () => make({ patterns: { ...patterns, q: byVariant({}, ground("a")) } }),
    /a byVariant can't stand for a pattern/,
  );
});

test("byVariant is resolved from the variant alone, wherever a lookup can be used", () => {
  // under pick, only the variant's entry is reached, so only its reads count; it takes the draw its place would
  const g = make({
    userShapes: {},
    slots: {},
    patterns: {
      p: layers(
        ground("base"),
        byVariant(
          { art: shape("circle", { colour: "a" }) },
          ref("q", { depth: 1 }),
        ),
        repeat(
          { lattice: "square", across: 2 },
          shape(byVariant({ art: "circle" }, "square"), {
            colour: pick("a", byVariant({ art: "b" }, param("spot"))),
          }),
        ),
      ),
      q: { pattern: ground("b"), choice: false },
    },
    layouts: { cover: fill("x"), side: lookupSide },
    sizes: { cover: [100, 100], side: [100, 100] },
  });
  const reads = g.reads.cover;
  assert.deepEqual(reads.params, { spot: { required: true } });
  assert.deepEqual(reads.variants.art.params, {});
  assert.deepEqual(reads.variants.tools.params, { spot: { required: true } });
  const design = {
    base: "blue",
    accents: ["red", "yellow", "green"],
    patterns: { x: "p" },
    seed: 3,
  };
  assert.match(
    g.draw({ id: "a", variant: "art", design }, "cover").svg,
    /fill="#d8322a"/,
  );
  assert.throws(
    () =>
      g.draw(
        {
          id: "a",
          variant: "tools",
          design: { ...design, accents: ["red", "yellow"] },
        },
        "cover",
      ),
    /item "a": layout "cover" needs params "spot"/,
  );
  // a lookup inside an entry, and a byVariant inside a lookup's
  const side = (variant, params) =>
    g
      .geometry({ id: "a", variant, params, design: { seed: 1 } }, "side")
      .regions.at(-1).path;
  assert.deepEqual(side("art", { k: "x" }), [
    "layouts",
    "side",
    "child",
    "values",
    "art",
    "values",
    "x",
  ]);
  assert.deepEqual(side("tools", {}), [
    "layouts",
    "side",
    "child",
    "otherwise",
    "otherwise",
    "values",
    "tools",
  ]);
  assert.deepEqual(side("research", {}), [
    "layouts",
    "side",
    "child",
    "otherwise",
    "otherwise",
    "otherwise",
  ]);
  // the error of a lookup names its place in the look as written
  assert.throws(
    () => side("art", { k: "z" }),
    /item "a": layout "side" has no entry for params "k" \("z"\)/,
  );
});
const lookupSide = box(
  {},
  byVariant(
    { art: lookup("k", { x: solid("a") }) },
    lookup(
      "k",
      { x: solid("a") },
      byVariant({ tools: solid("a") }, solid("b")),
    ),
  ),
);

test("byVariant names a ref's pattern, each entry checked", () => {
  const named = (name) =>
    make({
      userShapes: {},
      slots: { x: ["p"] },
      patterns: { ...patterns, p: ref(name, { depth: 1 }) },
      layouts: { cover: fill("x") },
    });
  const g = named(byVariant({ art: "shard" }, "spots")),
    design = { base: "blue", patterns: { x: "p" }, seed: 3 };
  const svg = (variant, accents) =>
    g.draw({ id: "a", variant, design: { ...design, accents } }, "cover").svg;
  assert.ok(svg("art", ["red", "yellow", "green"]).includes(colours.green));
  assert.ok(svg("tools", ["red", "yellow"]).includes(colours.red));
  assert.throws(
    () => named(byVariant({ art: "spots" }, "gone")),
    /^Error: variant "tools": patterns\.p\.name: "gone" is not a pattern to draw with ref/,
  );
  assert.throws(
    () => named(byVariant({ art: param("x") }, "spots")),
    /patterns\.p\.name: ref's name must be a pattern's name/,
  );
});

test("the item names its variant, or the look's defaultVariant is its variant", () => {
  const none = `item "tools-1" names no variant, and the look has no defaultVariant; ${LIST}`,
    wrong = `item "tools-1" names the variant "tool", which the look doesn't have; ${LIST}`;
  for (const call of ["draw", "geometry"]) {
    for (const item of [unnamed, { ...unnamed, variant: null }])
      assert.throws(() => gen[call](item, "cover"), { message: none });
    assert.throws(() => gen[call]({ ...unnamed, variant: "tool" }, "cover"), {
      message: wrong,
    });
    // what isn't an item is refused as in any look
    assert.throws(() => gen[call](null, "cover"), /not an object/);
    assert.throws(
      () => gen[call]({ ...unnamed, variant: 3 }, "cover"),
      /item "tools-1": variant must be the name/,
    );
  }
  assert.throws(() => gen.draw(toolsIssue.design, "cover"), /got a design/);
  const byDefault = make({ defaultVariant: "tools" });
  for (const layout of ["cover", "mark"]) {
    // the same drawing, ids included, whether the item names the default or none
    assert.equal(
      byDefault.draw(unnamed, layout).svg,
      gen.draw(toolsIssue, layout).svg,
    );
    assert.deepEqual(
      byDefault.geometry(unnamed, layout),
      gen.geometry(toolsIssue, layout),
    );
  }
  assert.equal(byDefault.check(toolsIssue.design), toolsIssue.design);
  assert.throws(() => make({ defaultVariant: "tool" }), {
    message: `defaultVariant is "tool", which isn't one of the look's variants; ${LIST}`,
  });
  assert.throws(
    () =>
      make({ defaultVariant: "tools", variants: undefined, userShapes: {} }),
    /defaultVariant names one of the look's variants, and the look has none/,
  );
});

test("check, colours and textColour take the variant as an option", () => {
  const { design } = toolsIssue;
  for (const call of ["check", "colours", "textColour"]) {
    const f = (opts) =>
      gen[call](design, call === "textColour" ? { on: "base", ...opts } : opts);
    assert.ok(f({ variant: "tools" }));
    for (const opts of [undefined, {}, { variant: null }])
      assert.throws(() => f(opts), {
        message: `${call} names no variant, and the look has no defaultVariant; ${LIST}`,
      });
    assert.throws(() => f({ variant: "tool" }), {
      message: `${call} names the variant "tool", which the look doesn't have; ${LIST}`,
    });
    assert.throws(() => f({ varient: "tools" }), /option "varient"/);
  }
  // anything but an object is ignored, so a list of designs can be mapped
  const byDefault = make({ defaultVariant: "tools" }),
    designs = issues.tools.map((x) => x.design);
  assert.deepEqual(designs.map(byDefault.check), designs);
  assert.equal(designs.map(byDefault.colours).length, designs.length);
  // a look without variants ignores the option
  assert.deepEqual(designs.map(alone.tools.check), designs);
  assert.equal(alone.tools.check(design, { variant: "any" }), design);
  assert.deepEqual(
    alone.tools.colours(design, { variant: "any" }),
    alone.tools.colours(design),
  );
  assert.ok(alone.tools.textColour(design, { on: "a", variant: "any" }));
  // but no option it doesn't have
  for (const call of ["check", "colours"])
    assert.throws(() => alone.tools[call](design, { varient: "tools" }), {
      message: `${call} has no option "varient"; its options are variant`,
    });
});

test("a design fits a variant by its colours, accents and the patterns of the slots it reaches", () => {
  const { design } = toolsIssue,
    check = (d, variant) => gen.check(d, { variant });
  assert.throws(() => check(design, "art"), /exactly 3 accents/);
  assert.throws(
    () => check({ ...design, contrast: "mint" }, "tools"),
    /"mint" is not a colour in this palette/,
  );
  assert.throws(
    () => gen.draw({ ...toolsIssue, variant: "art" }, "cover"),
    /^Error: item "tools-1": its design doesn't fit variant "art": a design needs exactly 3 accents/,
  );
  assert.throws(
    () => gen.colours(design, { variant: "art" }),
    /^Error: colours: the design doesn't fit variant "art"/,
  );
  // a stored pattern for a slot the variant doesn't reach isn't read, whatever it is
  const stray = {
    ...design,
    patterns: { ...design.patterns, cut: "shards", research: "gone" },
  };
  assert.equal(check(stray, "tools"), stray);
  assert.equal(
    gen.draw({ ...toolsIssue, design: stray }, "cover", { id: "x" }).svg,
    gen.draw(toolsIssue, "cover", { id: "x" }).svg,
  );
  assert.throws(
    () => check({ ...design, patterns: { ground: "shards" } }, "tools"),
    /"shards" isn't one of the patterns allowed for "ground"/,
  );
});

test("a pattern a variant can't choose is refused with the reason", () => {
  const because = `"shard" has choice: false, so it isn't a choice for a slot; a layout or a pattern can place it directly`;
  const withArt = (more) => () =>
    make({ variants: { ...look().variants, art: { accents: 3, ...more } } });
  assert.throws(withArt({ slots: { cut: ["shard"] } }), {
    message: `variant "art": slots.cut: ${because}`,
  });
  assert.throws(withArt({ patterns: ["shards", "shard"] }), {
    message: `variant "art": variants.art.patterns: ${because}`,
  });
  // one the look has and the variant leaves out isn't one of the variant's
  assert.throws(
    withArt({ patterns: ["shards", "cells"], slots: { cut: ["spots"] } }),
    {
      message: `variant "art": slots: "cut" lists "spots", which isn't one of the variant's patterns`,
    },
  );
  // one the look doesn't have to choose isn't said to be left out by the variant
  assert.throws(withArt({ slots: { cut: ["checker"] } }), {
    message: `variant "art": slots: "cut" lists "checker", which isn't one of this generator's patterns`,
  });
  const fewer = withArt({ patterns: ["shards", "cells"] })();
  const naming = (ground) => ({
    ...artIssue.design,
    patterns: { ...artIssue.design.patterns, ground },
  });
  for (const [name, reason] of [
    ["spots", `"spots" is not one of the variant's patterns`],
    ["checker", `"checker" is not one of this generator's patterns`],
  ]) {
    const item = { ...artIssue, design: naming(name) };
    assert.throws(() => fewer.check(item.design, { variant: "art" }), {
      message: reason,
    });
    // the variant is named once, by the call
    assert.throws(() => fewer.draw(item, "cover"), {
      message: `item "art-1": its design doesn't fit variant "art": ${reason}`,
    });
    assert.deepEqual(
      fewer.changes([item], fewer).items[0].errors.map((x) => x.error),
      ["current", "new"].map(
        (side) =>
          `the ${side} look can't draw its design: in variant "art", ${reason}`,
      ),
    );
  }
});

test("a design doesn't hold its variant", () => {
  const message = `a design has "variant": "tools"; a design doesn't hold its variant: give the item "variant"`;
  const held = { ...toolsIssue.design, variant: "tools" },
    { seed, ...rest } = held;
  for (const d of [held, rest]) {
    assert.throws(() => gen.check(d, { variant: "tools" }), { message });
    assert.throws(() => alone.tools.check(d), { message });
  }
  // 0.1's name for the seed
  assert.ok(gen.check({ ...rest, variant: seed }, { variant: "tools" }));
});

test("default ids hash the variant", () => {
  const g = make({
    variants: { a: {}, b: {} },
    layouts: { cover: fill("ground") },
    userShapes: {},
    slots: { ground: ["cells"] },
    patterns: { cells: patterns.cells },
  });
  const plain = make({
    variants: undefined,
    layouts: { cover: fill("ground") },
    userShapes: {},
    slots: { ground: ["cells"] },
    patterns: { cells: patterns.cells },
  });
  const design = plain.compose([{ id: "x" }]).collection[0].design;
  const idsIn = (svg) => new Set(svg.match(/cover-[a-z0-9]+-300x400/g));
  const drawn = [
    plain.draw({ id: "x", design }, "cover").svg,
    g.draw({ id: "x", variant: "a", design }, "cover").svg,
    g.draw({ id: "x", variant: "b", design }, "cover").svg,
  ];
  const ids = drawn.map((svg) => [...idsIn(svg)]);
  assert.deepEqual(
    ids.map((x) => x.length),
    [1, 1, 1],
  );
  assert.equal(new Set(ids.flat()).size, 3);
  // a look without variants doesn't read the item's
  assert.equal(
    plain.draw({ id: "x", variant: "a", design }, "cover").svg,
    drawn[0],
  );
});

test("a pattern placed directly is checked and drawn in each variant that places it", () => {
  const placing = (name) => ({
    // no variant's slots reach these, and art doesn't list spots
    strip: panels({ slots: [{ pattern: name }, "ground"], count: { 0: 2 } }),
    cover: fill({ pattern: name, key: "wave" }),
  });
  const by = byVariant({ art: "shard" }, "spots");
  const slots = { ground: ["cells"] };
  const g = make({
    slots,
    variants: {
      ...look().variants,
      art: { ...look().variants.art, patterns: ["cells", "shards"] },
    },
    layouts: placing(by),
  });
  const design = { base: "blue", patterns: { ground: "cells" }, seed: 3 };
  for (const [variant, name, accents] of [
    ["art", "shard", ["red", "yellow", "green"]],
    ["tools", "spots", ["red", "yellow"]],
  ]) {
    const item = { id: "x", variant, design: { ...design, accents } };
    const plain = createGenerator({
      ...one(variant),
      patterns: variant === "art" ? patterns : one(variant).patterns,
      slots,
      layouts: placing(name),
      sizes: { cover: [300, 400], strip: [200, 100] },
    });
    for (const layout of ["cover", "strip"])
      assert.equal(
        g.draw(item, layout, { id: "x", size: [200, 100] }).svg,
        plain.draw(item, layout, { id: "x", size: [200, 100] }).svg,
      );
    const [region] = g.geometry(item, "cover", { size: [200, 100] }).regions;
    assert.equal(region.pattern, name);
    assert.deepEqual(region.path, ["layouts", "cover"]);
  }
  // shard needs a third accent, which only art has
  const placed = (name) =>
    make({ patterns, slots: {}, layouts: { cover: fill({ pattern: name }) } });
  assert.throws(
    () => placed("shard"),
    /^Error: variant "tools": patterns\.shard\.colour: "c" is not a colour slot here/,
  );
  assert.throws(
    () => placed(byVariant({ research: "gone" }, "spots")),
    /^Error: variant "research": layouts\.cover\.pattern: .*"?gone/,
  );
  assert.throws(
    () => placed(byVariant({ gone: "cells" }, "spots")),
    /layouts\.cover\.pattern\.values\.gone|"gone"/,
  );
  // a pattern that would draw itself through one variant's entry
  assert.throws(
    () =>
      make({
        patterns: {
          ...patterns,
          again: repeat(
            { lattice: "square", across: 2 },
            fill({ pattern: byVariant({ art: "again" }, "spots") }),
          ),
        },
        slots: {},
        layouts: { cover: fill({ pattern: "again" }) },
      }),
    /^Error: variant "art": patterns\.again.*nothing would stop it/,
  );
});

test("a cutout's duotone can be chosen by variant", () => {
  const toned = (duotone) => ({
    layouts: { cover: cutout({ content: "photo", shape: "circle", duotone }) },
    slots: {},
  });
  const g = make(
    toned(byVariant({ art: ["ink", { darkFirst: ["b", "c"] }] }, false)),
  );
  const draw = (gen_, item) =>
    gen_.draw(
      { ...item, content: { photo: "data:image/png;base64,AA==" } },
      "cover",
      {
        id: "x",
        size: [100, 100],
      },
    ).svg;
  assert.equal(
    draw(g, artIssue),
    draw(
      createGenerator({
        ...one("art"),
        ...toned(["ink", { darkFirst: ["b", "c"] }]),
      }),
      artIssue,
    ),
  );
  assert.ok(!draw(g, toolsIssue).includes("feComponentTransfer"));
  assert.throws(
    () => make(toned(byVariant({ art: false }, ["ink", "c"]))),
    /^Error: variant "tools": .*duotone.*"c" is not a colour slot/,
  );
});

test("geometry gives a chosen node's path in the look as written", () => {
  const paths = (item) =>
    gen.geometry(item, "cover").regions.map((r) => r.path.slice(2).join("."));
  assert.deepEqual(paths(artIssue), [
    "",
    "children.0.values.art",
    "children.0.values.art.children.0",
    "children.0.values.art.children.1",
    "children.0.values.art.children.2",
    "children.0.values.art.children.3",
    "children.1",
  ]);
  assert.deepEqual(paths(toolsIssue), [
    "",
    "children.0.otherwise",
    "children.1",
  ]);
  assert.deepEqual(paths(researchIssue), [
    "",
    "children.0.values.research",
    "children.1",
  ]);
});

test("reads covers every variant, and gives each; vocabulary lists them", () => {
  const { cover, tile } = gen.reads;
  const nothing = { text: {}, content: {}, params: {} };
  assert.deepEqual(cover, {
    size: [300, 400],
    text: { title: { required: true } },
    content: {},
    params: {},
    alternatives: {},
    variants: {
      art: { ...nothing, text: { title: { required: true } } },
      tools: nothing,
      research: nothing,
    },
  });
  assert.deepEqual(tile.alternatives, { plain: nothing, framed: nothing });
  assert.deepEqual(gen.vocabulary, {
    colours: Object.keys(colours),
    patterns: ["spots", "cells", "shards"],
    motifs: [],
    windows: [],
    layouts: ["cover", "mark", "tile"],
    fonts: ["display"],
    slots: { patterns: ["cut", "ground", "research"], windows: [] },
    choices: {},
    variants: NAMES,
  });
  assert.deepEqual(alone.tools.vocabulary.variants, []);
  for (const name of Object.keys(colours))
    assert.equal(gen.hex(name), colours[name]);
  assert.throws(() => gen.hex("mauve"), /"mauve" is not a colour/);
});

test("without a palette, a variant's settings are neither checked nor read, but byVariant is", () => {
  const variants = {
    art: { accents: "many", palette: { colours: ["mauve"] } },
    tools: { patterns: ["none"], rules: { x: 1 } },
    research: {},
  };
  const g = make({ palette: undefined, variants });
  const item = { id: "a", design: { seed: 5 } };
  const place = (variant, name) =>
    g.geometry({ ...item, variant }, name).regions.map((r) => r.box);
  assert.deepEqual(place("art", "mark")[1], [0, 0, 20, 50]);
  assert.deepEqual(place("tools", "mark")[1], [0, 0, 50, 50]);
  assert.throws(() => g.geometry(item, "mark"), /names no variant/);
  assert.throws(
    () => g.draw({ ...item, variant: "art" }, "mark"),
    /the look has no palette/,
  );
  assert.throws(
    () => g.colours({ seed: 5 }, { variant: "art" }),
    /the look has no palette/,
  );
  assert.throws(() => g.hex("pink"), /the look has no palette/);
  assert.deepEqual(g.check({ seed: 5 }, { variant: "art" }), { seed: 5 });
  assert.deepEqual(g.vocabulary.colours, []);
  assert.deepEqual(g.vocabulary.variants, NAMES);
  assert.throws(
    () => make({ palette: undefined, variants: { art: { fonts: {} } } }),
    /variants\.art has "fonts"/,
  );
});

test("a look with variants and the default patterns gives each those it can draw", () => {
  const g = createGenerator({
    palette: { colours },
    variants: {
      one: { accents: 1 },
      three: { accents: 3 },
      some: { patterns: ["dots"] },
    },
    motifs: ["circle"],
    layouts: { cover: fill("main") },
    sizes: { cover: [100, 100] },
  });
  const only = (accents) =>
    createGenerator({
      palette: { colours },
      accents,
      motifs: ["circle"],
      layouts: { cover: fill("main") },
    }).vocabulary.patterns;
  assert.deepEqual(
    [...g.vocabulary.patterns].sort(),
    [...new Set([...only(1), ...only(3), "dots"])].sort(),
  );
  // carpet needs more accents than one has
  const beyond = only(3).find((p) => !only(1).includes(p));
  const design = {
    base: "pink",
    accents: ["red"],
    patterns: { main: beyond },
    seed: 1,
  };
  assert.throws(() => g.check(design, { variant: "one" }), /is not one of/);
});

test("an item's variant is a string or null, kept after its id", () => {
  const items = [
    { design: toolsIssue.design, variant: "tools", id: "a" },
    { id: "b", variant: null },
  ];
  assert.equal(checkCollection(items), items);
  const lines = formatCollection(items).split("\n");
  assert.ok(lines[1].startsWith('  {"id":"a","variant":"tools","design":'));
  assert.equal(lines[2], '  {"id":"b"}');
  assert.equal(parseCollection(formatCollection(items))[0].variant, "tools");
  assert.throws(
    () => checkCollection([{ id: "a", variant: 1 }]),
    /item "a": variant must be the name of one of the look's variants, a string, not 1/,
  );
  // a look without variants composes the same designs, and keeps it
  const drafts = [{ id: "x", variant: "art" }, { id: "y" }];
  const { collection } = alone.tools.compose(drafts);
  assert.equal(collection[0].variant, "art");
  assert.deepEqual(
    collection.map((x) => x.design),
    alone.tools
      .compose([{ id: "x" }, { id: "y" }])
      .collection.map((x) => x.design),
  );
});

// a look with two variants of the same colours, and one of others, for what each choice avoids
const flat = (name) => ground(name);
const series = (variants, more = {}) =>
  createGenerator({
    palette: { colours, loud: ["pink", "red", "blue"] },
    accents: 1,
    rules: { rhythm: [0] },
    patterns: { p: flat("base"), q: flat("a"), r: flat("ink") },
    layouts: { cover: fill("main") },
    motifs: ["circle", "square", "triangle"],
    variants,
    ...more,
  });
const items = (order) =>
  [...order].map((variant, i) => ({ id: `n${i}`, variant }));
const composed = (g, list) => g.compose(list).collection;
const coloursOf = ({ design }) => [design.base, ...design.accents];

test("a series of one variant is composed as its own look composes it", () => {
  for (const name of NAMES) {
    const drafts = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ id: `i${n}` }));
    const own_ = drafts.map((item) => ({ ...item, variant: name }));
    const { collection, added } = gen.compose(own_);
    const plain = alone[name].compose(drafts).collection;
    assert.deepEqual(
      collection,
      plain.map((item, i) => ({ ...own_[i], design: item.design })),
    );
    assert.equal(added.length, 7);
    assert.deepEqual(
      gen.options(collection, "i4", { count: 4, keep: ["patterns"] }),
      alone[name].options(plain, "i4", { count: 4, keep: ["patterns"] }),
    );
  }
});

test("a mixed series is composed from each item's variant", () => {
  const order = Array.from(
    { length: 60 },
    (_, i) => NAMES[((i * i + i) % 7) % 3],
  );
  const list = composed(gen, items(order));
  const { variants } = look();
  for (const item of list) {
    const { design, variant } = item;
    for (const c of [...coloursOf(item), design.contrast])
      assert.ok(variants[variant].palette.colours.includes(c), c);
    assert.equal(design.accents.length, variant === "art" ? 3 : 2);
    // the slots its variant reaches, and no other
    assert.deepEqual(
      Object.keys(design.patterns),
      {
        art: ["cut", "ground"],
        tools: ["ground"],
        research: ["ground", "research"],
      }[variant],
    );
    assert.equal(gen.check(design, { variant }), design);
    assert.ok(gen.draw({ ...item, text: { title: "T" } }, "cover").svg);
  }
  // an item added after them changes none, and composing again gives the same
  assert.deepEqual(
    composed(gen, [...items(order), { id: "new", variant: "art" }]).slice(
      0,
      60,
    ),
    list,
  );
  assert.deepEqual(composed(gen, list), list);
  // a stored design counts for the items after it as the composed one does
  assert.deepEqual(
    composed(
      gen,
      list.map((x, i) => (i % 2 ? { id: x.id, variant: x.variant } : x)),
    ),
    list,
  );
});

test("the rhythm, the bases used and the spread are counted within the variant", () => {
  const g = series(
    { one: { rules: { rhythm: [1, 0] } }, two: { rules: { rhythm: [0] } } },
    {
      layouts: {
        cover: { a: fill("main"), b: over(solid("a"), cutout({})) },
      },
      windows: ["circle", "square", "triangle"],
    },
  );
  // two's items come between one's in no regular way
  const list = composed(
    g,
    items(
      [..."1211222121121221221112"].map((n) => (n === "1" ? "one" : "two")),
    ),
  );
  const of = (name) => list.filter((x) => x.variant === name);
  const loud = ({ design }) => ["pink", "red", "blue"].includes(design.base);
  of("one").forEach((x, i) => {
    assert.equal(loud(x), i % 2 === 0, x.id);
  });
  assert.ok(!of("two").some(loud));
  // seven quiet colours: none again before all are used
  assert.equal(
    new Set(
      of("two")
        .slice(0, 7)
        .map((x) => x.design.base),
    ).size,
    7,
  );
  for (const name of ["one", "two"])
    for (const choice of [
      (d) => d.patterns.main,
      (d) => d.windows.shape,
      (d) => d.layouts.cover,
    ]) {
      const n = {};
      for (const { design } of of(name))
        n[choice(design)] = (n[choice(design)] ?? 0) + 1;
      const counts = Object.values(n);
      assert.ok(
        Math.max(...counts) - Math.min(...counts) <= 2,
        `${name} ${JSON.stringify(n)}`,
      );
    }
});

test("a choice avoids the item before in the series and the one before in its variant", () => {
  const g = series({ one: {}, two: {} });
  // one, two, one, two…: the item before is always of the other variant
  const list = composed(
    g,
    items(Array.from({ length: 40 }, (_, i) => (i % 2 ? "two" : "one"))),
  );
  list.forEach((x, i) => {
    for (const y of [list[i - 1], list[i - 2]].filter(Boolean)) {
      assert.notEqual(x.design.patterns.main, y.design.patterns.main, x.id);
      const shared = coloursOf(y).filter((c) => x.design.accents.includes(c));
      assert.deepEqual(shared, [], x.id);
      // of each variant's seven quiet colours, the last one left in a cycle can be the neighbour's
      if (Math.floor(i / 2) % 7 < 6)
        assert.notEqual(x.design.base, y.design.base, x.id);
    }
  });
});

test("when both can't be avoided, a pattern avoids the item before in the series", () => {
  const g = series(
    { one: {}, two: {} },
    { patterns: { p: flat("base"), q: flat("a") } },
  );
  const stored = (id, variant, main) => ({
    id,
    variant,
    design: { base: "mint", accents: ["navy"], patterns: { main }, seed: 1 },
  });
  for (const [first, second] of ["pq", "qp"])
    for (let n = 0; n < 8; n++) {
      const list = [
        stored("a", "one", first),
        stored("b", "two", second),
        { id: `c${n}`, variant: "one" },
      ];
      assert.equal(composed(g, list)[2].design.patterns.main, first);
    }
});

test("accents take back the variant's last colours before the series' last", () => {
  // six colours: a base, one accent of two free of neighbours…
  const six = ["natural", "newsprint", "blush", "mint", "navy", "green"];
  const g = series(
    { one: {}, two: {} },
    {
      palette: { colours: Object.fromEntries(six.map((c) => [c, colours[c]])) },
      accents: 2,
    },
  );
  const stored = (id, variant, base, ...accents) => ({
    id,
    variant,
    design: { base, accents, patterns: { main: "p" }, seed: 1 },
  });
  for (let n = 0; n < 12; n++) {
    const [, , { design }] = composed(g, [
      stored("a", "one", "natural", "newsprint", "blush"),
      stored("b", "two", "mint", "navy", "green"),
      { id: `c${n}`, variant: "one" },
    ]);
    // every colour is a neighbour's: the accents are those of the item before in its variant, but for the base
    for (const c of design.accents)
      assert.ok(["natural", "newsprint", "blush"].includes(c), c);
  }
  // with neighboursShare, neither is avoided
  const sharing = series({
    one: { rules: { neighboursShare: true } },
    two: {},
  });
  const list = composed(
    sharing,
    items(Array.from({ length: 60 }, (_, i) => (i % 2 ? "two" : "one"))),
  );
  const shares = (variant) =>
    list.some(
      (x, i) =>
        i > 0 &&
        x.variant === variant &&
        coloursOf(list[i - 1]).some((c) => x.design.accents.includes(c)),
    );
  assert.ok(shares("one"));
  assert.ok(!shares("two"));
});

test("a base is far from the one before in the series, whatever its variant", () => {
  // the variants share no colour: two's bases are light and dark, and each follows one of one's
  const g = series({
    one: { palette: { colours: ["yellow", "navy", "green", "mint"] } },
    two: {
      palette: {
        colours: ["natural", "newsprint", "blush", "pink", "red", "blue"],
        loud: [],
      },
    },
  });
  const after = (base) =>
    Array.from(
      { length: 30 },
      (_, n) =>
        composed(g, [
          {
            id: "a",
            variant: "one",
            design: {
              base,
              accents: ["green"],
              patterns: { main: "p" },
              seed: 1,
            },
          },
          { id: `b${n}`, variant: "two" },
        ])[1].design.base,
    );
  // one of the three furthest
  assert.deepEqual([...new Set(after("navy"))].sort(), [
    "blush",
    "natural",
    "newsprint",
  ]);
  assert.ok(after("yellow").includes("blue"));
  assert.ok(!after("yellow").includes("natural"));
});

test("a base isn't that of the item before in its variant while another is free", () => {
  // two loud colours, every base loud: the cycle starts again at the third
  const g = series(
    { one: { rules: { rhythm: [1] } }, two: {} },
    { palette: { colours, loud: ["pink", "red"] } },
  );
  const list = composed(
    g,
    items(Array.from({ length: 60 }, (_, i) => (i % 2 ? "two" : "one"))),
  );
  const ones = list.filter((x) => x.variant === "one");
  ones.slice(1).forEach((x, i) => {
    assert.notEqual(x.design.base, ones[i].design.base);
  });
});

test("compose, options and choose need a variant the look has", () => {
  const draft = { id: "new-post" };
  const none = `item "new-post" names no variant, and the look has no defaultVariant; ${LIST}`;
  assert.throws(() => gen.compose([toolsIssue, draft]), { message: none });
  assert.throws(() => gen.options([toolsIssue], "new-post"), { message: none });
  assert.throws(() => gen.choose([], "new-post", toolsIssue.design), {
    message: none,
  });
  assert.throws(() => gen.compose([{ ...draft, variant: "gone" }]), {
    message: `item "new-post" names the variant "gone", which the look doesn't have; ${LIST}`,
  });
  const byDefault = make({ defaultVariant: "tools" });
  const [made] = byDefault.compose([draft]).collection;
  assert.deepEqual(Object.keys(made), ["id", "design"]);
  assert.deepEqual(
    made.design,
    gen.compose([{ ...draft, variant: "tools" }]).collection[0].design,
  );
  // a stored design that doesn't fit its item's variant
  assert.throws(
    () => gen.compose([{ ...artIssue, variant: "tools" }]),
    /^Error: item "art-1": its design doesn't fit variant "tools": /,
  );
});

test("options and choose take a new item's variant", () => {
  const list = [artIssue, toolsIssue];
  const [design] = gen.options(list, "new", { variant: "research", at: 1 });
  assert.equal(gen.check(design, { variant: "research" }), design);
  const chosen = gen.choose(list, "new", design, {
    variant: "research",
    at: 1,
  });
  assert.deepEqual(chosen, [
    artIssue,
    { id: "new", variant: "research", design },
    toolsIssue,
  ]);
  assert.deepEqual(Object.keys(chosen[1]), ["id", "variant", "design"]);
  // the item in the collection uses its own, and refuses another
  const [mine] = gen.options(list, "art-1");
  assert.equal(mine.accents.length, 3);
  assert.equal(gen.choose(list, "art-1", mine)[0].variant, "art");
  for (const [call, f] of [
    ["options", () => gen.options(list, "art-1", { variant: "art" })],
    ["choose", () => gen.choose(list, "art-1", mine, { variant: "art" })],
  ])
    assert.throws(f, {
      message: `${call}: item "art-1" is in the collection, where it names its own variant; variant is for a new item only`,
    });
  assert.throws(
    () => gen.choose(list, "new", artIssue.design, { variant: "tools" }),
    /^Error: choose: the design for item "new" doesn't fit variant "tools": /,
  );
  assert.throws(
    () => gen.options(list, "new", { variant: 3 }),
    /^Error: options: variant, the variant of the new item "new", must be a string; got 3/,
  );
  // a look without variants stores it and doesn't read it
  const { tools } = alone;
  assert.deepEqual(
    tools.options([], "new", { variant: "any" }),
    tools.options([], "new"),
  );
  assert.equal(
    tools.choose([], "new", toolsIssue.design, { variant: "any" })[0].variant,
    "any",
  );
});

test("a pattern stored for a slot the variant doesn't reach is kept, and not counted", () => {
  const extra = {
    ...toolsIssue,
    design: {
      ...toolsIssue.design,
      patterns: {
        ...toolsIssue.design.patterns,
        research: "cells",
        cut: "gone",
      },
    },
  };
  const next = [
    { id: "x", variant: "research" },
    { id: "y", variant: "tools" },
  ];
  const list = composed(gen, [extra, ...next]);
  assert.equal(list[0], extra);
  assert.deepEqual(
    list.slice(1),
    composed(gen, [toolsIssue, ...next]).slice(1),
  );
});

test("without a palette, layout choices are balanced within the variant", () => {
  const g = createGenerator({
    layouts: {
      cover: { a: solid("base"), b: solid("base"), c: solid("base") },
    },
    variants: { one: {}, two: {} },
  });
  const list = composed(g, items(["one", "two", "one", "two", "one", "two"]));
  for (const name of ["one", "two"])
    assert.equal(
      new Set(
        list
          .filter((x) => x.variant === name)
          .map((x) => x.design.layouts.cover),
      ).size,
      3,
    );
});

test("a fixed design names its variant, whatever the item's", () => {
  const { design } = artIssue;
  const layouts = {
    ...look().layouts,
    strip: over(
      solid(byVariant({ art: "c" }, "a")),
      byVariant(
        { art: fill("cut"), research: text({ field: "title" }) },
        solid("b"),
      ),
    ),
  };
  const sizes = { ...look().sizes, strip: [200, 50] };
  const g = make({
    layouts,
    sizes,
    fixed: { strip: { variant: "art", design } },
  });
  const plain = createGenerator({
    ...one("art"),
    layouts: { strip: over(solid("c"), fill("cut")) },
    sizes: { strip: [200, 50] },
    fixed: { strip: design },
  });
  const drawn = g.draw(artIssue, "strip").svg;
  assert.equal(
    g.draw(artIssue, "strip", { id: "x" }).svg,
    plain.draw(artIssue, "strip", { id: "x" }).svg,
  );
  // on every item, ids included: of another variant, a draft, and one that names none
  for (const item of [toolsIssue, { id: "d", variant: "tools" }, { id: "n" }]) {
    assert.equal(g.draw(item, "strip").svg, drawn);
    assert.deepEqual(
      g.geometry(item, "strip").regions,
      g.geometry(artIssue, "strip").regions,
    );
  }
  assert.throws(() => g.draw({ id: "n" }, "cover"), /names no variant/);
  // it reads nothing of any item, and its slots and the other layouts are as without it
  assert.deepEqual(g.reads.strip, {
    size: [200, 50],
    text: {},
    content: {},
    params: {},
    alternatives: {},
    variants: Object.fromEntries(
      NAMES.map((name) => [name, { text: {}, content: {}, params: {} }]),
    ),
  });
  assert.deepEqual(g.reads.cover, gen.reads.cover);
  assert.deepEqual(g.vocabulary.layouts, ["cover", "mark", "tile", "strip"]);
  const drafts = NAMES.map((variant) => ({ id: variant, variant }));
  assert.deepEqual(g.compose(drafts), gen.compose(drafts));
  // a plain design takes defaultVariant
  const other = make({
    layouts,
    sizes,
    defaultVariant: "tools",
    fixed: { strip: toolsIssue.design },
  });
  assert.equal(
    other.draw({ id: "n", variant: "art" }, "strip", { id: "x" }).svg,
    createGenerator({
      ...one("tools"),
      layouts: { strip: over(solid("a"), solid("b")) },
      sizes: { strip: [200, 50] },
      fixed: { strip: toolsIssue.design },
    }).draw({ id: "n" }, "strip", { id: "x" }).svg,
  );
  // a look whose every layout is fixed
  assert.ok(
    make({
      slots: {},
      layouts: { mark: look().layouts.mark },
      sizes: {},
      fixed: { mark: { variant: "tools", design: { ...toolsIssue.design } } },
    }).draw({ id: "n" }, "mark", { size: [10, 10] }).svg,
  );
  for (const [fixed, message] of [
    [
      design,
      `fixed.strip names no variant, and the look has no defaultVariant; ${LIST}`,
    ],
    [
      { design },
      `fixed.strip names no variant, and the look has no defaultVariant; ${LIST}`,
    ],
    [
      { variant: "gone", design },
      `fixed.strip names the variant "gone", which the look doesn't have; ${LIST}`,
    ],
    [
      { ...design, variant: "art" },
      "fixed.strip names a variant, so it must be { variant, design }",
    ],
    [
      { variant: "art", design, x: 1 },
      'fixed.strip has "x"; it has variant and design',
    ],
    [{ variant: "art", design: null }, "fixed.strip.design must be a design"],
  ])
    assert.throws(() => make({ layouts, sizes, fixed: { strip: fixed } }), {
      message,
    });
  assert.throws(
    () =>
      make({ layouts, sizes, fixed: { strip: { variant: "tools", design } } }),
    /^Error: variant "tools": fixed\.strip\.design: a design needs exactly 2 accents/,
  );
  assert.throws(
    () =>
      make({
        layouts,
        sizes,
        fixed: {
          strip: { variant: "research", design: { ...researchIssue.design } },
        },
      }),
    /^Error: variant "research": .*reads nothing of the item/,
  );
});

test("problems are those of the item's variant, and its variant's own", () => {
  const { text: _, ...bare } = artIssue;
  assert.deepEqual(gen.problems(bare), [
    {
      item: "art-1",
      layout: "cover",
      kind: "text",
      field: "title",
      problem: "missing",
    },
  ]);
  assert.deepEqual(gen.problems(toolsIssue), [
    { item: "tools-1", kind: "text", field: "title", problem: "unread" },
  ]);
  const of = (item) => ({ item: item.id, kind: "variant", field: "variant" });
  assert.deepEqual(gen.problems(unnamed), [
    { ...of(unnamed), problem: "missing" },
  ]);
  assert.deepEqual(gen.problems({ ...toolsIssue, variant: "gone" }), [
    { ...of(toolsIssue), value: "gone", problem: "unmatched" },
  ]);
  assert.deepEqual(
    make({ defaultVariant: "tools" }).problems(unnamed),
    gen.problems(toolsIssue),
  );
  assert.throws(
    () => gen.problems({ ...artIssue, variant: "tools" }),
    /^Error: item "art-1": its design doesn't fit variant "tools": /,
  );
  // a look without variants reads none
  assert.deepEqual(alone.art.problems(artIssue), [
    { ...of(artIssue), problem: "unread" },
  ]);
  assert.deepEqual(alone.art.problems({ ...artIssue, variant: null }), []);
});

// the fixture's built shape, its table naming no tools, for looks without that variant
const untooled = {
  drop: {
    parts: [
      {
        shape: byVariant({ art: "circle", research: "diamond" }, "square"),
        rotate: range(0, 90),
      },
    ],
  },
};

test("changes compares each item in its variant", () => {
  const collection = [artIssue, toolsIssue, researchIssue];
  const ids = (result) => result.items.map((x) => [x.id, x.layouts]);
  const problemsOf = (g) =>
    collection.filter((x) => g.problems(x).length).map((x) => [x.id, []]);
  // unread titles are listed as problems, and nothing else
  assert.deepEqual(ids(gen.changes(collection, make())), problemsOf(gen));
  // another ink in one variant
  const { variants } = look();
  const inked = make({
    variants: {
      ...variants,
      tools: { palette: { ...variants.tools.palette, ink: "#000000" } },
    },
  });
  const changed = gen.changes(collection, inked);
  assert.deepEqual(changed.items.find((x) => x.id === "tools-1").layouts, [
    "cover",
  ]);
  assert.ok(
    changed.items.every((x) => x.id === "tools-1" || !x.layouts.length),
  );
  // a variant renamed, and an item moved to a variant its design doesn't fit
  const { tools, ...others } = variants;
  const renamed = make({
    userShapes: untooled,
    variants: { ...others, kit: tools },
  });
  const entry = gen
    .changes(collection, renamed)
    .items.find((x) => x.id === "tools-1");
  assert.deepEqual(entry.layouts, []);
  assert.deepEqual(entry.errors, [
    {
      error:
        'the new look can\'t draw its design: item "tools-1" names the variant "tools", which the look doesn\'t have; the variants are art, research, kit',
    },
  ]);
  assert.deepEqual(entry.problems, [
    {
      item: "tools-1",
      kind: "variant",
      field: "variant",
      value: "tools",
      problem: "unmatched",
    },
  ]);
  const moved = gen.changes([{ ...artIssue, variant: "tools" }], gen).items[0];
  // each look's error names the variant
  const because = `can't draw its design: in variant "tools", a design needs exactly 2 accents; this one has 3`;
  assert.deepEqual(moved.errors, [
    { error: `the current look ${because}` },
    { error: `the new look ${because}` },
  ]);
  // the variant an item is in by default is named too
  const byDefault = make({ defaultVariant: "tools" }),
    { variant: _variant, ...inDefault } = artIssue;
  assert.deepEqual(
    byDefault.changes([inDefault], byDefault).items[0].errors,
    moved.errors,
  );
  assert.deepEqual(
    gen
      .changesSince([{ ...artIssue, variant: "tools" }], gen)
      .items[0].errors.map((x) => x.error),
    [`the previous version ${because}`, `this version ${because}`],
  );
  // from a look without variants to one with them: only what the look adds is listed
  const from = alone.tools.changes([toolsIssue], gen);
  assert.deepEqual(
    from.items.map((x) => [x.layouts, x.errors]),
    [[[], []]],
  );
  // a fixed layout of both looks is compared once
  const fixing = (more) =>
    make({
      fixed: { mark: { variant: "tools", design: toolsIssue.design } },
      ...more,
    });
  const once = fixing().changes(
    collection,
    fixing({
      variants: {
        ...variants,
        tools: { palette: { ...variants.tools.palette } },
        art: { ...variants.art },
      },
    }),
  );
  assert.deepEqual(once.fixed, { layouts: [], errors: [], unsized: [] });
  const other = make({
    fixed: { mark: { variant: "art", design: artIssue.design } },
  });
  assert.deepEqual(fixing().changes(collection, other).fixed.layouts, ["mark"]);
  assert.ok(
    !fixing()
      .changes(collection, other)
      .items.some((x) => x.layouts.length),
  );
});

test("changesSince gives a version without variants the items without theirs", () => {
  // as moquette 0.4: no variants in the vocabulary, and an item's variant refused
  const { vocabulary, draw, geometry, check, choose } = alone.tools;
  const { variants: _, ...words } = vocabulary;
  const strict =
    (f) =>
    (item, ...rest) => {
      if (Object.hasOwn(item, "variant"))
        throw new Error('item has an unknown key "variant"');
      return f(item, ...rest);
    };
  const previous = {
    vocabulary: words,
    draw: strict(draw),
    geometry: strict(geometry),
    check,
    choose,
  };
  assert.deepEqual(gen.changesSince([toolsIssue], previous).items, []);
  assert.deepEqual(alone.tools.changesSince([toolsIssue], previous).items, []);
  // and one with variants, theirs
  assert.deepEqual(
    gen.changesSince([artIssue, toolsIssue, researchIssue], { ...make() })
      .items,
    [],
  );
});

test("refit renews a design that doesn't fit its item's variant", () => {
  const collection = [artIssue, toolsIssue, researchIssue, issues.tools[1]];
  assert.deepEqual(gen.refit(collection), { collection, renewed: [] });
  // an item moved to another variant: what it accepts is kept
  const moved = collection.map((x) =>
    x.id === "tools-1" ? { ...x, variant: "art" } : x,
  );
  const { collection: fitted, renewed } = gen.refit(moved);
  assert.deepEqual(renewed, ["tools-1"]);
  const { design } = fitted[1];
  assert.equal(gen.check(design, { variant: "art" }), design);
  assert.equal(fitted[1].variant, "art");
  assert.equal(design.seed, toolsIssue.design.seed);
  assert.equal(design.accents.length, 3);
  const artColours = look().variants.art.palette.colours;
  if (artColours.includes(toolsIssue.design.base))
    assert.equal(design.base, toolsIssue.design.base);
  assert.equal(design.patterns.ground, toolsIssue.design.patterns.ground);
  assert.deepEqual(
    [fitted[0], ...fitted.slice(2)],
    [moved[0], ...moved.slice(2)],
  );
  assert.deepEqual(gen.refit(moved), { collection: fitted, renewed });
  // a design that still fits stays
  const both = make({
    variants: { ...look().variants, kit: look().variants.tools },
  });
  const kept = [{ ...toolsIssue, variant: "kit" }];
  assert.deepEqual(both.refit(kept), { collection: kept, renewed: [] });
  // a removed variant: every item of it is named, a draft included
  const { tools: _, ...others } = look().variants;
  const without = make({ userShapes: untooled, variants: others });
  assert.throws(() => without.refit([...collection, { id: "d" }]), {
    message: `refit: 3 items name no variant the look has; give each one first:
  item "tools-1" names the variant "tools", which the look doesn't have; the variants are art, research
  item "tools-2" names the variant "tools", which the look doesn't have; the variants are art, research
  item "d" names no variant, and the look has no defaultVariant; the variants are art, research`,
  });
});

test("a later change to the look doesn't reach the generator", () => {
  const l = look();
  const g = createGenerator(l);
  const before = g.draw(artIssue, "cover").svg;
  l.variants.art.palette.ink = "#ffffff";
  l.palette.fixed.paper = "#000000";
  l.palette.colours.pink = "#000000";
  l.layouts.cover.children.length = 0;
  assert.equal(g.draw(artIssue, "cover").svg, before);
});
