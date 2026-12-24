import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createGenerator,
  cutout,
  edge,
  fill,
  ground,
  over,
  solid,
} from "../src/index.js";
import { composeSeeds } from "../src/generator.js";
import { accentRoles, formerDesign } from "./look-roles.js";

// A design's colours by role, `colours`, and as designs were stored before: base, accents and contrast
const example = (name) => {
  const read = (file) =>
    JSON.parse(
      readFileSync(new URL(`../examples/${file}`, import.meta.url), "utf8"),
    );
  const { fonts: _, ...look } = read(`${name}.json`);
  return { look, items: read(`${name}.collection.json`) };
};
const palette = {
  colours: {
    navy: "#1d2f5a",
    red: "#d23c2a",
    ochre: "#d9a227",
    teal: "#1f6f78",
    sage: "#9db39a",
    rose: "#e7a4a0",
  },
};
const inks = { ink: "#141414" };
const look = {
  palette,
  roles: accentRoles(2, inks),
  patterns: { flat: ground("a") },
  layouts: {
    card: over(
      solid("base"),
      edge(),
      cutout({ shape: "circle" }, fill("trim")),
    ),
    trim: fill("trim"),
  },
  sizes: { card: [30, 40], trim: [40, 10] },
};
const old = {
  base: "navy",
  accents: ["red", "ochre"],
  contrast: "sage",
  patterns: { trim: "flat" },
  seed: 7,
};
/** a design with its colours by role */
const byRole = ({ base, accents, contrast, ...rest }) => ({
  colours: {
    base,
    ...Object.fromEntries(accents.map((c, i) => ["abc"[i], c])),
    ...(contrast != null && { contrast }),
  },
  ...rest,
});
const drawings = (gen, item) =>
  gen.vocabulary.layouts.map((name) => gen.draw(item, name).svg);

test("a design gives the same drawings, ids and colours with its colours in either form", () => {
  const gen = createGenerator(look);
  const { contrast: _, ...without } = old;
  for (const design of [old, without]) {
    const item = { id: "x", design },
      next = { id: "x", design: byRole(design) };
    assert.equal(gen.check(next.design), next.design);
    assert.deepEqual(drawings(gen, next), drawings(gen, item));
    assert.deepEqual(gen.colours(next.design), gen.colours(design));
    assert.equal(
      gen.textColour(next.design, { on: "base" }),
      gen.textColour(design, { on: "base" }),
    );
    assert.deepEqual(gen.geometry(next, "card"), gen.geometry(item, "card"));
    assert.deepEqual(gen.problems(next), gen.problems(item));
  }
});

test("the examples' stored designs draw the same by role", () => {
  for (const name of ["records", "socials"]) {
    const { look, items } = example(name);
    const { palette, roles, patterns, motifs, windows, slots } = look;
    const gen = createGenerator({
      palette,
      roles,
      patterns,
      motifs,
      windows,
      slots,
      userShapes: look.userShapes,
      layouts: { strip: fill(Object.keys(items[0].design.patterns)[0]) },
      sizes: { strip: [300, 60] },
    });
    for (const { id, design } of items)
      assert.deepEqual(
        drawings(gen, { id, design: byRole(design) }),
        drawings(gen, { id, design }),
      );
  }
});

test("ids hash colours as they are stored, a role the look lacks included", () => {
  const gen = createGenerator(look);
  const idOf = (design) =>
    /<clipPath id="([^"]+)"/.exec(gen.draw({ id: "x", design }, "card").svg)[1];
  const { colours, ...rest } = byRole(old),
    ids = [
      colours,
      { ...colours, sheet: "teal" },
      { ...colours, sheet: "rose" },
    ].map((colours) => idOf({ colours, ...rest }));
  assert.equal(ids[0], idOf(old));
  assert.equal(new Set(ids).size, 3);
  // the order the roles are written in makes no difference
  const turned = Object.fromEntries(Object.entries(colours).reverse());
  assert.equal(idOf({ colours: turned, ...rest }), ids[0]);
});

test("a series is composed, and options and refit answer, alike after either form", () => {
  const gen = createGenerator(look);
  const { collection } = gen.compose(
    Array.from({ length: 8 }, (_, i) => ({ id: `i${i}` })),
  );
  const next = collection.map((item) => ({
    ...item,
    design: formerDesign(item.design),
  }));
  const draft = { id: "new" };
  assert.deepEqual(
    gen.compose([...next, draft]).collection.at(-1),
    gen.compose([...collection, draft]).collection.at(-1),
  );
  assert.equal(gen.compose([...next, draft]).collection[0], next[0]);
  for (const keep of [[], ["colours"], ["patterns"]])
    assert.deepEqual(
      gen.options(next, "i4", { keep }),
      gen.options(collection, "i4", { keep }),
    );
  assert.deepEqual(gen.choose(collection, "i2", next[2].design)[2], next[2]);
  assert.deepEqual(gen.refit(next), { collection: next, renewed: [] });
  assert.deepEqual(gen.changes(next, gen), {
    fixed: { layouts: [], errors: [], unsized: [] },
    items: [],
  });

  // a look without one of the colours renews the designs that hold it, alike
  const { navy: _, ...others } = palette.colours;
  const cut = createGenerator({
    ...look,
    palette: { colours: others },
    roles: accentRoles(1),
  });
  const cutOld = createGenerator({ ...look, palette: { colours: others } });
  assert.deepEqual(
    cutOld.refit(next).renewed,
    cutOld.refit(collection).renewed,
  );
  for (const [i, item] of cutOld.refit(next).collection.entries())
    if (cutOld.refit(next).renewed.includes(item.id))
      assert.deepEqual(item, cutOld.refit(collection).collection[i]);
  // an entry for a role the look lacks is kept
  assert.equal(cut.check(byRole({ ...old, base: "teal" })).colours.b, "ochre");
});

test("refit stores a missing contrast with the colours by role", () => {
  const gen = createGenerator(look);
  const { contrast: _, ...without } = old;
  const refitted = (design) =>
    gen.refit([{ id: "x", design }]).collection[0].design;
  assert.deepEqual(refitted(without), refitted(byRole(without)));

  const bare = {
      ...look,
      roles: accentRoles(0),
      patterns: { flat: ground("base") },
    },
    { a: _a, b: _b, contrast: _c, ...colours } = byRole(old).colours,
    item = { id: "x", design: { ...byRole(old), colours } };
  assert.equal(
    createGenerator(bare).draw(item, "card").svg,
    createGenerator(bare).draw(
      { id: "x", design: { ...without, accents: [] } },
      "card",
    ).svg,
  );
});

test("a fixed design holds its colours by role, given in full", () => {
  const fixed = { card: byRole(old) };
  const gen = createGenerator({ ...look, fixed });
  assert.equal(
    gen.draw({ id: "x" }, "card").svg,
    createGenerator({ ...look, fixed: { card: old } }).draw({ id: "x" }, "card")
      .svg,
  );
  const refused = (colours, message) =>
    assert.throws(
      () =>
        createGenerator({
          ...look,
          fixed: { card: { ...fixed.card, colours } },
        }),
      message,
    );
  const { b: _, ...lacking } = fixed.card.colours;
  refused(lacking, /^Error: fixed\.card\.colours\.b is missing/);
  refused(
    { ...lacking, b: "mauve" },
    /^Error: fixed\.card\.colours\.b: "mauve" is not a colour in this palette/,
  );
});

test("a design is refused with both forms, or a colour twice", () => {
  const gen = createGenerator(look);
  const refused = (design, message) =>
    assert.throws(() => gen.check(design), message);
  const { colours, ...rest } = byRole(old);
  refused(
    { ...old, colours },
    /has both "colours" and "base", "accents", "contrast"/,
  );
  refused(
    { ...rest, colours, contrast: "teal" },
    /both "colours" and "contrast"/,
  );
  refused({ ...rest, colours: ["navy"] }, /colours must be an object/);
  refused(
    { ...rest, colours: { ...colours, b: "navy" } },
    /give "navy" to both "base" and "b"/,
  );
  refused({ ...rest, colours: { ...colours, a: "mauve" } }, /"mauve" is not/);
  refused(
    { ...rest, colours: { ...colours, a: ["navy"] } },
    /colours\.a must be the name of a colour, not \["navy"\]/,
  );
  assert.ok(gen.check({ ...rest, colours: { base: "navy", a: "red" } }));
});

test("draw says so when it is given a design with colours in place of an item", () => {
  assert.throws(
    () => createGenerator(look).draw(byRole(old), "card"),
    /draw takes an item .* got a design/,
  );
});

test("colours pinned by role compose as those pinned as base, accents and contrast", () => {
  const gen = createGenerator(look);
  const composed = (pinned) =>
    composeSeeds(gen, ["one", { seed: "two", pinned }, "three"]);
  const { base, accents, contrast } = old;
  const [a, b] = accents;
  for (const [pins, colours] of [
    [{ base }, { base }],
    [{ contrast }, { contrast }],
    [{ accents }, { a, b }],
    [
      { base, accents, contrast },
      { contrast, b, a, base },
    ],
  ])
    assert.deepEqual(composed({ colours }), composed(pins));
  assert.equal(composed({ colours: { a: "red" } })[1].colours.a, "red");
});

test("in a look with variants, a design in either form is composed after, checked and drawn alike", () => {
  const gen = createGenerator({
    ...look,
    variants: {
      plain: {},
      few: {
        palette: { colours: ["navy", "red", "ochre", "teal"] },
        roles: accentRoles(1),
      },
    },
    layouts: {
      card: over(
        solid("base"),
        edge(),
        cutout({ shape: "circle", colour: "a" }),
      ),
    },
    sizes: { card: [30, 40] },
  });
  const drafts = Array.from({ length: 9 }, (_, i) => ({
    id: `i${i}`,
    variant: i % 2 ? "few" : "plain",
  }));
  const { collection } = gen.compose(drafts);
  const mixed = (form) =>
    collection.map((item, i) =>
      i % 3
        ? item
        : i === 6
          ? drafts[i]
          : { ...item, design: form(item.design) },
    );
  const [today, roles] = [mixed(formerDesign), mixed((d) => d)];
  for (const [i, item] of roles.entries())
    if (item.design)
      assert.equal(gen.draw(item, "card").svg, gen.draw(today[i], "card").svg);
  assert.deepEqual(
    gen.compose(roles).collection[6],
    gen.compose(today).collection[6],
  );
  assert.throws(
    () => gen.check(byRole({ ...old, base: "sage" }), { variant: "few" }),
    /"sage" is not a colour in this palette/,
  );
});

test("refit keeps what it can of colours that can't be read", () => {
  const gen = createGenerator(look);
  const design = byRole(old);
  const [item] = gen.refit([
    {
      id: "x",
      design: { ...design, colours: { ...design.colours, contrast: ["teal"] } },
    },
  ]).collection;
  assert.deepEqual(
    { ...item.design.colours, contrast: undefined },
    { ...design.colours, contrast: undefined },
  );
});
