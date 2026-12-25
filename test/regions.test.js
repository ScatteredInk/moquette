import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createGenerator,
  lookup,
  param,
  cycle,
  cycleBy,
  pick,
  once,
  range,
  split,
  fill,
  solid,
  over,
  cutout,
  box,
  text,
  anchor,
  border,
  layers,
  ground,
  shape,
  repeat,
  row,
  rays,
  concentric,
  subdivide,
  ref,
} from "../src/index.js";
import { accentRoles } from "./look-roles.js";

// A pattern's regions hold any node, a pattern's or a layout's, and a shape holds a layout: shape and rays take a
// child, a cutout's child is any layout node, layout nodes in a pattern's regions draw the design's slots and see its
// counters, ref's name can be a value, and a lookup can stand for any child. The fixtures are small cards of a deck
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
const inks = {
  ink: "#141414",
  paper: "#f6f0e1",
  red: "#a8182a",
  gold: "#e3a92b",
};
const RED = "#a8182a",
  GOLD = "#e3a92b";
// a look whose layout `tile` fills the slot `face` with `face` (or the layout given), at `size`
const look = (patterns, extra = {}) => ({
  palette,
  roles: accentRoles(3, inks),
  patterns: { stripes: true, dots: true, ...patterns },
  layouts: { tile: fill("face") },
  sizes: { tile: [100, 100] },
  ...extra,
});
const make = (patterns, extra) => createGenerator(look(patterns, extra));
// an item whose design draws `patterns` in its slots, drawn in `layout`
const drawn = (gen, patterns = {}, params = {}, layout = "tile") => {
  const [item] = gen.compose([{ id: "card", params }]).collection;
  return gen.draw(
    {
      ...item,
      design: {
        ...item.design,
        patterns: { ...item.design.patterns, ...patterns },
      },
    },
    layout,
    { id: "t" },
  ).svg;
};
// the path data of every path filled with a colour
const filled = (svg, hex) =>
  [...svg.matchAll(new RegExp(`<path d="([^"]+)" fill="${hex}"/>`, "g"))].map(
    (m) => m[1],
  );

test("shape and rays take a child; JSON gives the same node", () => {
  assert.deepEqual(shape("heart", { size: 0.7 }, fill("pip")), {
    type: "shape",
    kind: "heart",
    size: 0.7,
    child: { type: "fill", slot: "pip" },
  });
  assert.deepEqual(shape("heart", { size: 0.7 }), {
    type: "shape",
    kind: "heart",
    size: 0.7,
  });
  assert.deepEqual(rays({ count: 8 }, ground("a")), {
    type: "rays",
    count: 8,
    child: { type: "ground", colour: "a" },
  });
  const node = shape("circle", { size: 0.5 }, solid("red"));
  const a = drawn(make({ face: node }, { slots: { face: ["face"] } }));
  const b = drawn(
    make(
      { face: JSON.parse(JSON.stringify(node)) },
      { slots: { face: ["face"] } },
    ),
  );
  assert.equal(a, b);
});

test("a shape's child is framed by the outline's bounding box, turned, mirrored and stretched with the shape", () => {
  const frame = (node, size) =>
    filled(
      drawn(
        make(
          { face: node },
          { slots: { face: ["face"] }, sizes: { tile: size || [100, 100] } },
        ),
      ),
      RED,
    );
  // a hexagon at half the cell: its box is narrower than it is tall
  assert.deepEqual(frame(shape("hexagon", { size: 0.5 }, solid("red"))), [
    "M28.35 25L71.65 25L71.65 75L28.35 75Z",
  ]);
  // a circle's box reaches its arcs' farthest points, not only their ends
  assert.deepEqual(frame(shape("circle", { size: 0.5 }, solid("red"))), [
    "M25 25L75 25L75 75L25 75Z",
  ]);
  // turned: the frame's origin follows the shape's top-left corner
  assert.deepEqual(
    frame(shape("square", { size: 0.5, rotate: 90 }, solid("red"))),
    ["M75 25L75 75L25 75L25 25Z"],
  );
  // mirrored
  assert.deepEqual(
    frame(shape("square", { size: 0.5, mirror: "x" }, solid("red"))),
    ["M75 25L25 25L25 75L75 75Z"],
  );
  // stretched to the cell's width and height
  assert.deepEqual(
    frame(
      shape("triangle", { size: 0.5, stretch: true }, solid("red")),
      [200, 100],
    ),
    ["M50 25L150 25L150 75L50 75Z"],
  );
  // fractions are of the frame
  assert.deepEqual(
    frame(
      shape(
        "square",
        { size: 0.5 },
        split("x", [
          [0.2, solid("red")],
          ["*", solid("gold")],
        ]),
      ),
    ),
    ["M25 25L35 25L35 75L25 75Z"],
  );
});

test("a turned shape's frame covers the whole outline", () => {
  const HEART = [
    ["M", 0, 0.425],
    ["L", -0.4, -0.005],
    ["A", 0.25, 1, 1, 0, -0.294],
    ["A", 0.25, 1, 1, 0.4, -0.005],
    ["Z"],
  ];
  const svg = drawn(
    make(
      {
        face: shape(
          "heart",
          { size: 0.9, rotate: 30, stroke: "ink", strokeWidth: 0.01 },
          solid("red"),
        ),
      },
      { slots: { face: ["face"] }, userShapes: { heart: HEART } },
    ),
  );
  const nums = (d) => d.match(/-?[\d.]+/g).map(Number);
  const [frame] = filled(svg, RED);
  const [x0, y0, x1, y1, , , x3, y3] = nums(frame);
  // the frame's axes, and every point of the outline in them
  const ux = [x1 - x0, y1 - y0],
    uy = [x3 - x0, y3 - y0],
    w = Math.hypot(...ux),
    h = Math.hypot(...uy);
  const edge = svg.match(/<path d="([^"]+)" fill="none"/)[1];
  const points = [];
  for (const [, c, args] of edge.matchAll(/([MLA])([^MLAZ]*)/g)) {
    const n = nums(args);
    points.push(c === "A" ? n.slice(5, 7) : n.slice(0, 2));
  }
  for (const [px, py] of points) {
    const u = ((px - x0) * ux[0] + (py - y0) * ux[1]) / w,
      v = ((px - x0) * uy[0] + (py - y0) * uy[1]) / h;
    assert.ok(u >= -0.02 && u <= w + 0.02, `${px},${py} along: ${u} of ${w}`);
    assert.ok(v >= -0.02 && v <= h + 0.02, `${px},${py} across: ${v} of ${h}`);
  }
  // the frame is as wide as the heart is, its edges touching the outline's farthest points
  assert.ok(Math.abs(w - 0.947 * 90) < 0.1 && Math.abs(h - 0.857 * 90) < 0.1);
});

test("a shape's child is clipped to its outline grown by a quarter pixel, and its edge is drawn over it", () => {
  const svg = drawn(
    make(
      {
        face: shape(
          "square",
          { size: 0.5, stroke: "gold", strokeWidth: 0.02 },
          solid("red"),
        ),
      },
      { slots: { face: ["face"] } },
    ),
  );
  assert.match(
    svg,
    /<clipPath id="t-0-k0"><path d="M24.75 24.75L75.25 24.75L75.25 75.25L24.75 75.25Z"\/><\/clipPath><g clip-path="url\(#t-0-k0\)"><path d="M25 25L75 25L75 75L25 75Z" fill="#a8182a"\/><\/g><path d="M25 25L75 25L75 75L25 75Z" fill="none" stroke="#e3a92b" stroke-width="2"/,
  );
  // without stroke, the edge takes colour; with neither, no edge is drawn
  const edged = (opts) =>
    drawn(
      make(
        {
          face: shape(
            "square",
            { size: 0.5, strokeWidth: 0.02, ...opts },
            solid("red"),
          ),
        },
        { slots: { face: ["face"] } },
      ),
    );
  assert.match(edged({ colour: "gold" }), /fill="none" stroke="#e3a92b"/);
  assert.doesNotMatch(edged({}), /fill="none"/);
});

test("each wedge of rays holds the child, in a frame turned along its ray", () => {
  const svg = drawn(
    make(
      { face: rays({ count: 4 }, solid("red")) },
      { slots: { face: ["face"] } },
    ),
  );
  const frames = filled(svg, RED);
  assert.equal(frames.length, 4);
  // x from the point along the middle of the wedge, as far as the farthest corner; y across, as wide as the wedge there
  assert.equal(frames[0], "M100 0L150 50L50 150L0 100Z");
  // the clip is the wedge, its point moved back so each side moves out a quarter pixel
  assert.match(svg, /<clipPath id="t-0-k0"><path d="M49.75 49.75L/);
  // a wedge of 180° or more holds nothing
  for (const count of [1, 2])
    assert.deepEqual(
      filled(
        drawn(
          make(
            { face: rays({ count }, solid("red")) },
            { slots: { face: ["face"] } },
          ),
        ),
        RED,
      ),
      [],
    );
});

test("each region's child gets the counters of the node that gives them: copy and column by wedge and ring", () => {
  const colours = (node) =>
    [
      ...drawn(make({ face: node }, { slots: { face: ["face"] } })).matchAll(
        /fill="(#a8182a|#e3a92b)"/g,
      ),
    ].map((m) => (m[1] === RED ? "r" : "g"));
  assert.deepEqual(
    colours(rays({ count: 6 }, solid(cycleBy("copy", "red", "gold")))),
    ["r", "g", "r", "g", "r", "g"],
  );
  assert.deepEqual(
    colours(
      concentric(
        { from: 0.5, ratio: 0.6, count: 3 },
        shape("circle", {}, solid(cycle("red", "gold"))),
      ),
    ),
    ["r", "g", "r"],
  );
  // a shape and layout nodes pass on what they were given: a lattice's cells by checker
  assert.deepEqual(
    colours(
      repeat(
        { lattice: "rect", across: 1, aspect: 0.5 },
        shape(
          "square",
          { size: 0.5 },
          over(solid(cycleBy("row", "red", "gold"))),
        ),
      ),
    ),
    ["r", "g"],
  );
  // a counter not given where a value counts by it is refused
  assert.throws(
    () =>
      make(
        { face: rays({ count: 6 }, solid(cycleBy("row", "red", "gold"))) },
        { slots: { face: ["face"] } },
      ),
    /patterns\.face\.child\.colour\.by: cycle counts by "row", which isn't counted here; the counters here are column, copy, depth/,
  );
  assert.throws(
    () =>
      make(
        {
          face: row(
            { size: 0.5 },
            split("x", [[cycleBy("row", 0.5, 0.2), solid("red")]]),
          ),
        },
        { slots: { face: ["face"] } },
      ),
    /patterns\.face\.child\.parts\[0\]\[0\]\.by: cycle counts by "row"/,
  );
});

test("layout nodes in a region draw the design's slots: a slot's pattern draws the same in every region", () => {
  const gen = make(
    {
      // a pip in every cell, half the design's inside pattern, half a colour by cell
      pips: layers(
        ground("paper"),
        repeat(
          { lattice: "square", across: 2 },
          shape(
            "circle",
            { size: 0.8 },
            split("y", [
              [0.5, fill("inside")],
              ["*", solid(cycleBy("column", "red", "gold"))],
            ]),
          ),
        ),
      ),
      inside: layers(
        ground("paper"),
        shape("circle", {
          size: range(0.2, 0.8),
          colour: pick("red", "gold"),
        }),
      ),
    },
    { slots: { face: ["pips"], inside: ["inside"] } },
  );
  assert.deepEqual(gen.vocabulary.slots.patterns, ["face", "inside"]);
  const svg = drawn(gen);
  // every region draws the inside pattern with the same choices: one size, one colour
  const sizes = [
    ...svg.matchAll(
      /<path d="M[-\d.]+ [-\d.]+A([\d.]+) [\d.]+ 0 0 1 [^"]+" fill="(#a8182a|#e3a92b)" stroke/g,
    ),
  ];
  assert.ok(sizes.length >= 4);
  assert.equal(new Set(sizes.map((m) => m[1])).size, 1);
  assert.equal(new Set(sizes.map((m) => m[2])).size, 1);
});

test("a cutout's child can be any layout node, framed by the outline's box; its own fill keeps today's box", () => {
  const layouts = {
    tile: cutout(
      { shape: "semi", size: 0.5 },
      split("y", [
        [0.5, solid("red")],
        ["*", fill("face")],
      ]),
    ),
    plain: cutout({ shape: "semi", size: 0.5 }, fill("face")),
    chosen: cutout(
      { shape: "semi", size: 0.5 },
      lookup("suit", { spade: fill("face"), heart: solid("gold") }),
    ),
  };
  const gen = make(
    {},
    {
      layouts,
      sizes: { tile: [200, 200], plain: [200, 200], chosen: [200, 200] },
    },
  );
  const [item] = gen.compose([{ id: "c" }]).collection;
  const boxes = (name, params = {}) =>
    gen
      .geometry({ ...item, params }, name)
      .regions.map((r) => [r.path.slice(2).join("/"), r.type, r.box]);
  assert.deepEqual(boxes("tile"), [
    ["", "cutout", [50, 50, 100, 100]],
    ["child", "split", [50, 100, 100, 50]],
    ["child/parts/0/1", "solid", [50, 100, 100, 25]],
    ["child/parts/1/1", "fill", [50, 125, 100, 25]],
  ]);
  assert.match(
    drawn(gen),
    /<clipPath id="t-0"><path d="M50 150A50 50 0 0 1 150 150Z"\/><\/clipPath><g clip-path="url\(#t-0\)"><rect x="50" y="100" width="100" height="25" fill="#a8182a"\/>/,
  );
  // a fill, given or chosen by a lookup, fills 1.2 × size about the centre
  assert.deepEqual(boxes("plain"), [
    ["", "cutout", [50, 50, 100, 100]],
    ["child", "fill", [40, 40, 120, 120]],
  ]);
  assert.deepEqual(boxes("chosen", { suit: "spade" }), [
    ["", "cutout", [50, 50, 100, 100]],
    ["child/values/spade", "fill", [40, 40, 120, 120]],
  ]);
  assert.deepEqual(boxes("chosen", { suit: "heart" }), [
    ["", "cutout", [50, 50, 100, 100]],
    ["child/values/heart", "solid", [50, 100, 100, 50]],
  ]);
  assert.deepEqual(gen.reads.chosen.params.suit, {
    required: true,
    values: ["spade", "heart"],
    closed: true,
  });
  // text inside a shape goes in a cutout
  assert.doesNotThrow(() =>
    make(
      {},
      {
        layouts: {
          tile: cutout(
            { shape: "circle" },
            over(fill("face"), text({ field: "title", optional: true })),
          ),
        },
      },
    ),
  );
});

test("a cutout showing its image draws no child: geometry gives the child's box and nothing inside, as draw", () => {
  const gen = make(
    {},
    {
      layouts: {
        tile: cutout(
          { shape: "circle", size: 0.5, content: "photo" },
          over(
            solid("red"),
            box({ at: [0, 0], size: [1, 1], anchor: "inner" }, solid("gold")),
          ),
        ),
      },
      sizes: { tile: [200, 200] },
    },
  );
  const [item] = gen.compose([{ id: "c" }]).collection;
  const shown = { ...item, content: { photo: "/photo.jpg" } };
  const regions = (it) =>
    gen
      .geometry(it, "tile")
      .regions.map((r) => [r.path.slice(2).join("/"), r.type, r.box]);
  assert.deepEqual(regions(shown), [
    ["", "cutout", [50, 50, 100, 100]],
    ["child", "over", [40, 40, 120, 120]],
  ]);
  assert.deepEqual(gen.geometry(shown, "tile").anchors, {});
  assert.deepEqual(gen.draw(shown, "tile").anchors, {});
  // without the image, the child is drawn, and its regions and anchors follow
  assert.equal(regions(item).length, 5);
  assert.deepEqual(
    Object.keys(gen.geometry(item, "tile").anchors),
    Object.keys(gen.draw(item, "tile").anchors),
  );
  assert.deepEqual(Object.keys(gen.draw(item, "tile").anchors), ["inner"]);
});

test("a stretched shape's clip grows a quarter pixel on each side, along each axis", () => {
  const svg = drawn(
    make(
      { face: shape("square", { size: 0.5, stretch: true }, solid("red")) },
      { slots: { face: ["face"] }, sizes: { tile: [200, 100] } },
    ),
  );
  assert.match(
    svg,
    /<clipPath id="t-0-k0"><path d="M49.75 24.75L150.25 24.75L150.25 75.25L49.75 75.25Z"\/>/,
  );
});

test("a cutout shaped by the design inside a pattern needs windows, and says so", () => {
  assert.throws(
    () =>
      make(
        { face: shape("circle", {}, cutout({ size: 0.5 }, solid("red"))) },
        { slots: { face: ["face"] } },
      ),
    /^Error: a pattern has a cutout shaped by the design: give the generator windows \(or motifs\)$/,
  );
  assert.throws(
    () => make({}, { layouts: { tile: cutout({}, fill("face")) } }),
    /^Error: a layout has a cutout shaped by the design/,
  );
});

test("ref's name can be a value, resolved in each region", () => {
  const gen = make(
    {
      red: { pattern: ground("red"), choice: false },
      gold: { pattern: ground("gold"), choice: false },
      patchwork: repeat(
        { lattice: "square", across: 2 },
        ref(
          lookup("suit", {
            spade: cycleBy("checker", "red", "gold"),
            heart: "gold",
          }),
          { depth: 1 },
        ),
      ),
    },
    { slots: { face: ["patchwork"] } },
  );
  const colours = (suit) =>
    [...drawn(gen, {}, { suit }).matchAll(/fill="(#a8182a|#e3a92b)"/g)].map(
      (m) => (m[1] === RED ? "r" : "g"),
    );
  const spade = colours("spade");
  assert.ok(spade.includes("r") && spade.includes("g"));
  assert.ok(colours("heart").every((c) => c === "g"));
  assert.deepEqual(gen.reads.tile.params.suit.values, ["spade", "heart"]);
  // a draft reads only the patterns its params choose
  const reading = make(
    {
      toned: {
        pattern: ground(lookup("tone", { warm: "red" })),
        choice: false,
      },
      plain: { pattern: ground("gold"), choice: false },
      pick: ref(lookup("suit", { spade: "toned", heart: "plain" }), {
        depth: 1,
      }),
    },
    { slots: { face: ["pick"] } },
  );
  assert.deepEqual(
    reading.problems({ id: "h", params: { suit: "heart" } }),
    [],
  );
  assert.deepEqual(
    reading
      .problems({ id: "s", params: { suit: "spade" } })
      .map((p) => p.field),
    ["tone"],
  );
  // every name must be a pattern; a param can't give it
  assert.throws(
    () => make({ face: ref(cycle("stripes", "nope"), { depth: 1 }) }),
    /patterns\.face\.name: "nope" is not a pattern to draw with ref/,
  );
  assert.throws(
    () => make({ face: ref(param("which"), { depth: 1 }) }),
    /patterns\.face\.name: ref's name must be a pattern's name, or a value whose names are written in the look .*; a param can't give it/,
  );
  assert.throws(
    () => make({ face: ref(range(0, 1), { depth: 1 }) }),
    /patterns\.face\.name: ref's name must be/,
  );
  // once and pick are written in the look; it recurses when a name it gives can reach it
  const deep = make(
    {
      nest: layers(
        ground("red"),
        shape(
          "circle",
          { size: 0.6 },
          ref(once(pick("nest", "stripes")), {
            depth: 3,
            else: ground("gold"),
          }),
        ),
      ),
    },
    { slots: { face: ["nest"] } },
  );
  assert.ok(drawn(deep).length > 0);
});

test("a lookup can stand for a pattern's child and an entry of layers, chosen by params alone", () => {
  const gen = make(
    {
      suited: layers(
        ground("paper"),
        lookup("suit", {
          spade: shape("circle", { colour: "red" }),
          heart: lookup("rank", { 1: solid("gold") }, ground("red")),
        }),
        repeat(
          { lattice: "square", across: 2 },
          lookup("suit", {
            spade: ground(param("tone")),
            heart: ground("gold"),
          }),
        ),
      ),
    },
    { slots: { face: ["suited"] } },
  );
  assert.match(drawn(gen, {}, { suit: "spade", tone: "red" }), /A50 50/);
  assert.ok(
    filled(drawn(gen, {}, { suit: "heart", rank: 1 }), GOLD).length > 4,
  );
  assert.deepEqual(
    filled(drawn(gen, {}, { suit: "spade", tone: "red" }), GOLD),
    [],
  );
  // only the chosen entry's reads count, for designs and drafts
  assert.deepEqual(gen.problems({ id: "h", params: { suit: "heart" } }), []);
  assert.deepEqual(
    gen.problems({ id: "s", params: { suit: "spade" } }).map((p) => p.field),
    ["tone"],
  );
  assert.deepEqual(Object.keys(gen.reads.tile.params), [
    "suit",
    "rank",
    "tone",
  ]);
});

test("text, anchors, a cutout's content and 'auto' parts are refused inside a pattern, naming the node", () => {
  const refused = (child, message) =>
    assert.throws(
      () =>
        make(
          {
            face: repeat({ lattice: "square", across: 2 }, child),
          },
          { slots: { face: ["face"] } },
        ),
      message,
    );
  refused(
    text({ field: "title" }),
    /patterns\.face\.child: text can't be drawn inside a pattern, where geometry can't report it; text inside a shape goes in a cutout/,
  );
  refused(
    over(solid("red"), anchor("here")),
    /patterns\.face\.child\.children\[1\]: anchor can't be drawn inside a pattern/,
  );
  refused(
    solid("red", { anchor: "here" }),
    /patterns\.face\.child\.anchor: an anchor can't be drawn inside a pattern/,
  );
  refused(
    cutout({ shape: "circle", content: "photo" }, fill("face")),
    /patterns\.face\.child\.content: a cutout's content can't be drawn inside a pattern/,
  );
  refused(
    shape(
      "circle",
      {},
      split("y", [
        ["auto", solid("red")],
        ["*", solid("gold")],
      ]),
    ),
    /patterns\.face\.child\.child\.parts\[0\]\[0\]: an 'auto' part can't be drawn inside a pattern/,
  );
  refused(
    lookup("suit", { spade: text({ field: "title" }) }),
    /patterns\.face\.child\.values\["spade"\]: text can't be drawn inside a pattern/,
  );
});

test("slots and window slots filled inside a pattern are the look's slots; reads count what is read in them", () => {
  const before = make(
    { pips: ground("paper") },
    { slots: { face: ["pips"] }, windows: ["circle", "square"] },
  );
  const patterns = {
    pips: layers(
      ground("paper"),
      repeat(
        { lattice: "square", across: 2 },
        cutout(
          { windowSlot: "pip", size: 0.8 },
          border({ slot: "trim", thickness: 2 }),
        ),
      ),
    ),
    toned: ground(param("tone", "red")),
  };
  const gen = make(patterns, {
    slots: { face: ["pips"], trim: ["toned"] },
    windows: ["circle", "square"],
  });
  assert.deepEqual(gen.vocabulary.slots, {
    patterns: ["face", "trim"],
    windows: ["pip"],
  });
  const [item] = gen.compose([{ id: "a" }]).collection;
  assert.equal(item.design.patterns.trim, "toned");
  assert.ok(["circle", "square"].includes(item.design.windows.pip));
  assert.deepEqual(gen.reads.tile.params.tone, {
    required: false,
    default: "red",
  });
  // a design made before the look gained them still fits, and is filled when drawn
  const [old] = before.compose([{ id: "a" }]).collection;
  assert.doesNotThrow(() => gen.check(old.design));
  assert.ok(gen.draw(old, "tile").svg.includes("<svg"));
  // without a palette, patterns aren't read
  const bare = createGenerator({
    layouts: { tile: fill("face") },
    patterns: look(patterns).patterns,
  });
  assert.deepEqual(bare.vocabulary.slots, { patterns: ["face"], windows: [] });
});

test("a pattern that can draw a slot again is not a choice for it; a slot left with none is refused", () => {
  // loop fills face, the slot that chooses it
  const gen = make(
    {
      loop: layers(
        ground("paper"),
        shape("circle", { size: 0.5 }, fill("face")),
      ),
    },
    { slots: { face: ["loop", "stripes", "dots"] } },
  );
  const designs = gen
    .compose(Array.from({ length: 8 }, (_, i) => ({ id: `c${i}` })))
    .collection.map((x) => x.design.patterns.face);
  assert.ok(!designs.includes("loop"));
  assert.throws(
    () =>
      gen.check({
        ...gen.compose([{ id: "c" }]).collection[0].design,
        patterns: { face: "loop" },
      }),
    /"loop" isn't one of the patterns allowed for "face"/,
  );
  // through another slot: back fills inner, whose pattern fills face again
  const through = make(
    {
      back: shape("circle", {}, fill("inner")),
      again: shape("square", {}, fill("face")),
    },
    {
      slots: { face: ["back", "stripes"], inner: ["again", "dots"] },
      layouts: { tile: over(fill("face"), fill("inner")) },
    },
  );
  assert.deepEqual(through.vocabulary.slots.patterns, ["face", "inner"]);
  for (const { design } of through.compose(
    Array.from({ length: 8 }, (_, i) => ({ id: `c${i}` })),
  ).collection) {
    assert.notEqual(design.patterns.face, "back");
    assert.notEqual(design.patterns.inner, "again");
  }
  // and through ref
  assert.throws(
    () =>
      make(
        {
          helper: { pattern: shape("circle", {}, fill("face")), choice: false },
          loop: layers(ground("paper"), ref("helper", { depth: 1 })),
        },
        { slots: { face: ["loop"] } },
      ),
    /the pattern slot "face" has no pattern to choose: every pattern it could choose can draw "face" again/,
  );
});

// the limits count every node drawn, with layout nodes in regions and the slot patterns they draw
test("the limits count layout nodes in a lattice's cells, each cell drawing its own choices", () => {
  const many = make(
    {
      face: repeat(
        { lattice: "square", across: 100 },
        over(...Array.from({ length: 30 }, () => solid(pick("red", "gold")))),
      ),
    },
    { slots: { face: ["face"] } },
  );
  assert.throws(
    () => drawn(many),
    /this drawing would write more than 250000 pattern nodes/,
  );
});

test("the limits allow the same cells without those layout nodes", () => {
  const few = make(
    { face: repeat({ lattice: "square", across: 100 }, solid("red")) },
    { slots: { face: ["face"] } },
  );
  assert.ok(drawn(few).length > 0);
});

test("the limits count every cell of a slot's pattern drawn in a lattice's cells", () => {
  const nested = make(
    {
      // 100 cells of 100, so that only all of them together, with 31 nodes in each, pass the limit
      outer: repeat({ lattice: "square", across: 10 }, fill("pip")),
      pip: repeat(
        { lattice: "square", across: 10 },
        layers(...Array.from({ length: 30 }, () => ground("red"))),
      ),
    },
    { slots: { face: ["outer"], pip: ["pip"] } },
  );
  assert.throws(
    () => drawn(nested),
    /this drawing would write more than 250000 pattern nodes/,
  );
});

test("the limits count subdivide's blocks through slots together", () => {
  const deep = make(
    {
      outer: subdivide({ depth: 8 }, fill("inner")),
      inner: subdivide({ depth: 10 }, ground("red")),
    },
    {
      slots: { face: ["outer"], inner: ["inner"] },
      sizes: { tile: [2000, 2000] },
    },
  );
  assert.throws(
    () => drawn(deep),
    /this drawing would write more than 250000 pattern nodes/,
  );
});

test("a ref back to a pattern through a border's corner in its region ends at its depth", () => {
  const loop = (depth) =>
    make(
      {
        face: layers(
          ground("red"),
          shape(
            "square",
            { size: 0.8 },
            border({
              slot: "edge",
              thickness: 4,
              corner: ref("face", { depth }),
            }),
          ),
        ),
      },
      { slots: { face: ["face"], edge: ["dots"] } },
    );
  // each level's four corners hold the face again, up to the depth
  assert.equal(filled(drawn(loop(1)), RED).length, 1 + 4);
  assert.equal(filled(drawn(loop(2)), RED).length, 1 + 4 + 16);
  assert.deepEqual(loop(2).reads.tile, {
    size: [100, 100],
    text: {},
    content: {},
    params: {},
    alternatives: {},
    variants: {},
  });
  // in a layout's own border
  const g = make(
    {
      loop: {
        pattern: layers(
          ground("a"),
          shape(
            "square",
            { size: 0.8 },
            border({
              slot: "edge",
              thickness: 4,
              corner: ref("loop", { depth: 2 }),
            }),
          ),
        ),
        choice: false,
      },
    },
    {
      slots: { edge: ["dots"] },
      layouts: {
        tile: border({
          slot: "edge",
          thickness: 10,
          corner: ref("loop", { depth: 2 }),
        }),
      },
    },
  );
  assert.ok(drawn(g).length > 0);
});

test("a ref inside other patterns' refs draws its pattern, whatever their depth", () => {
  const gen = make(
    {
      inner: { pattern: ground("red"), choice: false },
      middle: { pattern: ref("inner", { depth: 1 }), choice: false },
      outer: ref("middle", { depth: 1 }),
    },
    { slots: { face: ["outer"] } },
  );
  assert.equal(filled(drawn(gen), RED).length, 1);
});

test("a border's corner in a pattern's region keeps the counts of the refs around the region", () => {
  const corners = (patterns) =>
    filled(
      drawn(
        make(
          {
            ...patterns,
            face: layers(ground("paper"), ref("framed", { depth: 1 })),
          },
          { slots: { face: ["face"], edge: ["dots"] } },
        ),
      ),
      RED,
    ).length;
  const framed = (corner) => ({
    pattern: shape(
      "square",
      { size: 0.8 },
      border({ slot: "edge", thickness: 10, corner }),
    ),
    choice: false,
  });
  // a corner's ref to another pattern draws it, inside the ref to framed
  assert.equal(
    corners({
      framed: framed(ref("dot", { depth: 1 })),
      dot: { pattern: ground("red"), choice: false },
    }),
    4,
  );
  // a corner's ref back to framed counts the ref around the region, so it stops at depth 1
  assert.equal(
    corners({
      framed: framed(ref("framed", { depth: 1, else: ground("red") })),
    }),
    4,
  );
});

test("a look without these draws as before: a cutout's fill and a shape without a child", () => {
  const gen = make(
    { face: layers(ground("paper"), shape("circle", { colour: "red" })) },
    {
      slots: { face: ["face"] },
      layouts: { tile: cutout({ shape: "circle" }, fill("face")) },
    },
  );
  const svg = drawn(gen);
  assert.match(svg, /<clipPath id="t-0"><path d="M20 50A30 30/);
  assert.doesNotMatch(svg, /-k0/);
});

test("a pattern drawn outside a generator's draw refuses a layout node", async () => {
  const { paint } = await import("../src/unstable.js");
  assert.throws(
    () =>
      paint(
        shape("circle", {}, solid("red")),
        { w: 10, h: 10 },
        { colours: { red: RED }, seed: 1, id: "p" },
      ),
    /a layout node \("solid"\) in a pattern's region is drawn only by a generator's draw/,
  );
  // box nodes in a pattern take their at and size from the frame
  const gen = make(
    {
      face: shape(
        "square",
        { size: 0.5 },
        box({ at: [0.5, 0], size: [0.5, 1] }, solid("red")),
      ),
    },
    { slots: { face: ["face"] } },
  );
  assert.deepEqual(filled(drawn(gen), RED), ["M50 25L75 25L75 75L50 75Z"]);
});
