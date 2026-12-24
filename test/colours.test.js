import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createGenerator,
  loadFont,
  over,
  solid,
  edge,
  text,
} from "../src/index.js";
import { accentRoles, formerDesign } from "./look-roles.js";

// a design's colours and the colour of text, without drawing: equal to what draw paints
const SLOTS = ["paper", "base", "ink", "a", "b", "c", "contrast"];
const geometric = JSON.parse(
  readFileSync(new URL("../examples/geometric.json", import.meta.url), "utf8"),
);
const anton = loadFont(
  readFileSync(new URL("../examples/fonts/Anton-Regular.ttf", import.meta.url)),
);
// every combination of the text node's colour options a test reads, in the order the layout draws them
const TEXTS = [];
for (const on of SLOTS)
  for (const colour of [undefined, "ink", "a", "paper"])
    for (const light of [undefined, "base", "paper", "b"])
      TEXTS.push({ on, colour, light });
const defined = (o) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
const look = {
  palette: { ...geometric.palette },
  roles: accentRoles(3, { paper: "#ffffff" }),
  fonts: { anton },
  layouts: {
    slots: over(...SLOTS.map((s) => solid(s))),
    spine: over(solid("base"), edge({ colour: "contrast" })),
    texts: over(
      ...TEXTS.map((o) =>
        text({ field: "title", font: "anton", ...defined(o) }),
      ),
    ),
  },
  sizes: { slots: [100, 100], spine: [60, 300], texts: [300, 100] },
};
const gen = createGenerator(look);
const designs = gen
  .compose(Array.from({ length: 12 }, (_, i) => ({ id: `post-${i}` })))
  .collection.map((item) => item.design);
// the same designs stored without a contrast, and with a null one
const without = ({ colours: { contrast: _, ...colours }, ...d }) => ({
  ...d,
  colours,
});
const variants = designs.flatMap((d) => [
  d,
  without(d),
  { ...formerDesign(d), contrast: null },
]);
const fills = (svg) =>
  [...svg.matchAll(/<rect [^>]*fill="([^"]*)"/g)].map((m) => m[1]);
const textFills = (svg) =>
  [...svg.matchAll(/ fill="([^"]*)">(?:<use [^>]*\/>)+<\/g>/g)].map(
    (m) => m[1],
  );

test("colours equals the fills draw paints for every slot, base and contrast", () => {
  for (const design of variants) {
    const colours = gen.colours(design);
    assert.deepEqual(Object.keys(colours).sort(), [...SLOTS].sort());
    const drawn = fills(gen.draw({ id: "x", design }, "slots").svg);
    assert.deepEqual(
      drawn,
      SLOTS.map((s) => colours[s]),
    );
    const [base, contrast] = fills(gen.draw({ id: "x", design }, "spine").svg);
    assert.equal(colours.base, base);
    assert.equal(colours.contrast, contrast);
    assert.equal(colours.paper, "#ffffff");
    assert.equal(colours.ink, look.roles.ink);
  }
});

test("a design without a contrast is given one from its seed, the one refit stores", () => {
  for (const d of designs) {
    const [item] = gen.refit([{ id: "x", design: without(d) }]).collection;
    assert.equal(
      gen.colours(without(d)).contrast,
      gen.hex(item.design.colours.contrast),
    );
  }
});

test("textColour equals a text node's fill with the same options", () => {
  let light = 0;
  for (const design of variants) {
    const drawn = textFills(
      gen.draw({ id: "x", design, text: { title: "Title" } }, "texts").svg,
    );
    assert.equal(drawn.length, TEXTS.length);
    TEXTS.forEach((o, i) => {
      const c = gen.textColour(design, defined(o));
      assert.equal(c, drawn[i], JSON.stringify(o));
      const colours = gen.colours(design);
      if (c !== colours[o.colour ?? "ink"]) light++;
    });
  }
  // both choices are taken somewhere across the palette
  assert.ok(light > 0);
});

test("textColour's options", () => {
  const [d] = designs;
  const c = gen.colours(d);
  assert.equal(
    gen.textColour(d, { on: "base", colour: "ink", light: "base" }),
    gen.textColour(d, { on: "base" }),
  );
  assert.equal(gen.textColour(d, { on: "base", light: "base" }), c.ink);
  assert.throws(() => gen.textColour(d), {
    message:
      "textColour's options must be an object: { on, colour, light, variant }",
  });
  assert.throws(() => gen.textColour(d, {}), {
    message: "textColour needs options.on: the colour slot the text sits on",
  });
  // the American spelling is accepted, as on a text node
  for (const o of TEXTS.filter((x) => x.colour))
    assert.equal(
      gen.textColour(d, defined({ ...o, colour: undefined, color: o.colour })),
      gen.textColour(d, defined(o)),
    );
  assert.throws(
    () => gen.textColour(d, { on: "base", colour: "ink", color: "a" }),
    { message: 'textColour: both "color" and "colour" are given; use one' },
  );
  assert.throws(() => gen.textColour(d, { on: "base", colr: "ink" }), {
    message:
      'textColour has no option "colr"; its options are on, colour, light, variant',
  });
  assert.throws(() => gen.textColour(d, { on: "cobalt" }), {
    message: `textColour: "cobalt" is not a colour slot; the colour slots are ${Object.keys(c).join(", ")}`,
  });
  assert.throws(() => gen.textColour(d, { on: "base", light: "d" }), {
    message: /"d" is not a colour slot/,
  });
});

test("colours and textColour refuse designs as draw does", () => {
  const [d] = designs;
  const choices = { seed: d.seed };
  const given = (some) => ({ ...d, colours: { ...d.colours, ...some } });
  for (const [call, who] of [
    [(x) => gen.colours(x), "colours"],
    [(x) => gen.textColour(x, { on: "base" }), "textColour"],
  ]) {
    assert.throws(() => call(choices), {
      message: `${who}: the design holds only layout choices, so its colours aren't chosen yet: give a design with compose`,
    });
    assert.throws(() => call(given({ base: "mauve" })), {
      message: new RegExp(`^${who}: the design doesn't fit this generator: `),
    });
    assert.throws(() => call(null), {
      message: `${who}: the design doesn't fit this generator: a design must be an object, as compose returns`,
    });
    assert.throws(() => call(given({ a: d.colours.base })), {
      message: new RegExp(`^${who}: `),
    });
  }
  // a look without a palette
  const { palette, roles, ...rest } = look;
  const sketch = createGenerator(rest);
  const [item] = sketch.compose([{ id: "x" }]).collection;
  assert.throws(() => sketch.colours(item.design), {
    message: "the look has no palette",
  });
  assert.throws(() => sketch.textColour(item.design, { on: "base" }), {
    message: "the look has no palette",
  });
});
