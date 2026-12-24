// A layout with a fixed design (#163 D13): the look's `fixed` gives a layout the design it is drawn with on every item,
// checked as a design and given in full; the layout reads nothing of the item, its slots aren't chosen by items' designs,
// it draws to the same bytes on every item at one size, and changes and changesSince list it once.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createGenerator as previousVersion } from "moquette-0.3";
import {
  createGenerator,
  loadFont,
  split,
  fill,
  solid,
  over,
  cutout,
  border,
  box,
  text,
  anchor,
  param,
  lookup,
  range,
  cycleBy,
  ground,
  shape,
  layers,
  repeat,
  ref,
} from "../src/index.js";
import { listed as result } from "./listed.js";
import { formerLook } from "./look-roles.js";

const font = loadFont(
  readFileSync(new URL("../examples/fonts/Anton-Regular.ttf", import.meta.url)),
);
const colours = {
  red: "#e63946",
  teal: "#2a9d8f",
  navy: "#1d3557",
  lemon: "#f4e04d",
  pink: "#ff8fab",
  white: "#ffffff",
  green: "#57cc99",
  orange: "#f4a261",
};
// face is each item's; back has a fixed design. `shared` is reached by both, `backfield` and `backwindow` by back only
const layouts = {
  face: over(
    split("y", [
      [0.3, fill("band")],
      ["*", fill("shared")],
    ]),
    cutout({ windowSlot: "window", at: [0.5, 0.6], size: 0.4 }, fill("band")),
  ),
  back: over(
    fill("backfield"),
    cutout(
      { windowSlot: "backwindow", at: [0.5, 0.5], size: range(0.4, 0.6) },
      fill("shared"),
    ),
    border({ thickness: 6, slot: "shared" }),
    box({ at: [0.1, 0.1], size: [0.2, 0.2] }, anchor("corner")),
  ),
};
const back = {
  colours: { base: "navy", a: "lemon", b: "pink", c: "white", contrast: "red" },
  patterns: { backfield: "tiles(circle)", shared: "dots" },
  windows: { backwindow: "hexagon" },
  seed: 7,
};
const look = (extra = {}) => ({
  palette: { colours },
  motifs: ["triangle", "circle"],
  windows: ["circle", "hexagon", "square"],
  patterns: ["bands", "stripes", "dots", "checker", "tiles", "target"],
  layouts,
  sizes: { face: [150, 210], back: [150, 210] },
  fixed: { back },
  ...extra,
});
const gen = createGenerator(look());
const ids = (n) => Array.from({ length: n }, (_, i) => `card-${i + 1}`);
const stored = (g = gen, n = 6) =>
  g.compose(ids(n).map((id) => ({ id }))).collection;
/** the error createGenerator gives for the look with `fixed.back` replaced, and `extra` laid over the look */
const refusal = (design, extra = {}) => {
  try {
    createGenerator(look({ fixed: { back: design }, ...extra }));
  } catch (e) {
    return e.message;
  }
  return null;
};

test("items' designs don't choose a slot only a layout with a fixed design reaches; a slot other layouts reach is chosen", () => {
  assert.deepEqual(gen.vocabulary.slots, {
    patterns: ["band", "shared"],
    windows: ["window"],
  });
  for (const { design } of stored()) {
    assert.deepEqual(Object.keys(design.patterns).sort(), ["band", "shared"]);
    assert.deepEqual(Object.keys(design.windows), ["window"]);
  }
  // the same look without `fixed` chooses every slot, as before
  const plain = createGenerator(look({ fixed: undefined }));
  assert.deepEqual(plain.vocabulary.slots, {
    patterns: ["backfield", "band", "shared"],
    windows: ["backwindow", "window"],
  });
  // the choices items make for the slots they share are those the look without `fixed` makes
  const a = stored(),
    b = stored(plain);
  for (const [i, { design }] of a.entries()) {
    assert.equal(design.colours.base, b[i].design.colours.base);
    assert.equal(design.patterns.band, b[i].design.patterns.band);
    assert.equal(design.windows.window, b[i].design.windows.window);
  }
  // a stored design that names such a slot still fits, and its choice isn't drawn
  const withChoice = {
    ...a[0],
    design: {
      ...a[0].design,
      patterns: { ...a[0].design.patterns, backfield: "stripes" },
    },
  };
  assert.doesNotThrow(() => gen.check(withChoice.design));
  assert.equal(gen.draw(withChoice, "back").svg, gen.draw(a[0], "back").svg);
  assert.deepEqual(gen.compose([withChoice]).collection, [withChoice]);
});

test("every pattern a fixed design gives is checked, for a slot its layout doesn't reach too; a stored design's isn't", () => {
  const extra = { ...back.patterns, gone: "nonesuch" };
  assert.match(
    refusal({ ...back, patterns: extra }),
    /^fixed\.back\.patterns\.gone: "nonesuch" is not a pattern here$/,
  );
  const [item] = stored();
  for (const slot of ["backfield", "gone"])
    assert.doesNotThrow(() =>
      gen.check({
        ...item.design,
        patterns: { ...item.design.patterns, [slot]: "nonesuch" },
      }),
    );
});

test("items' designs don't choose the alternative of a layout with a fixed design", () => {
  const alts = createGenerator(
    look({
      layouts: {
        ...layouts,
        back: { plain: fill("backfield"), framed: layouts.back },
      },
      fixed: { back: { ...back, layouts: { back: "framed" } } },
    }),
  );
  const collection = stored(alts);
  for (const { design } of collection) assert.equal(design.layouts, undefined);
  // a stored design that names one still fits, and it isn't drawn
  const naming = {
    ...collection[0],
    design: { ...collection[0].design, layouts: { back: "plain" } },
  };
  assert.doesNotThrow(() => alts.check(naming.design));
  assert.deepEqual(alts.compose([naming]).collection, [naming]);
  assert.equal(
    alts.draw(naming, "back").svg,
    alts.draw({ id: "draft" }, "back").svg,
  );
  assert.deepEqual(alts.refit([naming]).collection, [naming]);
});

test("a fixed layout draws to the same bytes on every item at one size, drafts included, ids too", () => {
  const items = stored();
  const svg = gen.draw(items[0], "back").svg;
  assert.match(svg, /id="back-[0-9a-z]+-150x210/);
  for (const item of items) assert.equal(gen.draw(item, "back").svg, svg);
  // a draft, an item with other text, params and sizes, and a design of layout choices only
  assert.equal(gen.draw({ id: "draft" }, "back").svg, svg);
  assert.equal(
    gen.draw(
      {
        id: "other",
        text: { title: "x" },
        params: { suit: "spade" },
        content: { photo: "a.png" },
      },
      "back",
      { text: { title: "y" }, params: { rank: 3 } },
    ).svg,
    svg,
  );
  assert.equal(
    gen.draw({ id: "choices", design: { seed: 3 } }, "back").svg,
    svg,
  );
  // its size is still resolved: options, then the item's, then the look's; drawings are equal at equal sizes
  const small = gen.draw({ id: "a", sizes: { back: [75, 105] } }, "back").svg;
  assert.notEqual(small, svg);
  assert.match(small, /id="back-[0-9a-z]+-75x105/);
  assert.equal(gen.draw(items[2], "back", { size: [75, 105] }).svg, small);
  // the fixed design gives its colours, patterns, window and seed: the drawing is the one an item with that design gets
  // in the look without `fixed`, but for its ids
  const plain = createGenerator(look({ fixed: undefined }));
  const strip = (s) => s.replace(/back-[0-9a-z]+-150x210/g, "ID");
  assert.equal(
    strip(plain.draw({ id: "x", design: back }, "back").svg),
    strip(svg),
  );
  // minCell changes the drawing and its ids; the given id is used
  assert.notEqual(gen.draw(items[0], "back", { minCell: 3 }).svg, svg);
  assert.match(gen.draw(items[0], "back", { id: "b" }).svg, /id="b-/);
  // anchors are drawn, problems are none
  const { anchors, problems } = gen.draw({ id: "d" }, "back", {
    placeholders: true,
  });
  assert.deepEqual(Object.keys(anchors), ["corner"]);
  assert.deepEqual(problems, []);
  // the other layouts still need a design
  assert.throws(() => gen.draw({ id: "draft" }, "face"), /has no design/);
});

test("geometry places a fixed layout for any item, a draft included", () => {
  const items = stored();
  const g = gen.geometry({ id: "draft" }, "back");
  assert.deepEqual(gen.geometry(items[0], "back"), g);
  assert.deepEqual(gen.geometry(items[3], "back"), g);
  assert.deepEqual(g.problems, []);
  assert.throws(() => gen.geometry({ id: "draft" }, "face"), /has no design/);
});

test("reads and problems find nothing in a fixed layout", () => {
  assert.deepEqual(gen.reads.back, {
    size: [150, 210],
    text: {},
    content: {},
    params: {},
    alternatives: {},
    variants: {},
  });
  // a fixed layout with alternatives: each alternative reads nothing
  const alts = createGenerator(
    look({
      layouts: {
        ...layouts,
        back: { plain: fill("backfield"), framed: layouts.back },
      },
      fixed: { back: { ...back, layouts: { back: "framed" } } },
    }),
  );
  assert.deepEqual(alts.reads.back.alternatives, {
    plain: { text: {}, content: {}, params: {} },
    framed: { text: {}, content: {}, params: {} },
  });
  assert.deepEqual(gen.problems({ id: "draft" }), []);
  assert.deepEqual(
    gen.problems({ id: "x", text: { title: "a" } }).map((p) => p.problem),
    ["unread"],
  );
});

test("a fixed design names only what the look has, refused when the generator is made, naming the layout and the field", () => {
  const colour = (some) => ({
    ...back,
    colours: { ...back.colours, ...some },
  });
  assert.match(
    refusal(colour({ base: "mauve" })),
    /^fixed\.back\.colours\.base: .*mauve/,
  );
  assert.equal(
    refusal(colour({ a: ["lemon"] })),
    `fixed.back: a design's colours.a must be the name of a colour, not ["lemon"]`,
  );
  // one written with base, accents and contrast is read by role
  const { colours: _colours, ...rest } = back;
  assert.match(
    refusal({
      ...rest,
      base: "navy",
      accents: ["lemon", "mauve", "white"],
      contrast: "red",
    }),
    /^fixed\.back\.colours\.b: .*mauve/,
  );
  assert.equal(
    refusal({ ...back, patterns: { ...back.patterns, backfield: "waves" } }),
    `fixed.back.patterns.backfield: "waves" is not a pattern here`,
  );
  assert.equal(
    refusal({ ...back, windows: { backwindow: "star" } }),
    `fixed.back.windows.backwindow: "star" is not one of this generator's windows`,
  );
  // look.slots limits the patterns a fixed design may name, as it limits a stored design's
  assert.equal(
    refusal(back, { slots: { backfield: ["stripes"] } }),
    `fixed.back.patterns.backfield: "tiles(circle)" isn't one of the patterns allowed for "backfield"`,
  );
  // the rules check has for a design: colours all different
  assert.match(refusal(colour({ b: "navy" })), /^fixed\.back: .*"navy"/);
  // an alternative the layout doesn't have
  const alternatives = (design) =>
    refusal(design, {
      layouts: {
        ...layouts,
        back: { plain: fill("backfield"), framed: layouts.back },
      },
    });
  assert.equal(
    alternatives({ ...back, layouts: { back: "wide" } }),
    `fixed.back.layouts.back: "wide" is not an alternative of layout "back"`,
  );
  // a fixed design for a layout the look doesn't have
  assert.equal(
    (() => {
      try {
        createGenerator(look({ fixed: { back, spine: back } }));
      } catch (e) {
        return e.message;
      }
    })(),
    `fixed.spine: "spine" is not one of the look's layouts`,
  );
  assert.equal(
    refusal("navy"),
    "fixed.back must be a design: { colours, patterns, windows, layouts, seed }",
  );
  // removing a colour the fixed design names is refused, not renewed
  const { navy: _, ...fewer } = colours;
  assert.match(
    refusal(back, { palette: { colours: fewer } }),
    /^fixed\.back\.colours\.base: /,
  );
});

test("a fixed design is given in full: a missing choice is refused, naming it", () => {
  const without = (k) => {
    const { [k]: _, ...rest } = back;
    return rest;
  };
  for (const k of ["patterns", "seed"])
    assert.equal(
      refusal(without(k)),
      `fixed.back.${k} is missing: a fixed design gives every choice its layout draws`,
    );
  for (const k of ["base", "b", "contrast"]) {
    const { [k]: _, ...colours } = back.colours;
    assert.equal(
      refusal({ ...back, colours }),
      `fixed.back.colours.${k} is missing: a fixed design gives every choice its layout draws`,
    );
  }
  assert.equal(
    refusal({ ...back, patterns: { shared: "dots" } }),
    "fixed.back.patterns.backfield is missing: a fixed design gives every choice its layout draws",
  );
  assert.equal(
    refusal({ ...back, windows: {} }),
    "fixed.back.windows.backwindow is missing: a fixed design gives every choice its layout draws",
  );
  // the alternative of a layout with alternatives
  assert.equal(
    refusal(back, {
      layouts: {
        ...layouts,
        back: { plain: fill("backfield"), framed: layouts.back },
      },
    }),
    "fixed.back.layouts.back is missing: a fixed design gives every choice its layout draws",
  );
  // a slot filled inside a pattern the fixed design names
  const ringed = layers(
    ground("a"),
    shape("circle", { size: 0.6 }, fill("inner")),
  );
  const own = (design) =>
    refusal(design, {
      patterns: {
        bands: true,
        dots: true,
        tiles: true,
        stripes: true,
        ringed,
      },
    });
  assert.equal(
    own({ ...back, patterns: { ...back.patterns, backfield: "ringed" } }),
    "fixed.back.patterns.inner is missing: a fixed design gives every choice its layout draws",
  );
  assert.equal(
    own({
      ...back,
      patterns: { ...back.patterns, backfield: "ringed", inner: "stripes" },
    }),
    null,
  );
});

test("a layout with a fixed design reads nothing of the item: text, param, lookup, content and 'auto' parts are refused, naming the node", () => {
  const backWith = (node, extra = {}) =>
    refusal(back, {
      fonts: { anton: font },
      layouts: { ...layouts, back: over(layouts.back, node) },
      ...extra,
    });
  const tail =
    'layout "back" has a fixed design, which reads nothing of the item';
  assert.equal(
    backWith(
      box(
        { at: [0, 0], size: [1, 0.2] },
        text({ field: "title", font: "anton" }),
      ),
    ),
    `layouts.back.children[1].child: a text node reads the item's text "title"; ${tail}`,
  );
  assert.equal(
    backWith(solid(param("tone", "a"))),
    `layouts.back.children[1].colour: a param reads the item's param "tone"; ${tail}`,
  );
  assert.equal(
    backWith(solid(lookup("suit", { spade: "a", heart: "b" }))),
    `layouts.back.children[1].colour: a lookup reads the item's param "suit"; ${tail}`,
  );
  assert.equal(
    backWith(lookup("suit", { spade: solid("a") }, solid("b"))),
    `layouts.back.children[1]: a lookup reads the item's param "suit"; ${tail}`,
  );
  assert.equal(
    backWith(cutout({ shape: "circle", content: "photo" })),
    `layouts.back.children[1].content: a cutout's content reads the item's image "photo"; ${tail}`,
  );
  assert.equal(
    backWith(
      split("x", [
        ["auto", text({ field: "title", font: "anton" })],
        ["*", solid("a")],
      ]),
    ),
    `layouts.back.children[1].parts[0][0]: an 'auto' part is sized by the item's text; ${tail}`,
  );
  // in a pattern the fixed design names, and in one it draws with ref
  const patterns = (extra) => ({
    dots: true,
    stripes: true,
    tiles: true,
    bands: true,
    ...extra,
  });
  const named = (extra, design = back) =>
    refusal(design, { patterns: patterns(extra) });
  assert.equal(
    named(
      { tinted: ground(param("tone", "a")) },
      { ...back, patterns: { ...back.patterns, backfield: "tinted" } },
    ),
    `patterns.tinted.colour: a param reads the item's param "tone"; ${tail}`,
  );
  assert.equal(
    named(
      {
        tinted: { pattern: ground(param("tone", "a")), choice: false },
        holder: layers(ground("b"), ref("tinted", { depth: 1 })),
      },
      { ...back, patterns: { ...back.patterns, backfield: "holder" } },
    ),
    `patterns.tinted.colour: a param reads the item's param "tone"; ${tail}`,
  );
  // through a slot filled inside a pattern the fixed design names
  assert.equal(
    named(
      {
        ringed: layers(
          ground("a"),
          shape("circle", { size: 0.6 }, fill("inner")),
        ),
        tinted: ground(param("tone", "a")),
      },
      {
        ...back,
        patterns: { ...back.patterns, backfield: "ringed", inner: "tinted" },
      },
    ),
    `patterns.tinted.colour: a param reads the item's param "tone"; ${tail}`,
  );
  // a pattern that reads the item, which the fixed design doesn't name, is a choice for items, and allowed
  assert.equal(named({ tinted: ground(param("tone", "a")) }), null);
  // in a built shape a pattern names
  const spotted = repeat({ across: 3 }, shape("spot", { size: 0.5 }));
  const built = (part) =>
    refusal(
      { ...back, patterns: { ...back.patterns, backfield: "spotted" } },
      {
        patterns: patterns({ spotted }),
        userShapes: { spot: { parts: [{ shape: "circle" }, part] } },
      },
    );
  assert.equal(
    built({ shape: "square", size: param("hole", 0.2), cut: true }),
    `userShapes.spot.parts[1].size: a param reads the item's param "hole"; ${tail}`,
  );
  assert.equal(built({ shape: "square", size: 0.2, cut: true }), null);
  // in a built shape the fixed design's window takes
  assert.equal(
    refusal(
      { ...back, windows: { backwindow: "spot" } },
      {
        windows: ["circle", "hexagon", "spot"],
        userShapes: {
          spot: {
            parts: [{ shape: "circle", when: param("round", true) }],
          },
        },
      },
    ),
    `userShapes.spot.parts[0].when: a param reads the item's param "round"; ${tail}`,
  );
  // counters, anchors and random values are allowed
  assert.equal(
    named(
      {
        counted: repeat(
          { across: 3 },
          shape("circle", { size: cycleBy("column", 0.3, 0.6) }),
        ),
      },
      { ...back, patterns: { ...back.patterns, backfield: "counted" } },
    ),
    null,
  );
});

test("without a palette, a fixed design holds layout choices only, and its geometry is the same on every item", () => {
  const geometric = createGenerator(
    look({
      palette: undefined,
      fixed: { back: { windows: { backwindow: "square" }, seed: 7 } },
    }),
  );
  const g = geometric.geometry({ id: "draft" }, "back");
  for (const item of geometric.compose(ids(4).map((id) => ({ id }))).collection)
    assert.deepEqual(geometric.geometry(item, "back"), g);
  assert.deepEqual(geometric.vocabulary.slots.windows, ["window"]);
  assert.equal(
    (() => {
      try {
        createGenerator(
          look({ palette: undefined, fixed: { back: { seed: 7 } } }),
        );
      } catch (e) {
        return e.message;
      }
    })(),
    "fixed.back.windows.backwindow is missing: a fixed design gives every choice its layout draws",
  );
});

test("changes lists a layout both looks fix once, in fixed, and leaves it out of the items' entries", () => {
  const collection = stored();
  const next = (design, extra = {}) =>
    createGenerator(look({ fixed: { back: design }, ...extra }));
  // a change to the back alone lists no card
  const otherBack = next({
    ...back,
    patterns: { ...back.patterns, backfield: "stripes" },
  });
  assert.deepEqual(
    gen.changes(collection, otherBack),
    result([], { layouts: ["back"] }),
  );
  // refit leaves every stored design as it is
  assert.deepEqual(otherBack.refit(collection), {
    collection,
    renewed: [],
  });
  // the same fixed design: nothing
  assert.deepEqual(gen.changes(collection, next(back)), result());
  // a change to the cards' face lists the cards, not the back
  const otherFace = next(back, {
    layouts: { ...layouts, face: over(solid("base"), layouts.face) },
  });
  const listed = gen.changes(collection, otherFace);
  assert.deepEqual(listed.fixed, result().fixed);
  assert.equal(listed.items.length, collection.length);
  for (const entry of listed.items) assert.deepEqual(entry.layouts, ["face"]);
  // the look's size, sizes given by items and by the options
  const bigger = next(back, { sizes: { face: [150, 210], back: [300, 420] } });
  assert.deepEqual(
    gen.changes(collection, bigger),
    result([], { layouts: ["back"] }),
  );
  const unsizedGen = createGenerator(look({ sizes: { face: [150, 210] } }));
  assert.deepEqual(
    unsizedGen.changes(collection, next(back, { sizes: { face: [150, 210] } })),
    result([], { unsized: ["back"] }),
  );
  assert.deepEqual(
    unsizedGen.changes(
      collection,
      next({ ...back, seed: 8 }, { sizes: { face: [150, 210] } }),
      { sizes: { back: [[75, 105]] } },
    ),
    result([], { layouts: ["back"] }),
  );
  const sized = collection.map((item, i) =>
    i === 2 ? { ...item, sizes: { back: [60, 84] } } : item,
  );
  assert.deepEqual(
    unsizedGen.changes(
      sized,
      next({ ...back, seed: 8 }, { sizes: { face: [150, 210] } }),
    ),
    result([], { layouts: ["back"] }),
  );
});

test("changes compares per item a layout only one look fixes, and lists nothing fixed while every item is a draft", () => {
  const collection = stored();
  const plain = createGenerator(look({ fixed: undefined }));
  // the new look fixes the back: each card's back changes from its own design to the fixed one
  const toFixed = plain.changes(collection, gen);
  assert.deepEqual(toFixed.fixed, result().fixed);
  assert.equal(toFixed.items.length, collection.length);
  for (const entry of toFixed.items) {
    assert.ok(entry.id);
    assert.deepEqual(entry.layouts, ["back"]);
  }
  // and back again
  const fromFixed = gen.changes(collection, plain);
  assert.deepEqual(
    fromFixed.items.map((e) => e.layouts),
    collection.map(() => ["back"]),
  );
  // while no item is stored, nothing is fixed: the back follows the look, unlisted
  const drafts = ids(4).map((id) => ({ id }));
  const otherBack = createGenerator(
    look({ fixed: { back: { ...back, seed: 99 } } }),
  );
  assert.deepEqual(gen.changes(drafts, otherBack), result());
  assert.deepEqual(gen.changes([], otherBack), result());
});

test("changes compares a fixed layout's geometry without a palette", () => {
  const geometric = (seed) =>
    createGenerator(
      look({
        palette: undefined,
        fixed: { back: { windows: { backwindow: "square" }, seed } },
      }),
    );
  const collection = geometric(7).compose(
    ids(3).map((id) => ({ id })),
  ).collection;
  assert.deepEqual(geometric(7).changes(collection, geometric(7)), result());
  assert.deepEqual(
    geometric(7).changes(collection, geometric(8)),
    result([], { layouts: ["back"] }),
  );
});

test("changesSince compares a fixed layout once; moquette 0.3 doesn't know fixed", () => {
  const collection = stored();
  assert.deepEqual(gen.changesSince(collection, gen), result());
  const previous = createGenerator(
    look({ fixed: { back: { ...back, seed: 8 } } }),
  );
  assert.deepEqual(
    gen.changesSince(collection, previous),
    result([], { layouts: ["back"] }),
  );
  assert.deepEqual(
    gen.changesSince(
      ids(2).map((id) => ({ id })),
      previous,
    ),
    result(),
  );
  // with no size for it, it is listed as not compared
  assert.deepEqual(
    createGenerator(look({ sizes: { face: [150, 210] } })).changesSince(
      collection,
      previous,
    ),
    result([], { unsized: ["back"] }),
  );
  // a previous version is never given `fixed`: its look is upgraded without it
  assert.throws(
    () => previousVersion(formerLook(look())),
    /the look has "fixed"/,
  );
});
