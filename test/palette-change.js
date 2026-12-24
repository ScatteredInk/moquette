// Shared by the palette-change-*.test.js files: a look's series, composed, then refitted and compared after each of several
// colours is added to the palette and after a colour is removed. A design stores its colours, so an added colour changes no
// design and no drawing, and a removed one renews exactly the designs that use it. Designs are compared for every item;
// drawings for a small sample.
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
import { hash, rng } from "../src/random.js";
import { accentRoles } from "./look-roles.js";

export const ITEMS = 80;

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
 * A generated look: a seeded palette and roles, and layouts that draw the contrast slot directly, as a cutout's stroke and
 * as an edge's default colour.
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
  const strong = names.filter(() => R() < 0.3),
    rest = names.filter((c) => !strong.includes(c)),
    least = 1 + R() / 2;
  const patterns = ["bands", "stripes", "dots", "checker", "tiles", "target"];
  return {
    palette: {
      colours: Object.fromEntries(names.map((c) => [c, hexOf()])),
    },
    roles: {
      ...accentRoles(accents, {}, least),
      base: { from: [rest, strong], rhythm: [0, 0, 1] },
    },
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

// an item's drawings in every layout, with the default SVG ids
const drawn = (g, item) =>
  g.vocabulary.layouts.map((name) => g.draw(item, name).svg);
// a colour a few steps from the one given
const nudge = (hex) =>
  `#${[1, 3, 5]
    .map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16);
      return (v > 127 ? v - 6 : v + 6).toString(16).padStart(2, "0");
    })
    .join("")}`;
// a look with other palette colours, its roles' lists without those it has no longer
const withColours = (config, colours) => {
  const kept = (from) =>
    from
      .map((c) => (Array.isArray(c) ? kept(c) : c))
      .filter((c) => Array.isArray(c) || Object.hasOwn(colours, c));
  return createGenerator({
    ...config,
    palette: { colours },
    roles: Object.fromEntries(
      Object.entries(config.roles).map(([name, role]) => [
        name,
        role.from ? { ...role, from: kept(role.from) } : role,
      ]),
    ),
  });
};
const uses = (design, colour) => Object.values(design.colours).includes(colour);

/** Registers the test for one look */
export function paletteChange(name, config) {
  test(`${name}: an added colour changes no design or drawing; a removed one renews exactly its users`, () => {
    // every layout gets a size, so that changes compares every layout
    const look = { ...config, sizes: { ...config.sizes } };
    for (const layout of Object.keys(look.layouts))
      look.sizes[layout] ??= [200, 150];
    const g = createGenerator(look);
    // an item has the text its layouts read
    const text = Object.fromEntries(
      Object.values(g.reads).flatMap((r) =>
        Object.keys(r.text).map((field) => [field, field]),
      ),
    );
    const { collection } = g.compose(
      Array.from({ length: ITEMS }, (_, i) => ({
        id: `${name}-${i + 1}`,
        text,
      })),
    );
    const colours = look.palette.colours;
    const names = Object.keys(colours);

    // added colours: one near each of three of the palette's colours, and pure black, white and lime
    const added = {
      "near-first": nudge(colours[names[0]]),
      "near-middle": nudge(colours[names[Math.floor(names.length / 2)]]),
      "near-last": nudge(colours[names.at(-1)]),
      "pure-black": "#000000",
      "pure-white": "#ffffff",
      "pure-lime": "#00ff00",
    };
    for (const [extra, hex] of Object.entries(added)) {
      const what = `${name} + ${extra}`;
      const next = withColours(look, { ...colours, [extra]: hex });
      // every design: refit renews nothing and changes nothing
      const refitted = next.refit(collection);
      assert.deepEqual(refitted.renewed, [], what);
      assert.deepEqual(refitted.collection, collection, what);
      // changes draws a sample in every layout with both looks, with one fixed SVG id, and compares
      const sample = collection.slice(0, 2);
      assert.deepEqual(
        g.changes(sample, next).items.flatMap((x) => [...x.layouts, x.errors]),
        [],
        what,
      );
      // and with the default SVG ids
      assert.deepEqual(drawn(next, sample[0]), drawn(g, sample[0]), what);
    }

    // removed colours: the base most designs have, and the palette's first colour
    const tally = new Map();
    for (const { design } of collection)
      tally.set(design.colours.base, (tally.get(design.colours.base) || 0) + 1);
    const commonest = [...tally].sort((a, b) => b[1] - a[1])[0][0];
    for (const gone of new Set([commonest, names[0]])) {
      const what = `${name} - ${gone}`;
      const { [gone]: _, ...rest } = colours;
      const next = withColours(look, rest);
      const users = collection.filter((x) => uses(x.design, gone));
      const others = collection.filter((x) => !uses(x.design, gone));
      assert.ok(users.length > 0 && others.length > 0, what);
      const refitted = next.refit(collection);
      assert.deepEqual(
        refitted.renewed,
        users.map((x) => x.id),
        what,
      );
      refitted.collection.forEach((x, n) => {
        if (uses(collection[n].design, gone))
          assert.ok(!uses(x.design, gone), what);
        else assert.equal(x, collection[n], what);
      });
      // changes lists the users in a sample, with an error, and none of the others
      const sample = [...users.slice(0, 2), ...others.slice(0, 2)];
      assert.deepEqual(
        g.changes(sample, next).items.map((f) => f.id),
        users.slice(0, 2).map((x) => x.id),
        what,
      );
      assert.deepEqual(drawn(next, others[0]), drawn(g, others[0]), what);
    }
  });
}
