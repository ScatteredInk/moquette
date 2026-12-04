// Shared by the palette-change-*.test.js files, which split the looks between them so that they run in parallel: a look's
// series of several hundred items, composed, then drawn again after each of several colours is added to the palette and
// after a colour is removed. A design stores its contrast, so an added colour changes no design and no drawing, and a
// removed one renews exactly the designs that use it as base, accent or contrast.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createGenerator,
  loadFont,
  fill,
  solid,
  over,
  cutout,
  edge,
} from "../src/index.js";
import { composeSeeds } from "../src/generator.js";
import { hash, rng } from "../src/random.js";

export const ITEMS = 300;

/** the contrast a generator derives for a design without one: the one compose stores */
export const derived = (g, { contrast, ...rest }) =>
  composeSeeds(g, [{ seed: "x", pinned: rest }]).pop().contrast;

/** an example config, with its fonts loaded */
export const example = (name) => {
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

/**
 * A generated look: a seeded palette, loud colours, accent count and rules, and layouts that draw the contrast slot
 * directly, as a cutout's stroke and as an edge's default colour.
 */
export const generatedLook = (n) => {
  const R = rng(hash(`look-${n}`));
  const hexOf = () =>
    `#${Array.from({ length: 3 }, () =>
      Math.floor(R() * 256)
        .toString(16)
        .padStart(2, "0"),
    ).join("")}`;
  const accents = 3 + Math.floor(R() * 3);
  const names = Array.from(
    { length: accents + 3 + Math.floor(R() * 8) },
    (_, i) => `c${i}`,
  );
  const patterns = ["bands", "stripes", "dots", "checker", "tiles", "target"];
  return {
    palette: {
      colours: Object.fromEntries(names.map((c) => [c, hexOf()])),
      loud: names.filter(() => R() < 0.3),
    },
    accents,
    rules: { neighboursShare: R() < 0.5, minContrast: 1 + R() },
    motifs: ["triangle", "semi", "circle"],
    patterns: patterns.filter((_, i) => i < 2 || R() < 0.6),
    layouts: {
      cover: over(
        fill("main"),
        cutout(
          { at: [0.5, 0.5], size: 0.6, stroke: "contrast", strokeWidth: 6 },
          fill("inset"),
        ),
      ),
      spine: over(solid("base"), edge({ side: "left", thickness: 0.2 })),
      plain: fill("main"),
    },
    sizes: { cover: [120, 160], spine: [30, 160], plain: [60, 60] },
  };
};

// every item's drawings in every layout, with the default SVG ids, or with the one given
const drawAll = (g, collection, id) =>
  collection.map((item) =>
    g.vocabulary.layouts.map(
      (name) => g.draw(item, name, id ? { id } : {}).svg,
    ),
  );
// a colour a few steps from the one given
const nudge = (hex) =>
  `#${[1, 3, 5]
    .map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16);
      return (v > 127 ? v - 6 : v + 6).toString(16).padStart(2, "0");
    })
    .join("")}`;
const withColours = (config, colours) =>
  createGenerator({
    ...config,
    palette: {
      ...config.palette,
      colours,
      loud: (config.palette.loud || []).filter((c) =>
        Object.hasOwn(colours, c),
      ),
    },
  });
const uses = (design, colour) =>
  [design.base, ...design.accents, design.contrast].includes(colour);

/**
 * Registers the test for one look. `drawsContrast`: the look has a layout that draws the contrast slot, which the test
 * asserts, so that it can't pass without comparing contrast colours.
 */
export function paletteChange(name, config, { drawsContrast = false } = {}) {
  test(`${name}: ${ITEMS} items; an added colour changes no design or drawing; a removed one renews exactly its users`, () => {
    // every layout gets a size, so that changes compares every layout
    const look = { ...config, sizes: { ...config.sizes } };
    for (const layout of Object.keys(look.layouts))
      look.sizes[layout] ??= [200, 150];
    const g = createGenerator(look);
    const { collection } = g.compose(
      Array.from({ length: ITEMS }, (_, i) => ({ id: `${name}-${i + 1}` })),
    );
    const designs = collection.map((x) => x.design);
    for (const d of designs) assert.equal(d.contrast, derived(g, d));
    const before = drawAll(g, collection);
    const colours = look.palette.colours;
    const names = Object.keys(colours);

    if (drawsContrast) {
      const d = designs[0];
      const other = names.find(
        (c) =>
          c !== d.base &&
          !d.accents.includes(c) &&
          colours[c] !== colours[d.contrast],
      );
      assert.ok(
        g.vocabulary.layouts.some(
          (layout) =>
            g.draw({ id: "x", design: d }, layout, { id: "x" }).svg !==
            g.draw({ id: "x", design: { ...d, contrast: other } }, layout, {
              id: "x",
            }).svg,
        ),
        `${name} draws its contrast`,
      );
    }

    // added colours: one near each of three of the palette's colours, and pure black, white and lime
    const added = {
      "near-first": nudge(colours[names[0]]),
      "near-middle": nudge(colours[names[Math.floor(names.length / 2)]]),
      "near-last": nudge(colours[names.at(-1)]),
      "pure-black": "#000000",
      "pure-white": "#ffffff",
      "pure-lime": "#00ff00",
    };
    let moved = 0;
    for (const [extra, hex] of Object.entries(added)) {
      const what = `${name} + ${extra}`;
      const next = withColours(look, { ...colours, [extra]: hex });
      // the designs whose derived contrast the added colour moves: without the stored contrast, they would draw differently
      moved += designs.filter((d) => derived(next, d) !== d.contrast).length;
      // changes draws every item in every layout with both looks, with one fixed SVG id, and compares the drawings
      assert.deepEqual(g.changes(collection, next), [], what);
      const refitted = next.refit(collection);
      assert.deepEqual(refitted.renewed, [], what);
      assert.deepEqual(refitted.collection, collection, what);
      // with the default SVG ids, which the stored contrast keeps
      assert.deepEqual(drawAll(next, collection), before, what);
    }
    // and once more with a fixed id, drawn here rather than by changes
    const lime = withColours(look, { ...colours, "pure-lime": "#00ff00" });
    assert.deepEqual(
      drawAll(lime, collection, "fixed"),
      drawAll(g, collection, "fixed"),
    );
    assert.ok(moved > 0, `${name}: no added colour moves a derived contrast`);

    // removed colours: the contrast most designs have, and the palette's first colour
    const tally = new Map();
    for (const d of designs)
      tally.set(d.contrast, (tally.get(d.contrast) || 0) + 1);
    const commonest = [...tally].sort((a, b) => b[1] - a[1])[0][0];
    for (const gone of new Set([commonest, names[0]])) {
      const what = `${name} - ${gone}`;
      const { [gone]: _, ...rest } = colours;
      const next = withColours(look, rest);
      const users = collection
        .filter((x) => uses(x.design, gone))
        .map((x) => x.id);
      assert.ok(users.length > 0 && users.length < ITEMS, what);
      assert.deepEqual(
        g.changes(collection, next).map((f) => f.id),
        users,
        what,
      );
      const refitted = next.refit(collection);
      assert.deepEqual(refitted.renewed, users, what);
      const after = drawAll(next, refitted.collection);
      refitted.collection.forEach((x, n) => {
        if (users.includes(x.id)) assert.ok(!uses(x.design, gone), what);
        else {
          assert.equal(x, collection[n], what);
          assert.deepEqual(after[n], before[n], `${what}: ${x.id}`);
        }
      });
    }
  });
}
