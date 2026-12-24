import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createGenerator,
  loadFont,
  over,
  solid,
  fill,
  cutout,
  text,
  box,
  edge,
  param,
} from "../src/index.js";
import { listed as result } from "./listed.js";
import { accentRoles } from "./look-roles.js";

// a layout's geometry: equal to draw with placeholders, from the same walk; looks without a palette; designs of layout
// choices only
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
// every layout node gets an anchor named by its place, so each region's box can be compared with draw's anchors
const tagged = (config) => {
  let n = 0;
  const tag = (x) => {
    if (Array.isArray(x)) return x.map(tag);
    if (!x || typeof x !== "object") return x;
    const out = Object.fromEntries(
      Object.entries(x).map(([k, v]) => [k, tag(v)]),
    );
    if (typeof out.type === "string" && out.value === undefined)
      out.anchor ??= `n${n++}`;
    return out;
  };
  return { ...config, layouts: tag(config.layouts) };
};
// the node a region's path names in the look
const nodeAt = (config, path) => path.reduce((x, k) => x[k], config);
// the text lines in an SVG, in order: each group's matrix
const lineMatrices = (svg) =>
  [
    ...svg.matchAll(
      /<g transform="matrix\(([^)]*)\)" fill="[^"]*">(?:<use [^>]*\/>)+<\/g>/g,
    ),
  ].map((m) => m[1].split(" ").map(Number));
const near = (a, b, what) =>
  assert.ok(Math.abs(a - b) <= 0.02, `${what}: ${a} is not ${b}`);

// geometry against the drawing with placeholders: anchors, problems, every region box of a node with an anchor, every
// text line's baseline and cap height, and every cutout outline
function compare(gen, config, item, layout, fonts) {
  const drawn = gen.draw(item, layout, { placeholders: true });
  const geo = gen.geometry(item, layout);
  const where = `${item.id} in ${layout}`;
  assert.deepEqual(geo.anchors, drawn.anchors, `${where}: anchors`);
  assert.deepEqual(geo.problems, drawn.problems, `${where}: problems`);
  const lines = [];
  for (const region of geo.regions) {
    const node = nodeAt(config, region.path);
    assert.equal(region.type, node.type, `${where}: ${region.path}`);
    // a region inside a node that isn't drawn would be an error
    const off = geo.regions.find(
      (r) =>
        r.when === false &&
        r.path.length < region.path.length &&
        r.path.every((k, i) => region.path[i] === k),
    );
    assert.equal(
      off,
      undefined,
      `${where}: ${region.path} is inside ${off?.path}`,
    );
    if (region.when === false) {
      assert.equal(drawn.anchors[node.anchor], undefined);
      continue;
    }
    if (
      region.path.at(-1) !== "child" ||
      nodeAt(config, region.path.slice(0, -1)).type !== "cutout"
    ) {
      const a = drawn.anchors[node.anchor];
      assert.deepEqual(
        region.box,
        [a.x, a.y, a.w, a.h],
        `${where}: ${region.path}`,
      );
    }
    if (region.type === "text")
      for (const line of region.lines) lines.push({ line, node });
    if (region.type === "cutout")
      assert.ok(
        drawn.svg.includes(`d="${region.outline}"`),
        `${where}: ${region.path}'s outline isn't in the drawing`,
      );
  }
  const matrices = lineMatrices(drawn.svg);
  assert.equal(matrices.length, lines.length, `${where}: text lines`);
  lines.forEach(({ line, node }, i) => {
    const [a, b, , , e, f] = matrices[i];
    const font = fonts[node.font] ?? Object.values(fonts)[0];
    const k = Math.hypot(a, b),
      cap = (font.capHeight * k) / 1,
      [x, y, w, h] = line.box;
    const at = `${where}: line "${line.text}"`;
    if (Math.abs(b) < 1e-9) {
      // set left to right: the baseline is the box's foot, the cap height its height
      near(x, e, `${at} x`);
      near(y + h, f, `${at} baseline`);
      near(h, cap, `${at} cap height`);
    } else if (b > 0) {
      // turned 90°: the baseline is the box's left side, the line running down from its top
      near(x, e, `${at} baseline`);
      near(y, f, `${at} start`);
      near(w, cap, `${at} cap height`);
    } else {
      // turned 270°: the baseline is the box's right side, the line running up from its foot
      near(x + w, e, `${at} baseline`);
      near(y + h, f, `${at} start`);
      near(w, cap, `${at} cap height`);
    }
  });
  return geo;
}

const TEXT = {
  title: "Brother, Can You Spare a Groove",
  artist: "Lorraine & the Loose Ends",
  author: "Ruth Okafor",
  site: "field notes",
  initial: "F",
};

for (const name of [
  "records",
  "books",
  "socials",
  "concerts",
  "indigo",
  "geometric",
]) {
  test(`examples/${name}.json: geometry equals the drawing with placeholders`, () => {
    const config = tagged(load(name)),
      gen = createGenerator(config);
    const { collection } = gen.compose(
      Array.from({ length: 6 }, (_, i) => ({ id: `${name}-${i}` })),
    );
    collection.forEach((item, n) => {
      for (const layout of Object.keys(config.layouts)) {
        const reads = gen.reads[layout];
        // even items give every field; odd items leave out every other one, drawn as placeholders
        const fields = Object.keys(reads.text);
        const given = {
          ...item,
          text: Object.fromEntries(
            fields
              .filter((_, i) => n % 2 === 0 || i % 2 === 0)
              .map((f) => [f, TEXT[f] ?? f.replace(/\d/g, " $& ")]),
          ),
          content: Object.fromEntries(
            Object.keys(reads.content)
              .filter(() => n % 2 === 0)
              .map((c) => [c, `/${c}.jpg`]),
          ),
          params: Object.fromEntries(
            Object.keys(reads.params).map((p) => [p, n % 4 === 0]),
          ),
        };
        const alternatives = Object.keys(reads.alternatives);
        for (const alt of alternatives.length ? alternatives : [null]) {
          const it = alt
            ? {
                ...given,
                design: {
                  ...item.design,
                  layouts: { ...item.design.layouts, [layout]: alt },
                },
              }
            : given;
          const geo = compare(gen, config, it, layout, config.fonts);
          assert.equal(geo.alternative, alt);
          assert.deepEqual(geo.size, config.sizes[layout]);
        }
      }
    });
  });
}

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
// a card with a required image, a param-driven node, turned text and a window cutout
const card = over(
  fill("main"),
  cutout({
    windowSlot: "window",
    content: "headshot",
    at: [0.25, 0.5],
    size: 0.4,
  }),
  cutout(
    { shape: "circle", content: "photo", at: [0.75, 0.3], size: 0.2 },
    fill("main"),
  ),
  edge({ side: "top", thickness: param("band", 0.1) }),
  box(
    { at: [0.5, 0.5], size: [0.45, 0.4] },
    text({
      field: "title",
      font: "display",
      size: 0.3,
      align: "centre",
      valign: "middle",
    }),
  ),
  box(
    { at: [0, 0], size: [0.08, 1], when: param("spine", false) },
    text({ field: "title", font: "display", rotate: 270 }),
  ),
  text({ field: "subtitle", optional: true, font: "display", rotate: 90 }),
  solid("a", { when: param("show") }),
);
const cardLook = {
  palette,
  roles: accentRoles(3, inks),
  fonts: { display: font },
  windows: ["circle", "square"],
  patterns: ["dots", "stripes"],
  layouts: { card: tagged({ layouts: { card } }).layouts.card },
  sizes: { card: [400, 300] },
};

test("geometry gives missing text and images as placeholders, and refuses a missing required param", () => {
  const gen = createGenerator(cardLook);
  const [item] = gen.compose([{ id: "x", params: { show: true } }]).collection;
  const geo = compare(gen, cardLook, item, "card", { display: font });
  const title = geo.regions.find((r) => r.field === "title" && !r.when);
  assert.deepEqual(
    title.lines.map((l) => l.text),
    ["title"],
  );
  assert.equal(title.missing, true);
  const headshot = geo.regions.find((r) => r.content === "headshot");
  assert.equal(headshot.missing, true);
  assert.equal(
    geo.regions.find((r) => r.content === "photo").missing,
    undefined,
  );
  assert.deepEqual(
    geo.problems.map((p) => [p.kind, p.field]),
    [
      ["text", "title"],
      ["content", "headshot"],
    ],
  );
  // an optional field that is missing has no lines
  assert.deepEqual(geo.regions.find((r) => r.field === "subtitle").lines, []);
  assert.throws(
    () => gen.geometry({ ...item, params: {} }, "card"),
    (e) =>
      /needs .*params "show"/.test(e.message) &&
      e.problems.some((p) => p.field === "show"),
  );
});

test("geometry gives a node that isn't drawn with the box it would have had, and nothing inside it", () => {
  const gen = createGenerator(cardLook);
  const [item] = gen.compose([
    {
      id: "x",
      text: { title: "Hi", subtitle: "There" },
      content: { headshot: "/h.jpg" },
      params: { show: false },
    },
  ]).collection;
  const geo = compare(gen, cardLook, item, "card", { display: font });
  const spine = geo.regions.find((r) => r.path.at(-1) === 5);
  assert.deepEqual(spine, {
    path: ["layouts", "card", "children", 5],
    type: "box",
    box: [0, 0, 32, 300],
    when: false,
  });
  assert.ok(!geo.regions.some((r) => r.path.length > 4 && r.path[3] === 5));
  const solidRegion = geo.regions.find((r) => r.type === "solid");
  assert.equal(solidRegion.when, false);
  // drawn, with its text turned 270°
  const on = compare(
    gen,
    cardLook,
    { ...item, params: { show: true, spine: true } },
    "card",
    { display: font },
  );
  assert.equal(on.regions.find((r) => r.path.at(-1) === 5).when, undefined);
  assert.ok(
    on.regions.some((r) => r.path.join() === "layouts,card,children,5,child"),
  );
  // a cutout's child is a region of its own, with the box its pattern or image is painted in
  const photo = geo.regions.findIndex((r) => r.content === "photo");
  assert.deepEqual(geo.regions[photo].box, [270, 60, 60, 60]);
  assert.deepEqual(geo.regions[photo + 1], {
    path: ["layouts", "card", "children", 2, "child"],
    type: "fill",
    slot: "main",
    box: [264, 54, 72, 72],
  });
});

test("geometry takes size, text, content and params, and refuses anything else", () => {
  const gen = createGenerator(cardLook);
  const [item] = gen.compose([{ id: "x", params: { show: true } }]).collection;
  const geo = gen.geometry(item, "card", {
    size: [800, 600],
    text: { title: "Wide" },
    content: { headshot: "/h.jpg" },
    params: { band: 0.2 },
  });
  assert.deepEqual(geo.size, [800, 600]);
  assert.deepEqual(geo.problems, []);
  assert.deepEqual(
    geo.regions.find((r) => r.type === "edge").box,
    [0, 0, 800, 600],
  );
  assert.deepEqual(
    geo.regions.find((r) => r.field === "title").lines.map((l) => l.text),
    ["Wide"],
  );
  assert.throws(
    () => gen.geometry(item, "card", { placeholders: true }),
    /placeholders/,
  );
  assert.throws(() => gen.geometry(item, "card", { id: "x" }), /"id"/);
  assert.throws(
    () => gen.geometry({ id: "x" }, "card"),
    /item "x" has no design; geometry doesn't compose/,
  );
  assert.throws(
    () => gen.geometry(item, "nope"),
    /not one of this generator's layouts/,
  );
});

// the Records look with its palette, patterns and slots removed
const records = load("records");
const {
  palette: _p,
  roles: _o,
  patterns: _r,
  slots: _s,
  ...sketchLook
} = records;
// the look with its layouts copied, to edit
const cloneLook = () => ({
  ...sketchLook,
  layouts: structuredClone(sketchLook.layouts),
});
const shift = {
  id: "second-shift",
  text: { title: "Second Shift", artist: "Clarice Odom" },
};

test("a look without a palette loads, and composes layout choices only", () => {
  const sketch = createGenerator(sketchLook);
  const [item] = sketch.compose([shift]).collection;
  assert.deepEqual(item.design, { seed: 986781, layouts: { sleeve: "right" } });
  const geo = sketch.geometry(item, "sleeve");
  assert.equal(geo.alternative, "right");
  assert.deepEqual(geo.regions[1], {
    path: ["layouts", "sleeve", "right", "parts", 0, 1],
    type: "fill",
    slot: "primary",
    box: [0, 0, 360, 600],
  });
  const disc = sketch.geometry(item, "disc").regions;
  assert.deepEqual(
    disc.find((r) => r.path.join() === "layouts,disc,children,3"),
    {
      path: ["layouts", "disc", "children", 3],
      type: "cutout",
      shape: "circle",
      box: [219, 219, 162, 162],
      outline: "M219 300A81 81 0 0 1 381 300A81 81 0 0 1 219 300Z",
    },
  );
  assert.deepEqual(sketch.vocabulary.colours, []);
  assert.deepEqual(sketch.vocabulary.patterns, []);
  // colour slots, patterns and slots are neither checked nor read
  createGenerator({
    ...sketchLook,
    slots: { nothing: ["nope"] },
    patterns: { bad: 3 },
  });
  const misspelt = cloneLook();
  misspelt.layouts.disc.children[0].colour = "nocolour";
  createGenerator(misspelt);
  // what geometry needs is checked
  const badShape = cloneLook();
  badShape.layouts.disc.children[0].shape = "blob";
  assert.throws(() => createGenerator(badShape), /blob/);
  const badFont = cloneLook();
  badFont.layouts.disc.children[4].child.font = "nofont";
  assert.throws(() => createGenerator(badFont), /nofont/);
  assert.throws(
    () => createGenerator({ ...sketchLook, sizes: { disc: [0, 1] } }),
    /sizes/,
  );
});

test("the palette leaves layout choices and geometry unchanged", () => {
  const sketch = createGenerator(sketchLook),
    full = createGenerator(records);
  const items = JSON.parse(
    readFileSync(
      new URL("../examples/records.collection.json", import.meta.url),
      "utf8",
    ),
  ).map(({ design, ...item }) => item);
  const many = [
    ...items,
    ...Array.from({ length: 10 }, (_, i) => ({ id: `r${i}` })),
  ];
  const bare = sketch.compose(many).collection,
    coloured = full.compose(many).collection;
  bare.forEach((item, n) => {
    const { seed, layouts } = coloured[n].design;
    assert.deepEqual(item.design, { seed, layouts });
    for (const layout of ["sleeve", "disc"]) {
      const a = sketch.geometry(item, layout),
        b = full.geometry(coloured[n], layout);
      assert.deepEqual(a, b, `${item.id} in ${layout}`);
      // a design of layout choices only in the look with the palette has the same geometry
      assert.deepEqual(full.geometry(item, layout), a);
    }
  });
  // an edit to the palette or the patterns changes no geometry
  const repainted = createGenerator({
    ...records,
    roles: { ...records.roles, ink: "#000000", paper: "#ffffff" },
    slots: { ...records.slots, primary: ["fan"] },
  });
  const item = repainted.compose([shift]).collection[0];
  assert.deepEqual(
    repainted.geometry(item, "sleeve"),
    sketch.geometry(bare[0], "sleeve"),
  );
  // a layout, a font or a size does
  assert.notDeepEqual(
    createGenerator({
      ...sketchLook,
      sizes: { ...sketchLook.sizes, sleeve: [500, 600] },
    }).geometry(bare[0], "sleeve"),
    sketch.geometry(bare[0], "sleeve"),
  );
});

test("without a palette: the calls that work and those that throw", () => {
  const sketch = createGenerator(sketchLook),
    full = createGenerator(records);
  const { collection, added } = sketch.compose([shift]);
  const [item] = collection;
  assert.deepEqual(added, ["second-shift"]);
  // a design of layout choices only is a whole design
  assert.deepEqual(
    sketch.compose(collection, { strict: true }).collection,
    collection,
  );
  assert.deepEqual(sketch.check(item.design), item.design);
  assert.deepEqual(
    sketch.choose([shift], "second-shift", item.design),
    collection,
  );
  assert.deepEqual(
    sketch.problems({ ...item, text: { title: "x", extra: "y" } }),
    [
      {
        item: "second-shift",
        layout: "sleeve",
        alternative: "right",
        kind: "text",
        field: "artist",
        problem: "missing",
      },
      {
        item: "second-shift",
        layout: "disc",
        kind: "text",
        field: "artist",
        problem: "missing",
      },
      {
        item: "second-shift",
        layout: "picture",
        kind: "text",
        field: "artist",
        problem: "missing",
      },
      { item: "second-shift", kind: "text", field: "extra", problem: "unread" },
    ],
  );
  assert.deepEqual(Object.keys(sketch.reads), ["sleeve", "disc", "picture"]);
  assert.throws(
    () => sketch.check({ seed: 1, layouts: { sleeve: "middle" } }),
    /"middle" is not an alternative/,
  );
  for (const call of [
    () => sketch.options(collection, "second-shift"),
    () => sketch.draw(item, "sleeve"),
    () => sketch.refit(collection),
    () => sketch.hex("paper"),
  ])
    assert.throws(call, { message: "the look has no palette" });
  // changes compares geometry when either look has no palette
  const coloured = full.compose([shift]).collection;
  assert.deepEqual(sketch.changes(collection, full), result());
  assert.deepEqual(full.changes(coloured, sketch), result());
  const resized = createGenerator({
    ...sketchLook,
    sizes: { ...sketchLook.sizes, disc: [500, 500] },
  });
  assert.deepEqual(
    sketch.changes(collection, resized).items.map((c) => c.layouts),
    [["disc"]],
  );
  const moved = cloneLook();
  moved.layouts.sleeve.right.parts[0][0] = 0.5;
  assert.deepEqual(
    full.changes(coloured, createGenerator(moved)).items.map((c) => c.layouts),
    [["sleeve"]],
  );
});

test("with a palette, a design without colours holds layout choices", () => {
  const full = createGenerator(records);
  const choices = { seed: 1234, layouts: { sleeve: "left" } };
  const item = { ...shift, design: choices };
  // compose: a draft with those choices pinned
  const { collection, added } = full.compose([item, { id: "next" }]);
  assert.deepEqual(added, ["second-shift", "next"]);
  assert.equal(collection[0].design.seed, 1234);
  assert.equal(collection[0].design.layouts.sleeve, "left");
  assert.ok(collection[0].design.colours);
  // the item after it is composed as after the whole design
  const after = full.compose([collection[0], { id: "next" }]).collection;
  assert.deepEqual(after[1], collection[1]);
  assert.throws(
    () => full.compose([item], { strict: true }),
    /compose \(strict\): an item has no design or an incomplete one: "second-shift"/,
  );
  // options: every design keeps the choices; there are no colours to keep
  const opts = full.options([item], "second-shift", { count: 3 });
  assert.equal(opts.length, 3);
  for (const d of opts) {
    assert.equal(d.seed, 1234);
    assert.equal(d.layouts.sleeve, "left");
  }
  assert.throws(
    () => full.options([item], "second-shift", { keep: ["colours"] }),
    /holds only layout choices/,
  );
  // problems: a draft with its alternative pinned
  assert.deepEqual(full.problems({ id: "x", design: choices }), [
    {
      item: "x",
      layout: "sleeve",
      alternative: "left",
      kind: "text",
      field: "title",
      problem: "missing",
    },
    {
      item: "x",
      layout: "sleeve",
      alternative: "left",
      kind: "text",
      field: "artist",
      problem: "missing",
    },
    {
      item: "x",
      layout: "disc",
      kind: "text",
      field: "title",
      problem: "missing",
    },
    {
      item: "x",
      layout: "disc",
      kind: "text",
      field: "artist",
      problem: "missing",
    },
    {
      item: "x",
      layout: "picture",
      kind: "text",
      field: "title",
      problem: "missing",
    },
    {
      item: "x",
      layout: "picture",
      kind: "text",
      field: "artist",
      problem: "missing",
    },
  ]);
  // check accepts it, checking only its layout choices, so choose stores it
  assert.deepEqual(full.check(choices), choices);
  assert.throws(
    () => full.check({ seed: 1, layouts: { sleeve: "middle" } }),
    /"middle"/,
  );
  assert.throws(
    () => full.check({ layouts: { sleeve: "left" } }),
    /whole-number seed/,
  );
  assert.deepEqual(full.choose([shift], "second-shift", choices), [item]);
  // draw refuses it as a draft; changes skips it; refit leaves it as it is
  assert.throws(
    () => full.draw(item, "sleeve"),
    /holds only layout choices; draw doesn't compose/,
  );
  assert.deepEqual(
    full.changes(
      [item],
      createGenerator({
        ...records,
        sizes: { sleeve: [1, 1], disc: [1, 1], picture: [1, 1] },
      }),
    ),
    result(),
  );
  assert.deepEqual(full.refit([item]), { collection: [item], renewed: [] });
  // a design that has base is checked whole
  assert.throws(() => full.check({ ...choices, base: "burnt" }), /patterns/);
  // geometry reads only layout choices
  assert.equal(full.geometry(item, "sleeve").alternative, "left");
});
