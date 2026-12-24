import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createGenerator,
  loadFont,
  over,
  split,
  solid,
  fill,
  cutout,
  text,
  box,
  param,
  pick,
  layers,
  ground,
  shape,
  ref,
} from "../src/index.js";
import { listed as result } from "./listed.js";
import { accentRoles } from "./look-roles.js";

// what layouts read from an item: gen.reads, draw's missing fields and placeholders, gen.problems, and changes
const font = loadFont(
  readFileSync(
    new URL("../examples/fonts/ArchivoBlack-Regular.ttf", import.meta.url),
  ),
);
const palette = {
  colours: {
    cream: "#f4f1ea",
    navy: "#1d2a6b",
    red: "#d7261e",
    yellow: "#f5c518",
    teal: "#0fa3a3",
    black: "#161616",
  },
};
const inks = { ink: "#161616" };
// a card: the title, an optional subtitle and a photo shown only when params.photo is true; a profile: a headshot with no
// pattern to draw without it; a programme with two alternatives that read different fields; a band whose pattern reads
// a param in one of the slot's patterns
const look = (layouts) => ({
  palette,
  roles: accentRoles(3, inks),
  fonts: { display: font },
  windows: ["circle"],
  patterns: {
    dots: true,
    stripes: true,
    sized: layers(
      ground("base"),
      shape("circle", { colour: "a", size: param("dot", 0.5) }),
    ),
    framed: layers(ground("a"), ref("sized", { depth: 1 })),
  },
  slots: { band: ["framed"], primary: ["dots", "stripes"] },
  layouts,
  sizes: { card: [300, 200] },
});
const layouts = {
  card: over(
    fill("primary"),
    {
      ...cutout({ content: "photo", size: 0.5 }, fill("primary")),
      when: param("photo", false),
    },
    box({ at: [0, 0.6], size: [1, 0.2] }, text({ field: "title" })),
    box(
      { at: [0, 0.8], size: [1, 0.2] },
      text({ field: "subtitle", optional: true }),
    ),
  ),
  profile: over(
    solid("base"),
    cutout({ shape: "circle", content: "headshot", size: 0.8 }),
  ),
  programme: {
    short: text({ field: "title" }),
    long: split("y", [
      [0.5, text({ field: "title" })],
      ["*", text({ field: "notes" })],
    ]),
  },
  band: fill("band"),
};
const gen = createGenerator(look(layouts));
const [{ design }] = gen.compose([{ id: "x" }]).collection;
const short = { ...design, layouts: { programme: "short" } },
  long = { ...design, layouts: { programme: "long" } };
const S = [100, 100];

test("reads states what each layout reads, in the look's order, and whether it is required", () => {
  assert.deepEqual(gen.reads.card, {
    size: [300, 200],
    text: { title: { required: true }, subtitle: { required: false } },
    content: { photo: { required: false } },
    params: { photo: { required: false, default: false } },
    alternatives: {},
    variants: {},
  });
  assert.deepEqual(gen.reads.profile, {
    size: null,
    text: {},
    content: { headshot: { required: true } },
    params: {},
    alternatives: {},
    variants: {},
  });
  // the layout as a whole is every alternative's reads; a field is required if any alternative requires it
  assert.deepEqual(gen.reads.programme, {
    size: null,
    text: { title: { required: true }, notes: { required: true } },
    content: {},
    params: {},
    alternatives: {
      short: { text: { title: { required: true } }, content: {}, params: {} },
      long: {
        text: { title: { required: true }, notes: { required: true } },
        content: {},
        params: {},
      },
    },
    variants: {},
  });
  // a param in a pattern the slot can choose, drawn through ref
  assert.deepEqual(gen.reads.band.params, {
    dot: { required: false, default: 0.5 },
  });
  assert.ok(Object.isFrozen(gen.reads.card.text.title));
  // a param read once without otherwise is required; a default only when every read gives the same constant
  const g = createGenerator({
    palette,
    roles: accentRoles(3, inks),
    layouts: {
      l: split("y", [
        [param("a", 0.5), solid("base")],
        [param("a"), solid("a")],
        [param("b", 0.2), solid("b")],
        [param("b", 0.3), solid("c")],
        [param("c", pick(0.1, 0.2)), solid("base")],
        [param("d", param("e")), solid("base")],
      ]),
    },
  });
  assert.deepEqual(g.reads.l.params, {
    a: { required: true },
    b: { required: false },
    c: { required: false },
    d: { required: false },
    e: { required: true },
  });
});

test("optional and content are checked when the generator is made", () => {
  assert.throws(
    () => createGenerator(look({ l: text({ field: "t", optional: 1 }) })),
    /layouts\.l\.optional: must be true or false/,
  );
  assert.throws(
    () =>
      createGenerator(look({ l: cutout({ shape: "circle", content: "" }) })),
    /layouts\.l\.content: must be a name/,
  );
  assert.throws(
    () =>
      createGenerator(
        look({ l: cutout({ shape: "circle", content: param("p") }) }),
      ),
    /layouts\.l\.content: must be a name/,
  );
  assert.throws(
    () => createGenerator(look({ l: fill("primary", { content: "x" }) })),
    /layout node "fill" has no option "content"/,
  );
});

test("draw refuses an item missing a required field, naming the item, the layout and every field", () => {
  const item = { id: "post", design };
  assert.throws(
    () => gen.draw(item, "card"),
    (e) => {
      assert.equal(e.message, 'item "post": layout "card" needs text "title"');
      assert.deepEqual(e.problems, [
        {
          item: "post",
          layout: "card",
          kind: "text",
          field: "title",
          problem: "missing",
        },
      ]);
      return true;
    },
  );
  assert.throws(
    () => gen.draw(item, "profile", { size: S }),
    /^Error: item "post": layout "profile" needs content "headshot"$/,
  );
  // the alternative the design draws is named; another alternative's fields aren't needed
  assert.throws(
    () =>
      gen.draw({ ...item, design: long }, "programme", {
        size: S,
        text: { title: "T" },
      }),
    /^Error: item "post": layout "programme" \(alternative "long"\) needs text "notes"$/,
  );
  assert.ok(
    gen.draw({ ...item, design: short }, "programme", {
      size: S,
      text: { title: "T" },
    }).svg,
  );
  // "" is missing; null in the options hides a field of the item
  assert.throws(
    () => gen.draw({ ...item, text: { title: "" } }, "card"),
    /needs text "title"/,
  );
  assert.throws(
    () =>
      gen.draw({ ...item, text: { title: "T" } }, "card", {
        text: { title: null },
      }),
    /needs text "title"/,
  );
  assert.throws(
    () =>
      gen.draw({ ...item, content: { headshot: "/h.jpg" } }, "profile", {
        size: S,
        content: { headshot: null },
      }),
    /needs content "headshot"/,
  );
  // given by the options alone is given
  assert.match(
    gen.draw(item, "profile", { size: S, content: { headshot: "/h.jpg" } }).svg,
    /<image href="\/h\.jpg"/,
  );
  // missing optional fields: text draws nothing, an image its child's pattern
  const titled = { ...item, text: { title: "T" } };
  assert.equal(
    gen.draw(titled, "card", { id: "c" }).svg,
    gen.draw({ ...titled, text: { title: "T", subtitle: "" } }, "card", {
      id: "c",
    }).svg,
  );
  assert.doesNotMatch(
    gen.draw(titled, "card", { params: { photo: true } }).svg,
    /<image/,
  );
});

test("a param is needed where the design reaches it: every read in a reached node counts, a node whose when is false doesn't", () => {
  const g = createGenerator(
    look({
      picked: split("y", [
        [pick(0.3, param("u")), solid("a")],
        ["*", solid("base")],
      ]),
      hidden: over(solid("base"), {
        ...split("y", [
          [param("deep"), solid("b")],
          ["*", solid("base")],
        ]),
        when: param("show", false),
      }),
    }),
  );
  // whichever value pick takes for a design, u is needed
  for (const { design: d } of g.compose(
    Array.from({ length: 12 }, (_, i) => ({ id: `i${i}` })),
  ).collection)
    assert.throws(
      () => g.draw({ id: "x", design: d }, "picked", { size: S }),
      /needs params "u"/,
    );
  assert.ok(
    g.draw({ id: "x", design, params: { u: 0.4 } }, "picked", { size: S }),
  );
  // deep is read only when show is true; null in the options removes a param, which then takes its default
  assert.ok(g.draw({ id: "x", design }, "hidden", { size: S }));
  assert.throws(
    () =>
      g.draw({ id: "x", design, params: { show: true } }, "hidden", {
        size: S,
      }),
    /needs params "deep"/,
  );
  assert.ok(
    g.draw({ id: "x", design, params: { show: true } }, "hidden", {
      size: S,
      params: { show: null },
    }),
  );
  // a param in a pattern is needed only by the designs that chose that pattern for the slot
  const patterned = createGenerator({
    palette,
    roles: accentRoles(3, inks),
    patterns: {
      dots: true,
      needy: layers(
        ground("base"),
        shape("circle", { colour: "a", size: param("dot") }),
      ),
    },
    layouts: { band: fill("band") },
  });
  assert.deepEqual(patterned.reads.band.params, { dot: { required: true } });
  const { windows: _, ...plain } = design;
  const chose = (p) => ({ ...plain, patterns: { band: p } });
  assert.deepEqual(patterned.problems({ id: "x", design: chose("dots") }), []);
  assert.deepEqual(patterned.problems({ id: "x", design: chose("needy") }), [
    {
      item: "x",
      layout: "band",
      kind: "params",
      field: "dot",
      problem: "missing",
    },
  ]);
});

test("with placeholders, draw draws missing text as its field's name and a missing image as its cutout's outline, and returns what was missing", () => {
  const item = { id: "post", design };
  const drawn = gen.draw(item, "card", { placeholders: true, id: "p" });
  assert.equal(
    drawn.svg,
    gen.draw({ ...item, text: { title: "title" } }, "card", { id: "p" }).svg,
  );
  assert.deepEqual(drawn.problems, [
    {
      item: "post",
      layout: "card",
      kind: "text",
      field: "title",
      problem: "missing",
    },
  ]);
  const outline = gen.draw(item, "profile", { size: S, placeholders: true });
  assert.match(
    outline.svg,
    /<path d="[^"]+" fill="none" stroke="#161616" stroke-width="2"\/>/,
  );
  assert.doesNotMatch(outline.svg, /<image/);
  assert.deepEqual(
    outline.problems.map((p) => p.field),
    ["headshot"],
  );
  // nothing missing: no problems, and the same drawing as without placeholders
  const whole = { ...item, text: { title: "T" } };
  assert.deepEqual(
    gen.draw(whole, "card", { placeholders: true }),
    gen.draw(whole, "card"),
  );
  // a missing required param has no neutral value
  const g = createGenerator(
    look({
      l: split("y", [
        [param("u"), solid("a")],
        ["*", solid("base")],
      ]),
    }),
  );
  assert.throws(
    () => g.draw(item, "l", { size: S, placeholders: true }),
    (e) => /needs params "u"/.test(e.message) && e.problems.length === 1,
  );
});

test("problems lists an item's missing fields layout by layout, and the fields no layout reads", () => {
  const item = {
    id: "post",
    text: { title: "T", subtitel: "S" },
    content: { photo: "/p.jpg" },
    params: { size: 2 },
    data: { anything: true },
    design: long,
  };
  assert.deepEqual(gen.problems(item), [
    {
      item: "post",
      layout: "profile",
      kind: "content",
      field: "headshot",
      problem: "missing",
    },
    {
      item: "post",
      layout: "programme",
      alternative: "long",
      kind: "text",
      field: "notes",
      problem: "missing",
    },
    { item: "post", kind: "text", field: "subtitel", problem: "unread" },
    { item: "post", kind: "params", field: "size", problem: "unread" },
  ]);
  // with the short alternative, notes isn't needed
  assert.deepEqual(
    gen.problems({ ...item, design: short }).map((p) => p.field),
    ["headshot", "subtitel", "size"],
  );
  // a draft is checked against each layout's reads as a whole
  const { design: _, ...draft } = item;
  assert.deepEqual(
    gen.problems(draft).filter((p) => p.problem === "missing"),
    [
      {
        item: "post",
        layout: "profile",
        kind: "content",
        field: "headshot",
        problem: "missing",
      },
      {
        item: "post",
        layout: "programme",
        kind: "text",
        field: "notes",
        problem: "missing",
      },
    ],
  );
  assert.throws(
    () => gen.problems({ id: "bad", design: { ...design, base: "nope" } }),
    /item "bad": its design doesn't fit this generator/,
  );
});

test("changes lists an item with problems against the new look, even when its drawings are equal", () => {
  const item = {
    id: "post",
    text: { title: "T", subtitle: "S" },
    content: { headshot: "/h.jpg" },
    design: short,
  };
  const unsized = ["profile", "programme", "band"];
  assert.deepEqual(
    gen.changes([item], gen),
    result([{ id: "post", unsized, problems: [] }]),
  );
  // a misspelt field: the drawings are equal, and the item is listed for its problem
  const misspelt = { ...item, text: { ...item.text, titel: "T" } };
  assert.deepEqual(
    gen.changes([misspelt], gen, { sizes: { profile: [[50, 50]] } }),
    result([
      {
        id: "post",
        unsized: ["programme", "band"],
        problems: [
          { item: "post", kind: "text", field: "titel", problem: "unread" },
        ],
      },
    ]),
  );
  // the new look no longer reads the subtitle: the card is drawn without it, and the stale field is reported
  const dropped = createGenerator(
    look({
      ...layouts,
      card: over(
        fill("primary"),
        {
          ...cutout({ content: "photo", size: 0.5 }, fill("primary")),
          when: param("photo", false),
        },
        box({ at: [0, 0.6], size: [1, 0.2] }, text({ field: "title" })),
      ),
    }),
  );
  assert.deepEqual(
    gen.changes([item], dropped),
    result([
      {
        id: "post",
        layouts: ["card"],
        unsized,
        problems: [
          { item: "post", kind: "text", field: "subtitle", problem: "unread" },
        ],
      },
    ]),
  );
  // a new look whose card needs a field the item lacks: drawn with placeholders, and the field reported
  const needs = createGenerator(
    look({
      ...layouts,
      card: over(
        fill("primary"),
        text({ field: "title" }),
        text({ field: "kicker" }),
      ),
    }),
  );
  const [found] = gen.changes([item], needs).items;
  assert.deepEqual(found.layouts, ["card"]);
  assert.deepEqual(found.problems, [
    {
      item: "post",
      layout: "card",
      kind: "text",
      field: "kicker",
      problem: "missing",
    },
    { item: "post", kind: "text", field: "subtitle", problem: "unread" },
  ]);
});
