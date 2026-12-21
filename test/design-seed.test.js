import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createGenerator,
  loadFont,
  formatCollection,
  parseCollection,
} from "../src/index.js";
import { composeSeeds } from "../src/generator.js";
import { FIXTURE, drawFixture } from "./draw-0.1.1.js";

// a design saved by moquette 0.1 has its seed as `variant`; the same design as compose now writes it, with `seed`
const renamed = (design) =>
  Object.fromEntries(
    Object.entries(design).map(([k, v]) => [k === "variant" ? "seed" : k, v]),
  );
// a composed design without the contrast compose stores, to compare with a design 0.1 composed
const plain = ({ contrast, ...design }) => design;
const DRAWN = JSON.parse(
  readFileSync(new URL("fixtures/draw-0.1.1.json", import.meta.url), "utf8"),
);
// drawings that differ from 0.1.1's on purpose, each for a fix listed in CHANGELOG.md: name/layout → the issue and the line
const SHIPPO =
  "#5, CHANGELOG: the built-in `lens` shape and `shippo` pattern use √2 exactly";
const CHANGED = {
  "indigo/poster": SHIPPO,
  "indigo/card-back": SHIPPO,
  "indigo/badge": SHIPPO,
  "indigo/banner": SHIPPO,
  "indigo/tile": SHIPPO,
};
// layouts added to the examples since 0.1.1, which it didn't draw
const ADDED = ["records/picture"];
// every drawing matches 0.1.1's, apart from those listed in CHANGED, which must differ
const assertDrawn = (drawn) => {
  assert.deepEqual(
    Object.keys(drawn)
      .filter((key) => !ADDED.includes(key))
      .sort(),
    Object.keys(DRAWN).sort(),
  );
  for (const [key, hash] of Object.entries(drawn)) {
    if (ADDED.includes(key)) continue;
    if (key in CHANGED)
      assert.notEqual(
        hash,
        DRAWN[key],
        `${key} should differ (${CHANGED[key]})`,
      );
    else assert.equal(hash, DRAWN[key], `${key} differs from 0.1.1's drawing`);
  }
};
const load = (name) => {
  const config = JSON.parse(
    readFileSync(new URL(`../examples/${name}.json`, import.meta.url), "utf8"),
  );
  for (const [k, f] of Object.entries(config.fonts || {}))
    config.fonts[k] = loadFont(
      readFileSync(
        new URL(
          `../examples/${typeof f === "string" ? f : f.path}`,
          import.meta.url,
        ),
      ),
      typeof f === "string" ? {} : { variation: f.variation },
    );
  return config;
};

test("designs saved by 0.1.1, with variant, pass check unchanged and draw the SVG 0.1.1 drew, apart from listed fixes", () => {
  for (const [name, { designs }] of Object.entries(FIXTURE)) {
    const gen = createGenerator(load(name));
    for (const d of designs) {
      const before = structuredClone(d);
      assert.equal(gen.check(d), d);
      assert.deepEqual(d, before);
    }
  }
  assertDrawn(drawFixture({ createGenerator, loadFont }));
});

test("the same designs with variant renamed to seed draw the same SVG", () => {
  assertDrawn(drawFixture({ createGenerator, loadFont }, renamed));
});

test("a design with both seed and variant is refused, naming both", () => {
  const gen = createGenerator(load("records"));
  const [design] = FIXTURE.records.designs;
  const both = { ...design, seed: design.variant };
  const message = /both "seed" and "variant"/;
  assert.throws(() => gen.check(both), message);
  assert.throws(
    () =>
      gen.draw({ id: "item", design: both }, "sleeve", {
        size: [300, 300],
        text: { title: "A" },
      }),
    message,
  );
  assert.throws(() => gen.compose([{ id: "a", design: both }]), message);
  assert.throws(
    () => gen.compose([{ id: "a", design: both }, { id: "b" }]),
    message,
  );
  assert.throws(
    () => composeSeeds(gen, [{ seed: "a", pinned: { seed: 1, variant: 1 } }]),
    message,
  );
  // without either, a design has no seed
  const { variant: _, ...none } = design;
  assert.throws(() => gen.check(none), /a design needs a whole-number seed/);
  assert.throws(
    () => gen.check({ ...none, variant: 1.5 }),
    /a design needs a whole-number seed/,
  );
});

test("compose writes seed, with the numbers 0.1 composed", () => {
  for (const [name, { ids, designs }] of Object.entries(FIXTURE)) {
    const { collection } = createGenerator(load(name)).compose(
      ids.map((id) => ({ id })),
    );
    assert.deepEqual(
      collection.map((item) => plain(item.design)),
      designs.map(renamed),
      name,
    );
    for (const item of collection) assert.ok(item.design.contrast, name);
  }
});

test("compose returns a stored design with variant unchanged, and composes the items after it as before", () => {
  for (const [name, { ids, designs }] of Object.entries(FIXTURE)) {
    const gen = createGenerator(load(name));
    for (const stored of [(d) => d, renamed]) {
      // the first half stored, as 0.1.1 composed them (with variant) or renamed; the rest without designs
      const given = ids.map((id, n) =>
        n < 6 ? { id, design: stored(structuredClone(designs[n])) } : { id },
      );
      const before = structuredClone(given);
      const { collection, added } = gen.compose(given);
      assert.deepEqual(given, before, name);
      assert.deepEqual(added, ids.slice(6), name);
      for (let n = 0; n < 6; n++) assert.equal(collection[n], given[n], name);
      assert.deepEqual(
        collection.slice(6).map((item) => plain(item.design)),
        designs.slice(6).map(renamed),
        name,
      );
    }
    // a stored design between items without one is context, as it was
    const middle = ids.map((id, n) =>
      n === 5 ? { id, design: designs[n] } : { id },
    );
    const out = gen.compose(middle).collection;
    assert.equal(out[5], middle[5]);
    assert.deepEqual(
      out.map((item, n) => (n === 5 ? item.design : plain(item.design))),
      designs.map((d, n) => (n === 5 ? d : renamed(d))),
      name,
    );
  }
});

test("a pinned variant is read as the seed", () => {
  const gen = createGenerator(load("records"));
  const [design] = FIXTURE.records.designs;
  const [a] = composeSeeds(gen, [{ seed: "x", pinned: design }]);
  const [b] = composeSeeds(gen, [{ seed: "x", pinned: renamed(design) }]);
  assert.deepEqual(plain(a), renamed(design));
  assert.deepEqual(b, a);
});

test("formatCollection writes a stored design with variant as it is", () => {
  const collection = [
    { id: "a", design: FIXTURE.records.designs[0] },
    { id: "b", design: renamed(FIXTURE.records.designs[1]) },
  ];
  const text = formatCollection(collection);
  assert.match(text, /"variant":168984/);
  assert.deepEqual(parseCollection(text), collection);
});
