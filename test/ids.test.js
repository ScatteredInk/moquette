import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createGenerator,
  loadFont,
  border,
  cutout,
  fill,
  ground,
  layers,
  over,
  pick,
  range,
  rays,
  repeat,
  shape,
  solid,
  split,
  subdivide,
} from "../src/index.js";
import { createGenerator as previous } from "moquette-0.3";
import { drawings } from "./draw-cases.js";
import { inputs } from "./draw-render.js";
import { accentRoles, formerLook } from "./look-roles.js";

// Every id in a drawing is unique, and every reference in it leads to one of them. The ids are those moquette 0.3 gave,
// apart from the ones that were already in the drawing
const palette = {
  colours: {
    vermilion: "#d23c2a",
    ochre: "#d9a227",
    teal: "#1f6f78",
    navy: "#1d2f5a",
    sage: "#9db39a",
    rose: "#e7a4a0",
    plum: "#5b2a4e",
  },
};
const inks = { ink: "#141414", paper: "#f6f0e1" };
/** one drawing of a layout whose slot `p` holds `pattern`; `patterns` are the look's others */
const drawn = (
  pattern,
  layout,
  size,
  { id = "t", patterns = {}, make = createGenerator, item } = {},
) => {
  const gen = make({
    palette,
    roles: accentRoles(3, inks),
    patterns: { ...patterns, face: pattern },
    slots: { p: ["face"] },
    layouts: { tile: layout },
    sizes: { tile: size },
  });
  item ??= gen.compose([{ id: "one" }]).collection[0];
  return gen.draw(item, "tile", { id }).svg;
};
const idsOf = (svg) => [...svg.matchAll(/\sid="([^"]*)"/g)].map((m) => m[1]);
const repeated = (svg) => {
  const seen = new Set();
  return idsOf(svg).filter((id) => seen.has(id) || !seen.add(id));
};
/** checks the ids and references of a drawing, and gives its ids */
const checkIds = (svg, name) => {
  assert.deepEqual(repeated(svg), [], `${name}: ids used twice`);
  const ids = new Set(idsOf(svg));
  for (const [, a, b] of svg.matchAll(/url\(#([^)]*)\)|href="#([^"]*)"/g))
    assert.ok(ids.has(a ?? b), `${name}: nothing has the id ${a ?? b}`);
  return ids;
};
/** the path data of the clip each group is drawn in, by the clip's id: the first, as browsers read it */
const clipOf = (svg, id) =>
  new RegExp(`<clipPath id="${id}"><path d="([^"]*)"`).exec(svg)[1];

const spot = layers(ground("a"), shape("circle", { size: 0.6 }, solid("b")));
const squaresAndCircles = layers(
  repeat(
    { across: 30 },
    shape("square", {
      colour: "a",
      size: range(0.3, 0.9),
      rotate: range(0, 90),
    }),
  ),
  repeat({ across: 2 }, shape("circle", { size: 0.9 }, ground("b"))),
);

test("a tile's clip and a shape's clip have different ids", () => {
  for (const [name, layout, size] of [
    ["a strip", fill("p"), [900, 30]],
    ["a border", border({ slot: "p", thickness: 14 }), [420, 594]],
  ]) {
    const svg = drawn(spot, layout, size);
    checkIds(svg, name);
    // tile 20 is clipped to its square, and the circles to circles
    const tile = /<g id="t-0-k" [^>]*><clipPath id="([^"]+)">/.exec(svg)[1];
    assert.doesNotMatch(clipOf(svg, tile), /A/, name);
    const circles = [
      ...svg.matchAll(/<clipPath id="([^"]+)"><path d="[^"]*A[^"]*"/g),
    ];
    assert.ok(circles.length > 20, name);
    for (const [, id] of circles) assert.match(clipOf(svg, id), /A/, name);
  }
});

test("a reused cell and a shape's clip have different ids", () => {
  const svg = drawn(squaresAndCircles, fill("p"), [600, 600]);
  const ids = checkIds(svg, "squares and circles");
  assert.ok(ids.size > 720);
});

test("a tile and an earlier tile's clip have different ids", () => {
  // tile 48 is 1c in base 36, and so is tile 1's clip
  const svg = drawn(
    shape("circle", { size: range(0.3, 0.9), colour: "b" }),
    fill("p"),
    [3000, 30],
  );
  assert.ok(checkIds(svg, "a long strip").size > 98);
});

test("the ids of the example drawings are unique, and every reference leads to one", () => {
  const { configs, fonts } = inputs();
  const cases = drawings({ createGenerator, loadFont }, configs, fonts);
  for (const [name, svgs] of Object.entries(cases))
    for (const svg of svgs) checkIds(svg, name);
});

// patterns with many clips of every kind, alone and inside each other. Each kind has its own test, so that none takes long
const dot = shape("circle", { size: range(0.4, 0.9), colour: "b" });
const mixed = {
  spot,
  squaresAndCircles,
  "clipped lattices in clipped lattices": repeat(
    { across: 6, clip: true },
    layers(ground("a"), repeat({ across: 3, clip: true, lattice: "hex" }, dot)),
  ),
  "clipped tiles over clipped tiles": layers(
    repeat({ across: 15, clip: true }, dot),
    repeat({ across: 4, clip: true }, repeat({ across: 2, clip: true }, dot)),
  ),
  "rays in shapes in cells": repeat(
    { across: 5, symmetry: "d2", clip: true },
    shape(
      pick("circle", "square"),
      { size: 0.9 },
      rays({ count: 3 }, layers(ground("a"), dot)),
    ),
  ),
  "layouts in cells": repeat(
    { across: 5, clip: true },
    shape(
      "circle",
      { size: range(0.6, 0.9) },
      over(
        fill("q"),
        cutout({ shape: "square", size: 0.5 }, fill("q")),
        border({ slot: "q", thickness: 3, corner: dot }),
      ),
    ),
  ),
  "shapes in subdivisions in cells": repeat(
    { across: 5, clip: true },
    subdivide(
      { depth: 2, ratio: range(0.3, 0.7) },
      layers(ground(pick("a", "c")), shape("circle", { size: 0.8 }, spot)),
    ),
  ),
};
const layouts = {
  square: [fill("p"), [400, 400]],
  strip: [fill("p"), [900, 30]],
  border: [
    over(fill("p"), border({ slot: "p", thickness: 14, corner: "pattern" })),
    [210, 297],
  ],
  corners: [
    over(solid("paper"), border({ slot: "p", thickness: 14, corner: spot })),
    [210, 297],
  ],
  mitred: [border({ slot: "p", thickness: 14, join: "mitre" }), [210, 297]],
  cutouts: [
    split("y", [
      [0.5, cutout({ shape: "circle", size: 0.9 }, fill("p"))],
      [
        0.5,
        cutout(
          { shape: "square", size: 0.9 },
          over(fill("p"), cutout({ shape: "circle", size: 0.4 }, fill("p"))),
        ),
      ],
    ]),
    [200, 400],
  ],
};

// a prefix that looks like an id
const id = "t-0-k0";
for (const [p, pattern] of Object.entries(mixed))
  test(`ids are unique in every kind of region: ${p}`, () => {
    for (const [l, [layout, size]] of Object.entries(layouts)) {
      const gen = createGenerator({
        palette,
        roles: accentRoles(3, inks),
        patterns: { face: pattern, small: dot },
        slots: { p: ["face"], q: ["small"] },
        layouts: { tile: layout },
        sizes: { tile: size },
      });
      const [item] = gen.compose([{ id: "one" }]).collection;
      const ids = checkIds(gen.draw(item, "tile", { id }).svg, `${p}, ${l}`);
      for (const x of ids) assert.ok(x.startsWith(`${id}-`), x);
    }
  });

const lattice = repeat({ across: 5, clip: true }, dot);
const sizes = { square: [600, 600], strip: [1500, 30], panel: [100, 380] };
// two designs stored by moquette 0.3
const stored = [3, 8].map((seed, i) => ({
  id: "one",
  design: {
    base: ["navy", "rose"][i],
    accents: ["ochre", "sage", "vermilion"],
    contrast: "plum",
    patterns: { p: "face" },
    seed,
  },
}));
// patterns moquette 0.3 can draw, each with the sizes at which 0.3 used an id twice
const before = {
  dots: [repeat({ across: 40 }, dot), []],
  clipped: [
    repeat({ across: 6, clip: true }, dot),
    ["square", "strip", "panel"],
  ],
  "clipped, many": [
    repeat({ across: 12, clip: true }, dot),
    ["square", "strip", "panel"],
  ],
  nested: [repeat({ across: 4, bleed: 3 }, lattice), []],
  // some cells are drawn and left out, as they miss the region; the ids in them stay free for the cells drawn later
  "cells left out": [
    repeat(
      { across: 27, bleed: 1 },
      repeat(
        { across: 4, lattice: "row", clip: true, bleed: 1 },
        shape("square", { size: range(0.3, 0.9), colour: "c" }),
      ),
    ),
    ["square"],
  ],
  layered: [layers(repeat({ across: 28 }, dot), lattice), []],
};
for (const [p, [pattern, clashes]] of Object.entries(before))
  test(`a drawing keeps the ids moquette 0.3 gave it, unless two were the same: ${p}`, () => {
    for (const [l, size] of Object.entries(sizes))
      for (const item of stored) {
        const make = (look) => previous(formerLook(look));
        const was = drawn(pattern, fill("p"), size, { make, item });
        const now = drawn(pattern, fill("p"), size, { item });
        checkIds(now, `${p}, ${l}`);
        const clashed = clashes.includes(l);
        assert.equal(repeated(was).length > 0, clashed, `${p}, ${l}, in 0.3`);
        if (clashed) assert.notEqual(now, was, `${p}, ${l}`);
        // where 0.3 used an id twice, only the ids differ
        assert.equal(
          clashed ? now.replace(/_+(?=["\\)])/g, "") : now,
          was,
          `${p}, ${l}`,
        );
      }
  });
