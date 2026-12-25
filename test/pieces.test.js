// Cuts: a drawing in strips, rings and wedges, each piece moved without being bent.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as moquette from "../src/index.js";
import { clipsJoined, layersOf, piecesBoxed } from "../src/layers.js";
import { fine, printed as printedFrom } from "./darkness-cases.js";
import { bentBack, cutBack, pieced, stripBack } from "./pieced.js";
import {
  bend,
  CUTS,
  LISTED,
  printed,
  seams,
  seamsShow,
} from "./perturb-cases.js";
import { pixelRows } from "./pixel.js";
import {
  drawn as alone,
  changed,
  changes,
  SIZE,
  svgOf,
} from "./small-cases.js";

const {
  beside,
  cutout,
  cycle,
  cycleBy,
  distance,
  fill,
  ground,
  layers,
  line,
  multiply,
  over,
  param,
  PATTERNS,
  perturb,
  PERTURBATIONS,
  ramp,
  range,
  reflect,
  repeat,
  row,
  shape,
  skew,
  slip,
  solid,
  spin,
  split,
  subdivide,
  toPng,
  turn,
} = moquette;

const dots = layers(
  ground("base"),
  repeat({ across: 4 }, shape("circle", { size: 0.7, colour: "a" })),
);
const spotted = layers(
  ground("base"),
  repeat(
    { across: 4 },
    shape("circle", { size: range(0.3, 0.9), colour: cycle("a", "b") }),
  ),
);
const drawn = (pattern, size = [160, 160], node, extra) =>
  bend(moquette, pattern, size, node, extra);
/** a look's own perturbation, applied as `mine` */
const own = (settings, ...moves) => ({
  perturbations: { mine: { settings, moves } },
});
const idsIn = (svg) => [...svg.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id);
/** the ids of an SVG are all different, and every one that is named is there */
const sound = (svg, what) => {
  const ids = idsIn(svg);
  assert.equal(new Set(ids).size, ids.length, `${what}: an id twice`);
  for (const [, a, b] of svg.matchAll(/url\(#([^)]+)\)|href="#([^"]+)"/g))
    assert.ok(ids.includes(a ?? b), `${what}: no ${a ?? b}`);
};
const flatRows = (rows) => Uint8Array.from(rows.flatMap((row) => [...row]));

for (const [name, svg] of Object.entries(seams(moquette)))
  test(`no line shows where pieces meet: ${name}`, async () => {
    for (const width of [240, 480]) {
      const far = seamsShow(
        flatRows(pixelRows(await toPng(svg, { width }))),
        width,
      );
      assert.ok(far <= 16, `${far} of 255 at ${width} pixels`);
    }
  });

/* each piece shows the drawing moved by the piece's move */
const flat = (overprint) =>
  cutout({
    shape: "square",
    at: [0.5, 0.5],
    size: [1, 1],
    colour: "a",
    overprint,
  });
const stripes = repeat({ lattice: "row", size: 0.12 }, ground(cycle("b", "c")));
const inShapes = (overprint) =>
  layers(
    ground("base"),
    repeat(
      { across: 2 },
      shape("circle", { size: 0.9 }, layers(stripes, flat(overprint))),
    ),
  );
const inBlocks = layers(
  ground("base"),
  subdivide(
    { depth: 3, rule: 0.01, ruleColour: "c" },
    layers(ground(cycle("base", "b")), flat("all")),
  ),
);
const children = {
  seigaiha: PATTERNS.seigaiha,
  "hankin-8": PATTERNS["hankin-8"],
  "dashes and outlines": layers(
    ground("b"),
    repeat(
      { across: 4 },
      layers(
        line(
          [
            [-0.5, -0.3],
            [0.5, 0.3],
          ],
          { colour: "base", width: 0.08, dash: [0.2, 0.1] },
        ),
        shape("star(5,2)", {
          size: 0.5,
          colour: "a",
          stroke: "base",
          strokeWidth: 0.05,
        }),
      ),
    ),
  ),
  "a split with a fill and a cutout": layers(
    ground("b"),
    repeat(
      { across: 2 },
      shape(
        "square",
        { size: 0.9 },
        split("x", [
          [0.35, solid("a")],
          [
            "*",
            over(
              fill({ pattern: "checker" }),
              cutout({
                shape: "circle",
                size: 0.5,
                at: [0.3, 0.4],
                colour: "c",
              }),
            ),
          ],
        ]),
      ),
    ),
  ),
  "cutouts that overprint inks in cells": inShapes("inks"),
  "cutouts that overprint all in cells": inShapes("all"),
  "a flat ink in blocks": inBlocks,
  "a sheet that overprints all": printed(moquette, "all"),
  "a turned checker": turn(20, PATTERNS.checker),
};
const ways = {
  slices: { along: 60, strength: 0.2, spacing: 0.17 },
  rings: { at: [0.3, 0.6], spacing: 0.19 },
  bookmatch: {},
  kaleidoscope: { mirrors: 4, along: 10 },
};
const steady = own(
  { along: 0, spacing: 0.1, strength: 0.1 },
  slip({
    along: "along",
    at: [0.5, 0.5],
    spacing: "spacing",
    by: multiply("strength", cycle(1, -1, 0.5)),
  }),
);
/** what a cut is called where its sums are done again: the library's random slices are steady ones here */
const as = (name) => (name === "slices" ? "mine" : name);
for (const [name, child] of Object.entries(children))
  for (const [way, settings] of Object.entries(ways))
    test(`a piece is the drawing moved: ${way} of ${name}`, async () => {
      // rings take the longest to compare
      const size = way === "rings" ? [90, 120] : [120, 160],
        svg = drawn(perturb(as(way), settings, child), size, {}, steady);
      sound(svg, name);
      const wrong = await pieced(
        drawn(child, size),
        svg,
        [
          (frame) =>
            cutBack({ name: as(way), settings }, frame, steady.perturbations),
        ],
        size,
      );
      // where four or more colours meet at a point the smoothing differs
      assert.ok(wrong < 0.006, `${(100 * wrong).toFixed(2)}% differ`);
    });
for (const overprint of ["inks", "all"])
  for (const [name, settings] of Object.entries(ways))
    test(`a fill that overprints ${overprint} is cut inside its films: ${name}`, async () => {
      const size = [120, 120],
        wrong = await pieced(
          drawn(dots, size, { overprint }),
          drawn(perturb(as(name), settings, dots), size, { overprint }, steady),
          [
            (frame) =>
              cutBack(
                { name: as(name), settings },
                frame,
                steady.perturbations,
              ),
          ],
          size,
        );
      assert.ok(wrong < 0.006, `${(100 * wrong).toFixed(2)}% differ`);
    });

// a circle about the middle is the same circle once it is cut, so what folds it folds the pieces into the same picture
for (const [name, ...fold] of [
  [
    "a comb that stops short",
    "comb",
    { strength: multiply(1, ramp(beside(0, [0, 0]), 0.6, 0.3)) },
  ],
  ["a strong fisheye", "fisheye", { strength: 2.5, at: [0.35, 0.6] }],
])
  for (const [cut, settings] of [
    ["rings", { spacing: 0.25 }],
    ["bookmatch", {}],
    ["kaleidoscope", {}],
  ])
    test(`pieces that a bend folds over themselves are painted whole: ${cut}, then ${name}`, async () => {
      const circle = shape("circle", { size: 0.8, colour: "a" }),
        pixels = async (pattern) =>
          flatRows(
            pixelRows(await toPng(svgOf(alone(pattern)), { width: 480 })),
          );
      const [whole, pieces] = [circle, perturb(cut, settings, circle)].map(
        (child) => pixels(perturb(...fold, child)),
      );
      assert.equal(changed(await whole, await pieces, 2 * SIZE, 3), 0);
    });

// a cut's pieces, and the cells that hold them, meet under a bend however many nodes stand between the two
const HOLDERS = {
  layers: (x) => layers(x),
  turn: (x) => turn(25, x),
  skew: (x) => skew(20, x),
  repeat: (x) => repeat({ across: 2 }, x),
  subdivide: (x) => subdivide({ depth: 1, min: 2 }, x),
  row: (x) => row({ size: 0.5 }, x),
  wrap: (x) => perturb("wrap", { round: 3 }, x),
};
/**
 * how many pixels of a picture of one colour, `a`, are of another, by more than 36 of 255: less is an edge smoothed. The middle of a wrap, where all its pieces come to a point,
 * is left out: each covers a part of a pixel there
 */
const offColour = async (pattern) => {
  const picture = async (body) =>
    flatRows(pixelRows(await toPng(svgOf(alone(body)))));
  return changes(
    await picture(ground("a")),
    await picture(pattern),
    SIZE,
    1,
  ).filter(
    ({ at, by }) =>
      by > 36 && Math.hypot(...at.map((n) => n + 0.5 - SIZE / 2)) > 5,
  ).length;
};
const holders = Object.keys(HOLDERS);
// a wrap goes round a wrap only with something between them
for (const [bent, settings] of [
  ["stir", { strength: 400 }],
  ["wrap", {}],
])
  for (const [i, first] of holders.entries())
    for (const then of new Set([
      first === "wrap" ? "turn" : first,
      holders[(i + 1) % holders.length],
    ]))
      test(`no line shows where pieces meet in ${then} in ${first} in a ${bent}`, async () => {
        // cells of strips take the longest to draw, so the cut there makes two pieces
        const cut =
            then === "wrap"
              ? perturb("bookmatch", {}, ground("a"))
              : perturb("slices", { spacing: 0.25 }, ground("a")),
          held = perturb(bent, settings, HOLDERS[first](HOLDERS[then](cut)));
        assert.match(alone(held), /<mask/);
        assert.equal(await offColour(held), 0);
      });

// a wrap shows where the cells of its own strip meet, cut or not, and an engrave needs ink
for (const name of LISTED.filter((n) => n !== "wrap" && n !== "engrave"))
  test(`no line shows where pieces of a bent or cut colour meet: ${name}`, async () => {
    const settings = {
        lift: { image: "inset" },
        drop: { holds: ground("a") },
        sprinkle: { holds: ground("a") },
      }[name],
      child = perturb(name, settings ?? {}, ground("a"));
    assert.equal(await offColour(perturb("kaleidoscope", {}, child)), 0);
  });

test("a cut in a small cell reaches as far as a cut round the cell has pieces turned", async () => {
  const held = perturb("kaleidoscope", { mirrors: 3 }, ground("a"));
  assert.equal(
    await offColour(
      perturb("bookmatch", { at: [0.3, 0.6] }, row({ size: 0.25 }, held)),
    ),
    0,
  );
});

const far = (x) => perturb("comb", { strength: 1 }, x),
  wide = (x) => perturb("slices", { along: 20, spacing: 0.5 }, x);
for (const [name, pattern] of [
  ["cut and then bent far", far(wide(ground("a")))],
  ["bent far and then cut", wide(far(ground("a")))],
])
  test(`no line shows where pieces meet in a wrap of what is ${name}`, async () => {
    assert.equal(await offColour(perturb("wrap", {}, pattern)), 0);
  });

test("an ink ends at the edge of the piece it is in, and doesn't print past it", async () => {
  // a sheet of ink slid so that parts of its sides come to lie beside what is bare
  const size = [160, 160],
    cut = { name: "mine", settings: { spacing: 0.1, strength: 0.0625 } },
    sheet = layers(
      ground("b"),
      cutout({
        shape: "square",
        at: [0.5, 0.5],
        size: [0.5, 1],
        colour: "a",
        overprint: "all",
      }),
    ),
    slid = perturb(cut.name, cut.settings, sheet),
    back = (frame) => cutBack(cut, frame, steady.perturbations),
    unbent = (frame) =>
      bentBack({ name: "wave", settings: { strength: -0.03 } }, frame);
  for (const [ways, pattern] of [
    [[back], slid],
    [[unbent, back], perturb("wave", { strength: 0.03 }, slid)],
  ]) {
    const svg = drawn(pattern, size, {}, steady),
      wrong = await pieced(drawn(sheet, size), svg, ways, size);
    assert.ok(wrong < 0.0002, `${(100 * wrong).toFixed(2)}% differ`);
  }
});

test("what is cut in one order isn't what is cut in the other, and each is the moves made one after another", async () => {
  const slices = { name: "mine", settings: { spacing: 0.25 } },
    comb = { name: "comb", settings: { strength: 0.06 } },
    make = ({ name, settings }, x) => perturb(name, settings, x),
    size = [160, 160];
  // a comb dragged the other way undoes itself
  const undone = { name: "comb", settings: { strength: -0.06 } },
    back = {
      [slices.name]: (frame) => cutBack(slices, frame, steady.perturbations),
      [comb.name]: (frame) => bentBack(undone, frame),
    };
  const of = [];
  for (const [first, last] of [
    [slices, comb],
    [comb, slices],
  ]) {
    const svg = drawn(make(last, make(first, dots)), size, {}, steady);
    sound(svg, `${first.name}, then ${last.name}`);
    of.push(svg);
    const wrong = await pieced(
      drawn(dots, size),
      svg,
      [back[last.name], back[first.name]],
      size,
    );
    assert.ok(wrong < 0.006, `${first.name}: ${(100 * wrong).toFixed(2)}%`);
  }
  assert.notEqual(...of);
});

test("two cuts, with a bend after them or without, show the drawing moved by each in turn", async () => {
  const cuts = [
      { name: "rings", settings: { spacing: 0.2 } },
      { name: "bookmatch", settings: {} },
    ],
    wave = { name: "wave", settings: { strength: 0.06 } },
    size = [160, 160];
  for (const nodes of [cuts, [...cuts, wave]]) {
    const svg = drawn(
      nodes.reduce((x, { name, settings }) => perturb(name, settings, x), dots),
      size,
    );
    sound(svg, nodes.length);
    const back = nodes.map(
      (node) => (frame) =>
        node === wave
          ? bentBack({ name: "wave", settings: { strength: -0.06 } }, frame)
          : cutBack(node, frame, {}),
    );
    const wrong = await pieced(drawn(dots, size), svg, back.reverse(), size);
    assert.ok(wrong < 0.006, `${(100 * wrong).toFixed(2)}% differ`);
  }
});

test("no sliver of a neighbour shows where a pattern's own edges lie on a cut", async () => {
  // squares an eighth of the region wide: every edge of a strip or a mirror runs along edges of theirs
  const squares = repeat(
      { lattice: "square", across: 8 },
      layers(
        ground(cycleBy("checker", "base", "a")),
        // its ends lie on the squares' edges
        line(
          [
            [-0.5, 0],
            [0.5, 0],
          ],
          { width: 0.1, colour: "c" },
        ),
      ),
    ),
    colours = [
      [0x1d, 0x2a, 0x6b],
      [0xff, 0x9f, 0x1c],
    ];
  // the pixels on both sides of a cut, but for those near a corner of a square or on its line
  const off = [3, 4, 5, 6, 14, 15, 16, 17],
    along = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((k) => off.map((n) => 20 * k + n)),
    down = along.flatMap((y) => [
      [79, y],
      [80, y],
    ]),
    across = (at) =>
      along.flatMap((x) => [
        [x, at - 1],
        [x, at],
      ]);
  // strips slid by whole squares, and squares mirrored in their own edges
  const cases = {
    slices: [
      perturb("mine", { spacing: 1 / 8, strength: 0.5 }, squares),
      [20, 40, 60, 80, 100, 120, 140].flatMap(across),
    ],
    bookmatch: [perturb("bookmatch", { turn: 0 }, squares), down],
    kaleidoscope: [
      perturb("kaleidoscope", { mirrors: 2, turn: 0 }, squares),
      [...down, ...across(80)],
    ],
  };
  for (const [name, [pattern, places]] of Object.entries(cases)) {
    const rows = pixelRows(await toPng(drawn(pattern, [160, 160], {}, steady)));
    for (const [x, y] of places) {
      const got = [...rows[y].subarray(4 * x, 4 * x + 3)];
      assert.ok(
        colours.some((c) => c.every((n, k) => Math.abs(n - got[k]) <= 3)),
        `${name}: ${got} at ${x}, ${y}`,
      );
    }
  }
});

test("nothing a wedge shows runs on past the middle, over the wedges across from it", async () => {
  // blue in the wedge that is shown, and beyond the mirrors that meet there, yellow
  const mirrors = 12,
    child = layers(
      ground("b"),
      shape("circle", { at: [0.75, 0.5], size: 0.5, colour: "base" }),
    ),
    cut = perturb("kaleidoscope", { mirrors, turn: 0 }, child),
    bent = perturb("tilt", { strength: 0.01 }, cut);
  for (const [name, pattern] of Object.entries({ cut, bent })) {
    const rows = pixelRows(
      await toPng(drawn(pattern, [160, 160]), { width: 640 }),
    );
    // round the middle, 5 to 30 units out, where all is blue
    for (let k = 0; k < 360; k++)
      for (const r of [5, 8, 12, 20, 30]) {
        const [x, y] = [Math.cos, Math.sin].map((f) =>
            Math.floor(4 * (80 + r * f((k * Math.PI) / 180))),
          ),
          got = [...rows[y].subarray(4 * x, 4 * x + 3)];
        assert.ok(got[0] < 60, `${name}: ${got} ${r} units out, at ${k}°`);
      }
  }
});

test("a cut that moves nothing, or whose pieces would be under 8 units thick, draws the child's own bytes", () => {
  const same = (pattern, size, extra) =>
    assert.equal(drawn(pattern, size, {}, extra), drawn(spotted, size));
  for (const name of ["slices", "rings"]) {
    same(perturb(name, { strength: 0 }, spotted));
    same(perturb(name, { spacing: 0.049 }, spotted));
    same(perturb(name, {}, spotted), [79, 200]);
    // a spacing worked out as less than 0 is as thin as can be
    same(perturb(name, { spacing: range(-1, -1) }, spotted));
    assert.notEqual(
      drawn(perturb(name, { spacing: 0.051 }, spotted)),
      drawn(spotted),
    );
  }
  // a thin strip of a layout isn't cut either
  for (const name of CUTS) same(perturb(name, {}, spotted), [300, 7]);
});

test("a piece keeps its number, and what is random in it, in a larger region", () => {
  // the shorter side stays, so the strips are as wide, and `at` is moved to the same place
  const places = (height) => {
    const svg = drawn(
      perturb("slices", { spacing: 0.25, at: [0.5, 80 / height] }, dots),
      [160, height],
    );
    return new Map(
      [
        ...svg.matchAll(
          /<path d="M\S+ ([-\d.]+)[^>]*><\/mask><g mask="[^"]*"><g [^>]*translate\((\S+) /g,
        ),
      ].map(([, top, by]) => [Number(top), by]),
    );
  };
  const [small, large] = [places(160), places(400)];
  assert.ok(small.size >= 4 && large.size > small.size);
  // the first strip of each runs on past the region
  for (const [top, by] of [...small].slice(1)) assert.equal(large.get(top), by);
});

test("values in a cut: each piece's own in by, counted by its number, and one for the region elsewhere", () => {
  const of = (by, extra = {}) =>
    drawn(
      perturb("mine", {}, dots),
      undefined,
      {},
      own({}, slip({ along: 0, at: [0.5, 0.5], spacing: 0.25, by, ...extra })),
    );
  // strips -2 to 1, from the top
  const slid = (svg) =>
    [
      ...svg.matchAll(
        /<g style="isolation:isolate"(?: transform="translate\((\S+) 0\)")?>/g,
      ),
    ].map(([, by]) => Number(by ?? 0));
  assert.deepEqual(slid(of(cycle(0.1, 0.2, 0.3))), [32, 48, 16, 32]);
  assert.deepEqual(slid(of(moquette.step(0, 0.1))), [-32, -16, 0, 16]);
  assert.equal(new Set(slid(of(range(-0.2, 0.2)))).size, 4);
  assert.equal(new Set(slid(of(0.1))).size, 1);
  // a spacing that varies is one number for them all
  const widths = [
    ...of(0.1, { spacing: range(0.2, 0.3) }).matchAll(
      /<path d="M\S+ (\S+)L\S+ \S+L\S+ (\S+)L[^>]*><\/mask>/g,
    ),
  ].map(([, top, bottom]) => Math.round(Math.abs(bottom - top)));
  assert.equal(new Set(widths.slice(1, -1)).size, 1);
});

test("a definition's cuts, listed or nested, are the same bytes, and so are those of `use`", () => {
  const listed = own(
    { slide: 0.1 },
    moquette.use("bookmatch"),
    moquette.use("slices", { strength: "slide", spacing: 0.25 }),
    moquette.use("wave"),
  );
  assert.equal(
    drawn(perturb("mine", {}, dots), undefined, {}, listed),
    drawn(
      perturb(
        "wave",
        {},
        perturb(
          "slices",
          { strength: 0.1, spacing: 0.25 },
          perturb("bookmatch", {}, dots),
        ),
      ),
    ),
  );
  // a look read from JSON draws the same
  const stored = JSON.parse(JSON.stringify(steady)),
    pattern = perturb("mine", {}, dots);
  assert.equal(
    drawn(JSON.parse(JSON.stringify(pattern)), undefined, {}, stored),
    drawn(pattern, undefined, {}, steady),
  );
});

test("alike cells cut alike are written once", () => {
  for (const name of ["rings", "bookmatch", "kaleidoscope"]) {
    const one = drawn(repeat({ across: 1 }, perturb(name, {}, dots)), [80, 80]),
      many = drawn(repeat({ across: 3 }, perturb(name, {}, dots)), [240, 240]);
    sound(many, name);
    assert.equal(
      many.split("<mask ").length,
      one.split("<mask ").length,
      `${name}: masks`,
    );
    assert.equal(many.match(/<use [^>]*x="/g).length, 8, name);
  }
});

for (const name of CUTS)
  test(`small, thin, turned and mirrored regions, and places outside, draw: ${name}`, async () => {
    for (const size of [
      [600, 40],
      [40, 600],
      [90, 90],
      [1, 1],
    ])
      await toPng(drawn(perturb(name, {}, PATTERNS.seigaiha), size));
    for (const pattern of [
      perturb(name, { at: [1.6, -0.4] }, dots),
      perturb(name, { spacing: 5, at: [0.2, 0.2] }, dots),
      turn(33, perturb(name, {}, dots)),
      shape("square", { mirror: "x" }, perturb(name, {}, dots)),
      shape("circle", { size: 0.9 }, perturb(name, {}, dots)),
      subdivide({ depth: 2 }, perturb(name, {}, dots)),
    ]) {
      if (pattern.settings?.spacing && !PERTURBATIONS[name].settings.spacing)
        continue;
      const svg = drawn(pattern);
      sound(svg, name);
      assert.ok(!/NaN|Infinity|undefined/.test(svg), name);
      await toPng(svg);
    }
  });

test("what can't be cut is refused, naming the setting", () => {
  const near = moquette.bump(distance([0.5, 0.5]), 0.4);
  const refused = (pattern, message, extra) =>
    assert.throws(() => drawn(pattern, undefined, {}, extra), message);
  for (const [name, settings, message] of [
    [
      "slices",
      { strength: near },
      /slices' strength must be one number for each strip, not a relief/,
    ],
    [
      "rings",
      { strength: near },
      /rings' strength must be one number for each ring, not a relief/,
    ],
    ["slices", { spacing: 0 }, /slices' spacing must be above 0/],
    ["rings", { spacing: -1 }, /rings' spacing must be above 0/],
    [
      "kaleidoscope",
      { mirrors: 0 },
      /kaleidoscope's mirrors must be a whole number from 1 to 24/,
    ],
    [
      "kaleidoscope",
      { mirrors: 2.5 },
      /kaleidoscope's mirrors must be a whole number from 1 to 24/,
    ],
    [
      "kaleidoscope",
      { mirrors: 25 },
      /kaleidoscope's mirrors must be a whole number from 1 to 24/,
    ],
    ["bookmatch", { strength: 1 }, /no setting "strength"/],
    ["slices", { strength: param("slide", "far") }, /strength/],
  ])
    refused(perturb(name, settings, dots), message);
  const mine = perturb("mine", {}, dots),
    mirror = reflect({ at: [0.5, 0.5], along: 0, mirrors: 1 });
  refused(mine, /no option "by"/, own({}, { ...mirror, by: 1 }));
  refused(
    mine,
    /mirrors: must be a whole number from 1 to 24/,
    own({}, { ...mirror, mirrors: 0 }),
  );
  refused(
    mine,
    /by: must be one number for each ring, not a relief/,
    own({}, spin({ at: [0.5, 0.5], spacing: 0.2, by: near })),
  );
  // given by a value they are the nearest that will do
  const mirrors = (n) => drawn(perturb("kaleidoscope", { mirrors: n }, dots));
  assert.equal(mirrors(range(99, 99)), mirrors(24));
  assert.equal(mirrors(range(2.6, 2.6)), mirrors(3));
});

test("pieces bent past the limit on work are refused, saying that there may be fewer of them", () => {
  const cut = perturb(
      "kaleidoscope",
      { mirrors: 3 },
      perturb("rings", { spacing: 0.3 }, PATTERNS.asanoha),
    ),
    // most of what may be done has been, by other nodes
    budget = () => ({ n: 0, work: 39_000_000 });
  assert.ok(alone(cut, { budget: budget() }));
  assert.throws(() => alone(perturb("stir", {}, cut), { budget: budget() }), {
    message:
      /limit on work .*; lower across or depth, cut it into fewer pieces, with a larger spacing, fewer mirrors or one cut less, or bend less of the drawing$/,
  });
});

// what lies under a drawing, seen along the cuts at a quarter and a half of its size: 0.25 and 0.47 of a pixel a unit
for (const [name, node, off] of [
  ["slices", perturb("slices", { along: 23 }, ground("a")), 1],
  ["rings", perturb("rings", { at: [0.43, 0.38] }, ground("a")), 1],
  ["bookmatch", perturb("bookmatch", { along: 67 }, ground("a")), 1],
  ["kaleidoscope", perturb("kaleidoscope", { along: 7 }, ground("a")), 3],
  [
    "slices in a stir",
    perturb("stir", {}, perturb("slices", { along: 23 }, ground("a"))),
    4,
  ],
])
  test(`no line shows along the cuts of a small picture: ${name}`, async () => {
    const size = [400, 300],
      svg = drawn(node, size);
    for (const width of [100, 188]) {
      const rows = pixelRows(await toPng(svg, { width })),
        own = rows[2].subarray(8, 11);
      let most = 0;
      for (const row of rows.slice(2, -2))
        for (let x = 8; x < 4 * (width - 2); x++)
          if (x % 4 < 3) most = Math.max(most, Math.abs(row[x] - own[x % 4]));
      assert.ok(most <= off, `${most} of 255 at ${width} px`);
    }
  });

test("a piece runs far under the next only where that is painted all over", () => {
  // the first of two halves meets the other half way down a square of 100
  const reach = (child) => {
      const svg = drawn(perturb("bookmatch", { along: 0 }, child), [100, 100]);
      return Math.max(
        ...[...svg.matchAll(/<mask[^>]*><path d="([^"]*)" fill="#fff"/g)].map(
          ([, d]) => {
            const y = [...d.matchAll(/ (-?[\d.]+)/g)].map(([, n]) => +n);
            return Math.min(Math.max(...y) - 50, 50 - Math.min(...y));
          },
        ),
      );
    },
    spot = shape("circle", { size: 0.7, colour: "a" });
  assert.equal(reach(layers(ground("base"), spot)), 6);
  assert.equal(reach(layers(spot, ground("base"))), 6);
  assert.equal(reach(turn(20, layers(ground("base"), spot))), 6);
  for (const bare of [
    spot,
    layers({ ...ground("base"), opacity: 0.5 }, spot),
    layers(shape("square", { size: 0.98, colour: "base" }), spot),
    perturb("drop", { holds: false }, layers(ground("base"), spot)),
    shape("circle", { size: 0.9 }, layers(ground("base"), spot)),
  ])
    assert.equal(reach(bare), 1);
});

test("pieces that a wrap is still to roll end where its strip does", async () => {
  // on a page twice as large a unit is half the size, so what runs under by units is where it was meant to be
  const rows = async (size) => {
      const child = layers(
        ground("base"),
        repeat({ across: 4 }, shape("circle", { size: 0.7, colour: "a" })),
      );
      const svg = drawn(
        perturb(
          "drop",
          { holds: ground("c") },
          perturb(
            "wrap",
            {},
            perturb("drop", {}, perturb("bookmatch", {}, child)),
          ),
        ),
        [size, size],
      );
      return pixelRows(await toPng(svg, { width: 160 }));
    },
    [small, large] = [await rows(160), await rows(320)],
    differs = (x, y) => Math.abs(small[y][4 * x] - large[y][4 * x]) > 60;
  let solid = 0;
  for (let y = 0; y < 159; y++)
    for (let x = 0; x < 159; x++)
      if (
        differs(x, y) &&
        differs(x + 1, y) &&
        differs(x, y + 1) &&
        differs(x + 1, y + 1)
      )
        solid++;
  assert.ok(solid < 40, `${solid}`);
});

// resvg stops at each of these on a canvas of the picture's size, at a mask outside it
for (const [size, across, name, settings] of [
  [[107, 95], 2, "rings", { at: [0.48, 0.9], strength: 142, spacing: 0.25 }],
  [[133, 79], 1, "bookmatch", { at: [0.89, 0.79], along: 33, turn: 47 }],
  [
    [72, 156],
    2,
    "kaleidoscope",
    { at: [0.67, 0.22], along: 161, turn: 90, mirrors: 2 },
  ],
])
  test(`toPng draws layers that a piece takes far out of the picture: ${name}`, async () => {
    const child = layers(
        ground("base"),
        repeat(
          { across },
          shape("circle", { size: 0.9 }, layers(stripes, flat("all"))),
        ),
      ),
      wrong = await pieced(
        drawn(child, size),
        drawn(perturb(name, settings, child), size),
        [(frame) => cutBack({ name, settings }, frame, {})],
        size,
        2,
      );
    assert.ok(wrong < 0.006, `${(100 * wrong).toFixed(2)}% differ`);
  });

// rays reach out of the picture in every wedge, twenty times its size and more in all
for (const name of ["burst", "sunrise"])
  test(`shapes that reach far out of a piece take no more room in toPng than the piece: ${name}`, async () => {
    const size = [148, 210],
      child = PATTERNS[name],
      cut = { name: "kaleidoscope", settings: {} },
      svg = drawn(perturb(cut.name, cut.settings, child), size),
      wrong = await pieced(
        drawn(child, size),
        svg,
        [(frame) => cutBack(cut, frame, {})],
        size,
      );
    assert.ok(wrong < 0.006, `${name}: ${(100 * wrong).toFixed(2)}% differ`);
    const rows = pixelRows(await toPng(svg, { width: 740 }));
    assert.equal(rows.length, 1050);
  });

// a wrap's outer ring is written once and turned, far out of the picture, and a clip in a clip is a layer in a layer of each
// wedge: with a bent hole, the hole's in the ring's; with a turn round the cut, the ring's in the wrap's own edge
const spot = shape("circle", { size: 0.6, colour: "b" }),
  rolled = (child) => perturb("wrap", { at: [0.2, 0.8], round: 3 }, child);
for (const [name, node] of [
  [
    "a bent hole",
    perturb(
      "kaleidoscope",
      {},
      rolled(
        layers(ground("a"), perturb("drop", { holds: ground("c") }, spot)),
      ),
    ),
  ],
  [
    "and in a turn",
    turn(30, perturb("kaleidoscope", { mirrors: 2, along: 120 }, rolled(spot))),
  ],
])
  test(`a kaleidoscope round a wrap is drawn, though its rings reach far out: ${name}`, async () => {
    const rows = pixelRows(
        await toPng(drawn(node, [240, 240]), { width: 480 }),
      ),
      colour = (y, x) => rows[y].subarray(4 * x, 4 * x + 3);
    // half a turn makes no difference to it; a layer that is cut isn't cut alike on both sides
    let wrong = 0,
      shown = 0;
    for (let y = 0; y < 480; y++)
      for (let x = 0; x < 240; x++) {
        const [one, other] = [colour(y, x), colour(479 - y, 479 - x)];
        if (one[0] > 230 && one[1] > 200) shown++;
        if (one.some((v, k) => Math.abs(v - other[k]) > 40)) wrong++;
      }
    assert.ok(shown > 0.05 * 480 * 240, "the hole isn't drawn");
    assert.ok(wrong < 0.005 * 480 * 240, `${wrong} pixels differ`);
  });

test("a clip in a clip is joined to it, in its own frame", () => {
  const clip = (id, by, more = "") =>
      `<clipPath${by ? ` clip-path="url(#${by})"` : ""} id="${id}"><path d="M0 0h9v9z"${more}/></clipPath>`,
    svg = (body) =>
      `<svg>${clip("p")}${clip("q")}${clip("r", "q")}${body}</svg>`,
    inP = (body, more = "") => svg(`<g clip-path="url(#p)"${more}>${body}</g>`),
    path = (by) => `<path d="M1 1h2v2z" clip-path="url(#${by})"/>`,
    joined = (from, to) => assert.equal(clipsJoined(inP(from)), svg(to));
  joined(
    `${path("q")}<g fill="red">${path("q")}</g><path d="M1 1h2z"/>`,
    `<g>${clip("q-in-p", "p")}${path("q-in-p")}<g fill="red">${path("q-in-p")}</g><path d="M1 1h2z" clip-path="url(#p)"/></g>`,
  );
  // a clip path that is itself clipped
  joined(
    path("r"),
    `<g>${clip("q-in-p", "p")}${clip("r-in-p", "q-in-p")}${path("r-in-p")}</g>`,
  );
  // one round what is moved, and round a copy of what holds a clip
  const at = "p-at-1_0_0_1_2_3",
    there = clip(at, "", ' transform="matrix(1 0 0 1 -2 -3)"');
  joined(
    `<g transform="translate(2 3)">${path("q")}</g>`,
    `<g>${there}<g transform="translate(2 3)">${clip(`q-in-${at}`, at)}${path(`q-in-${at}`)}</g></g>`,
  );
  const held = `<defs><g id="h">${path("q")}</g></defs>`;
  assert.equal(
    clipsJoined(svg(`${held}<g clip-path="url(#p)"><use href="#h"/></g>`)),
    svg(`${held}<g><g><g>${clip("q-in-p", "p")}${path("q-in-p")}</g></g></g>`),
  );
  // an id that is taken isn't given again
  const taken = clip("q-in-p");
  joined(
    `${taken}${path("q")}`,
    `<g>${taken}${clip("q-in-p-", "p")}${path("q-in-p-")}</g>`,
  );
  // anything beside it that may draw, and isn't known, leaves the clip where it is
  for (const beside of ["<text>a</text>", `<a>${path("q")}</a>`, "<b/>"]) {
    const drawing = inP(`${path("q")}${beside}`);
    assert.equal(clipsJoined(drawing), drawing);
  }
  for (const same of [
    inP('<path d="M1 1h2z"/>'),
    inP(`${path("q")}<path style="clip-path:url(#r)" d="M1 1h2z"/>`),
    inP(`<!-- <g> -->${path("q")}<!-- </g> -->`),
    inP(`<style>path{clip-path:none}</style>${path("q")}`),
    inP(
      `${clip("s").replace("<clipPath", '<clipPath transform="scale(2)"')}${path("s")}`,
    ),
    inP(
      `${clip("s").replace("<clipPath", '<clipPath clipPathUnits="objectBoundingBox"')}${path("s")}`,
    ),
    inP(`<g transform="skewX(9)">${path("q")}</g>`),
    inP(path("q"), ' opacity=".5"'),
    inP(`<g mask="url(#m)">${path("q")}</g>`),
  ])
    assert.equal(clipsJoined(same), same);
});

test("a piece with layers in it is measured in toPng as no larger than what it shows", () => {
  // what lies past the region's edge is in a layer of its own, clipped to outside the region; in a turned piece the box
  // round it is larger, but what shows of it isn't
  const nested = JSON.parse(
      JSON.stringify(PATTERNS.nested).replaceAll('"$motif"', '"square"'),
    ),
    { measured } = piecesBoxed(
      drawn(perturb("kaleidoscope", {}, nested), [740, 1050]),
    );
  assert.deepEqual(layersOf(measured, true).growth, [1, 0, 0, 1]);
});

test("a piece with layers that resvg would stop at is drawn", async () => {
  // in a long strip, layers in the copy the halves share lie many times its width away from one of them
  const far = layers(
      ground("a"),
      repeat(
        { across: 1 },
        shape(
          "circle",
          { size: 0.94 },
          layers(
            ground("b"),
            shape("square", { size: 1.39, rotate: 30, colour: "c" }),
          ),
        ),
      ),
    ),
    settings = { at: [-0.17, 1.06], along: 171.93 },
    strip = drawn(perturb("bookmatch", settings, far), [42, 456]),
    rows = pixelRows(await toPng(strip)),
    colours = new Set(rows.map((row) => [...row.subarray(80, 84)].join()));
  assert.equal(rows.length, 456);
  assert.ok(colours.size > 1, "nothing is drawn");
});

test("a piece of a piece is masked and drawn no larger than it shows", () => {
  const size = [240, 320],
    // how many times the picture's size the boxes of a kind of tag are together
    covered = (svg, tag) =>
      [...svg.matchAll(new RegExp(`<${tag}\\b[^>]*`, "g"))].reduce(
        (sum, [its]) => {
          const [w = 0, h = 0] = ["width", "height"].map((k) =>
            Number(its.match(new RegExp(` ${k}="([^"]*)"`))?.[1] ?? 0),
          );
          return sum + (w * h) / (size[0] * size[1]);
        },
        0,
      ),
    twice = (first, then) =>
      drawn(perturb(then, {}, perturb(first, {}, dots)), size);
  const masks = covered(twice("rings", "kaleidoscope"), "mask"),
    drawnIn = covered(piecesBoxed(twice("rings", "slices")).svg, "filter");
  assert.ok(masks < 4, `masks of ${masks} pictures`);
  assert.ok(drawnIn > 0 && drawnIn < 16, `layers of ${drawnIn} pictures`);
});

/* cuts and an image printed through the pattern */
const inked = async (svg) => {
  // how much of each square of twenty units is ink, "a", on "b"
  const rows = pixelRows(await toPng(svg, { width: 480 })),
    out = [];
  for (let j = 0; j < 8; j++)
    for (let i = 0; i < 8; i++) {
      let n = 0;
      for (let y = 60 * j; y < 60 * j + 60; y++)
        for (let x = 60 * i; x < 60 * i + 60; x++)
          if (rows[y][4 * x + 1] < 198) n++;
      out.push(n / 3600);
    }
  return out;
};
const furthest = (a, b) => Math.max(...a.map((n, i) => Math.abs(n - b[i])));
const image = { image: "inset" };
const engraved = (x) => perturb("engrave", image, x);
for (const [name, settings] of Object.entries(ways)) {
  const { dots: child } = fine(moquette, 24),
    cut = (x) => perturb(name, settings, x),
    /** how much more or less ink a drawing has than the uncut one, where it differs most */
    farFromWhole = async (pattern) => {
      const svg = printedFrom(moquette, pattern);
      sound(svg, name);
      return furthest(
        await inked(printedFrom(moquette, engraved(child))),
        await inked(svg),
      );
    };
  test(`an image stays where it is, as dark, over pieces that are cut before it is printed: ${name}`, async () => {
    const far = await farFromWhole(engraved(cut(child)));
    assert.ok(far < 0.1, `${far} more or less ink`);
  });
  test(`an image is cut with the pattern it is printed through: ${name}`, async () => {
    assert.ok((await farFromWhole(cut(engraved(child)))) > 0.15);
  });
}

const slices = (x) => perturb("slices", {}, x),
  wave = (x) => perturb("wave", {}, x),
  drop = (x) => perturb("drop", { holds: ground("c") }, x);
for (const [name, print] of [
  ["a cut round a bend", (x) => engraved(slices(wave(x)))],
  ["a hole and a bend round a cut", (x) => engraved(drop(wave(slices(x))))],
  ["a cut, and then in one", (x) => slices(engraved(drop(slices(x))))],
])
  test(`a printed image goes round ${name}`, () => {
    sound(printedFrom(moquette, print(fine(moquette, 16).stripes)), name);
  });
test("a printed image doesn't go round a cut of what is cut and bent, or has a hole", () => {
  const { stripes: child } = fine(moquette, 32);
  for (const pattern of [
    engraved(slices(wave(slices(child)))),
    engraved(slices(drop(child))),
  ])
    assert.throws(() => printedFrom(moquette, pattern), {
      message:
        'layout "one": engrave at patterns.drawn can\'t go round a cut that is itself round a hole, or round another cut with a bend between them; put it inside the last cut, or leave the hole or a cut out',
    });
});

/* cuts and a wrap, in either order */
const rolledUp = { name: "wrap", settings: { round: 4 } };
for (const [name, settings] of Object.entries(ways)) {
  const cut = { name: as(name), settings },
    size = [160, 160],
    back = (frame) => cutBack(cut, frame, steady.perturbations);
  test(`a cut after a wrap moves pieces of the rolled picture: ${name}`, async () => {
    const rolled = perturb("wrap", rolledUp.settings, spotted),
      svg = drawn(perturb(cut.name, settings, rolled), size, {}, steady);
    sound(svg, name);
    const wrong = await pieced(drawn(rolled, size), svg, [back], size);
    assert.ok(wrong < 0.006, `${(100 * wrong).toFixed(2)}% differ`);
  });
  test(`a cut before a wrap moves pieces of the strip: ${name}`, async () => {
    const rolled = perturb("wrap", rolledUp.settings, spotted),
      strip = perturb(cut.name, settings, spotted),
      svg = drawn(perturb("wrap", rolledUp.settings, strip), size, {}, steady);
    sound(svg, name);
    const wrong = await pieced(
      drawn(rolled, size),
      svg,
      [(frame) => stripBack(cut, rolledUp, frame, steady.perturbations)],
      size,
    );
    // what comes from nearer the middle is compared with a smaller drawing of it
    assert.ok(wrong < 0.01, `${(100 * wrong).toFixed(2)}% differ`);
  });
}
