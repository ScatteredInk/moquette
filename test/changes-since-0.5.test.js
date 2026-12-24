// Stored designs draw as moquette 0.5.0 drew them, against 0.5.0 installed under an alias (moquette-0.5): the examples, and
// a look with what 0.5 added that no example uses.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createGenerator as previousVersion } from "moquette-0.5";
import {
  box,
  byChoice,
  byContrast,
  byVariant,
  createGenerator,
  cutout,
  fill,
  loadFont,
  over,
  solid,
  split,
  text,
} from "../src/index.js";
import { CONFIGS, TEXT } from "./draw-cases.js";
import { inputs } from "./draw-render.js";
import { listed } from "./listed.js";

// the examples as they are now: one that takes up something 0.5.0 refuses needs a copy from before, as upgrade-0.4.test.js
// reads 0.4.0's
const { configs, fonts } = inputs();
const withFonts = (look) => ({
  ...look,
  ...(look.fonts && {
    fonts: Object.fromEntries(
      Object.entries(look.fonts).map(([k, f]) => [
        k,
        typeof f === "string"
          ? loadFont(fonts[f])
          : loadFont(fonts[f.path], { variation: f.variation }),
      ]),
    ),
  }),
});
// indigo and geometric have no stored series
const SERIES = ["records", "books", "socials", "concerts"];
// the socials' mark reads an initial its stored series doesn't give
const stored = (name) =>
  JSON.parse(
    readFileSync(
      new URL(`../examples/${name}.collection.json`, import.meta.url),
      "utf8",
    ),
  ).map((item) => ({ ...item, text: { initial: TEXT.initial, ...item.text } }));
const drafts = (count, more = () => ({})) =>
  Array.from({ length: count }, (_, i) => ({ id: `item-${i}`, ...more(i) }));

for (const name of CONFIGS)
  test(`${name}: reads, composes and draws as in 0.5.0`, () => {
    const look = withFonts(configs[name]);
    const gen = createGenerator(look),
      previous = previousVersion(look);
    let texts;
    if (SERIES.includes(name)) {
      const items = stored(name);
      assert.deepEqual(gen.changesSince(items, previous), listed());
      // the composed series has the stored one's words, images and params
      texts = (i) => {
        const { id: _, design: __, ...rest } = items[i % items.length];
        return rest;
      };
    }
    assert.deepEqual(gen.reads, previous.reads);
    const series = drafts(16, texts),
      items = previous.compose(series).collection;
    assert.deepEqual(gen.compose(series).collection, items);
    // enough items for every pattern a design may choose
    assert.deepEqual(
      new Set(items.flatMap((item) => Object.values(item.design.patterns))),
      new Set(previous.vocabulary.patterns),
    );
    assert.deepEqual(gen.changesSince(items, previous), listed());
  });

const { palette, patterns, slots, fonts: anton } = configs.records;
// blocks whose turned stripes are clipped to them
const blocks = {
  type: "subdivide",
  depth: 1,
  min: 1,
  child: {
    type: "turn",
    angle: 30,
    child: {
      type: "repeat",
      lattice: "row",
      size: 0.3,
      child: {
        type: "ground",
        colour: { value: "cycle", by: "column", values: ["a", "b"] },
      },
    },
  },
};
const LOOK = withFonts({
  palette,
  roles: {
    base: { from: ["cream", "sky", "tan", "plum", "forest"] },
    a: { against: { base: 2 } },
    b: { against: { base: 1.5 } },
    c: {},
    ink: "#2a1a12",
    paper: "#f4ecd8",
    vinyl: "#161412",
    groove: "#2c2926",
  },
  variants: {
    day: {},
    night: {
      palette: { colours: ["plum", "forest", "chocolate", "pink", "sky"] },
      roles: {
        base: { from: ["plum", "forest", "chocolate"] },
        c: null,
        ink: "#f4ecd8",
      },
      patterns: ["grille", "slats"],
      slots: { primary: ["slats"] },
    },
  },
  defaultVariant: "day",
  choices: { print: ["inks", "all"], mark: ["circle", "square"] },
  fonts: anton,
  slots: { primary: slots.primary, secondary: slots.secondary },
  patterns: {
    ...patterns,
    // clipped blocks on their own, and in cells that are copied
    blocks,
    cells: {
      type: "repeat",
      lattice: "square",
      across: 4,
      child: blocks,
    },
    // two inks and the base, turned, so that pieces cross
    slats: {
      type: "turn",
      angle: 30,
      child: {
        type: "repeat",
        lattice: "row",
        size: 0.15,
        child: {
          type: "ground",
          colour: { value: "cycle", by: "column", values: ["a", "b", "base"] },
        },
      },
    },
  },
  layouts: {
    clips: split("y", [
      ["*", fill({ pattern: "blocks" })],
      ["*", fill({ pattern: "cells" })],
    ]),
    cover: over(
      solid("base"),
      fill("primary", { overprint: byChoice("print") }),
      fill({ pattern: "slats", overprint: "all", opacity: 0.6 }),
      cutout(
        {
          shape: byChoice("mark"),
          size: 0.5,
          rotate: 20,
          overprint: byVariant({ night: "all" }, "inks"),
        },
        fill("secondary"),
      ),
      cutout({
        shape: "circle",
        content: "photo",
        at: [0.8, 0.2],
        size: 0.3,
        duotone: ["ink", { darkFirst: ["a", "b"] }, "paper"],
        opacity: 0.8,
      }),
      box(
        { at: [0.1, 0.6], size: [0.8, 0.35] },
        text({
          field: "title",
          font: "anton",
          size: 0.3,
          overprint: byContrast("base", { ink: 4 }, "all", "inks"),
        }),
      ),
    ),
  },
  sizes: { clips: [400, 600], cover: [400, 600] },
});
const VARIANTS = ["day", "night"];
const PHOTO = "data:image/png;base64,iVBORw0KGgo=";
const series = () =>
  previousVersion(LOOK).compose(
    drafts(12, (i) => ({
      variant: VARIANTS[i % 2],
      text: { title: "Second Shift" },
      content: { photo: PHOTO },
    })),
  ).collection;

test("variants, roles, choices, overprint and opacity draw as in 0.5.0, ids included", () => {
  const gen = createGenerator(LOOK),
    previous = previousVersion(LOOK),
    items = series();
  assert.deepEqual(gen.changesSince(items, previous), listed());
  const drawn = (layout) =>
    items.map((item) => {
      const { svg } = previous.draw(item, layout);
      assert.equal(gen.draw(item, layout).svg, svg, `${item.id}, ${layout}`);
      return svg;
    });
  const drawings = drawn("cover");
  for (const svg of drawn("clips")) assert.match(svg, /<clipPath .*<use /s);
  // the series has each of them
  for (const has of [
    'opacity="0.6" style="mix-blend-mode:multiply"',
    '<g opacity="0.8">',
    "<feFunc",
  ])
    assert.ok(
      drawings.every((svg) => svg.includes(has)),
      has,
    );
  for (const [choice, values] of Object.entries(LOOK.choices))
    assert.deepEqual(
      [...new Set(items.map((item) => item.design.choices[choice]))].sort(),
      [...values].sort(),
    );
});

// the comparison above sees a change, and tells the variants apart
test("a role changed in one variant lists that variant's items", () => {
  const { day, night } = LOOK.variants;
  const paler = { ...night, roles: { ...night.roles, ink: "#ffffff" } };
  const gen = createGenerator({ ...LOOK, variants: { day, night: paler } });
  const items = series();
  assert.deepEqual(
    gen.changesSince(items, previousVersion(LOOK)),
    listed(
      items
        .filter((item) => item.variant === "night")
        .map(({ id }) => ({ id, layouts: ["cover"] })),
    ),
  );
});
