// Holes: a drawing parts round an outline, which is cut out of it and may hold a pattern. What is drawn, what it holds, what
// is read of it, and what is refused. The pushes and cuts themselves are in outlines.test.js, and the drawings pinned with
// those of the other perturbations.
import assert from "node:assert/strict";
import { test } from "node:test";
import { boxOf, pathCommands } from "../src/bend.js";
import * as moquette from "../src/index.js";
import { bend, printed } from "./perturb-cases.js";
import { pixel, pixelRows } from "./pixel.js";
import { drawn as sized, svgOf } from "./small-cases.js";

const { createGenerator, cycle, each, fill, ground, hole } = moquette;
const { layers, line, lookup, over, param, PATTERNS, perturb } = moquette;
const { pick, range, ref, repeat, row, shape, solid } = moquette;
const { subdivide, toPng, turn, use } = moquette;

const COLOURS = {
  base: "#1d2a6b",
  a: "#ff9f1c",
  b: "#f2ee6a",
  c: "#e0368a",
  under: "#8fd3c8",
};
const rgb = (name) =>
  [1, 3, 5].map((i) => Number.parseInt(COLOURS[name].slice(i, i + 2), 16));
const dots = layers(
  ground("base"),
  repeat({ across: 4 }, shape("circle", { size: 0.7, colour: "a" })),
);
const SHAPES = {
  crescent: [
    ["M", 0, -0.5],
    ["A", 0.5, 1, 1, 0, 0.5],
    ["A", 0.6, 0, 0, 0, -0.5],
    ["Z"],
  ],
  ring: [
    ["M", -0.5, 0],
    ["A", 0.5, 0, 1, 0.5, 0],
    ["A", 0.5, 0, 1, -0.5, 0],
    ["Z"],
    ["M", -0.3, 0],
    ["A", 0.3, 0, 0, 0.3, 0],
    ["A", 0.3, 0, 0, -0.3, 0],
    ["Z"],
  ],
};
/** a pattern drawn in a look, over a ground no pattern here has the colour of */
const drawn = (pattern, size = [160, 160], node = {}, extra = {}) =>
  bend(moquette, pattern, size, node, { userShapes: SHAPES, ...extra });
const drop = (settings, child) => perturb("drop", settings, child);
const sprinkle = (settings, child) => perturb("sprinkle", settings, child);
/** checks the colour of points of a drawing, each [x, y, a colour's name] */
async function shows(svg, points, what = "") {
  const png = await toPng(svg, { width: 160 });
  for (const [x, y, name] of points)
    pixel(png, x, y)
      .slice(0, 3)
      .forEach((n, i) => {
        assert.ok(
          Math.abs(n - rgb(name)[i]) <= 3,
          `${what} ${pixel(png, x, y)} at ${x}, ${y}, expected ${name}`,
        );
      });
}
const ids = (svg) => [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
/** every id written once, and every one named written */
function sound(svg, what) {
  // no attribute twice on a tag, which a browser won't read
  for (const [tag] of svg.matchAll(/<[a-z][^>]*>/gi)) {
    const names = [...tag.matchAll(/ ([a-zA-Z:-]+)="/g)].map((m) => m[1]);
    assert.equal(new Set(names).size, names.length, `${what}: ${tag}`);
  }
  const all = ids(svg);
  assert.equal(new Set(all).size, all.length, what);
  for (const [, id] of svg.matchAll(/(?:href="#|url\(#)([^")]+)/g))
    assert.ok(all.includes(id), `${what}: ${id} is not in the drawing`);
  assert.ok(!/NaN|Infinity|undefined/.test(svg), what);
}

test("strength 0 is the child's own bytes, and what would be held isn't looked at", () => {
  const held = ground("c");
  for (const child of [dots, PATTERNS.seigaiha])
    for (const wrap of [
      (x) => x,
      (x) => repeat({ across: 2 }, x),
      (x) => turn(20, x),
      (x) => perturb("comb", {}, x),
    ])
      for (const name of ["drop", "sprinkle"])
        assert.equal(
          drawn(wrap(perturb(name, { strength: 0, holds: held }, child))),
          drawn(wrap(child)),
        );
  // random numbers of the child are its own
  const random = repeat(
    { across: 3 },
    shape("circle", { size: range(0.3, 0.9), colour: pick("a", "b") }),
  );
  assert.equal(drawn(drop({ strength: 0 }, random)), drawn(random));
});

test("a hole shows what lies under the pattern, or what it holds", async () => {
  const at = (x, y, name) => [[x, y, name]];
  for (const strength of [1, 0.5, 0.05]) {
    await shows(
      drawn(drop({ strength }, ground("a"))),
      [...at(80, 80, "under"), ...at(80, 59, "under"), ...at(20, 20, "a")],
      `strength ${strength}`,
    );
    await shows(
      drawn(drop({ strength, holds: ground("c") }, ground("a"))),
      [
        ...at(80, 80, "c"),
        ...at(80, 58, "c"),
        ...at(80, 54, "a"),
        ...at(20, 20, "a"),
      ],
      `strength ${strength}, held`,
    );
  }
  // what is held need not cover the hole
  await shows(
    drawn(
      drop(
        { size: 0.6, holds: shape("circle", { size: 0.5, colour: "c" }) },
        ground("a"),
      ),
    ),
    [...at(80, 80, "c"), ...at(80, 45, "under"), ...at(80, 20, "a")],
  );
  // a ring's middle shows the pattern
  await shows(
    drawn(drop({ shape: "ring", size: 0.8, holds: ground("c") }, ground("a"))),
    [...at(80, 80, "a"), ...at(80, 28, "c"), ...at(80, 8, "a")],
  );
});

test("what is held is drawn in the outline's box, turned with it", async () => {
  const halves = turn(90, row({ size: 0.5 }, ground(cycle("a", "b"))));
  const [x, y] = [
    [80, 60, "a"],
    [80, 100, "b"],
  ];
  await shows(
    drawn(drop({ shape: "square", size: 0.5, holds: halves }, ground("base"))),
    [x, y],
  );
  await shows(
    drawn(
      drop(
        { shape: "square", size: 0.5, rotate: 180, holds: halves },
        ground("base"),
      ),
    ),
    [
      [80, 60, "b"],
      [80, 100, "a"],
    ],
  );
});

test("a hole can hold any pattern: one named, one bent, one with a hole, or one a table chooses", () => {
  const gen = (pattern) =>
    drawn(
      pattern,
      [160, 160],
      {},
      { patterns: { drawn: pattern, spots: dots } },
    );
  for (const [what, holds] of Object.entries({
    "a pattern named": ref("spots", { depth: 1 }),
    "a bend": perturb("comb", {}, dots),
    "a hole": drop({ size: 0.5, holds: ground("b") }, dots),
    blocks: subdivide({ depth: 2 }, dots),
    lines: line(
      [
        [-0.5, 0],
        [0.5, 0],
      ],
      { width: 0.1, colour: "c" },
    ),
  })) {
    const svg = gen(drop({ size: 0.5, holds }, PATTERNS.seigaiha));
    sound(svg, what);
    assert.notEqual(svg, gen(drop({ size: 0.5 }, PATTERNS.seigaiha)), what);
  }
  const chosen = (mood) =>
    sized(
      drop(
        { holds: lookup("mood", { calm: ground("a"), none: false }, dots) },
        PATTERNS.seigaiha,
      ),
      { params: { mood } },
    );
  const written = (holds) => sized(drop({ holds }, PATTERNS.seigaiha));
  assert.equal(chosen("calm"), written(ground("a")));
  assert.equal(chosen("none"), written(false));
});

test("what a sprinkle holds counts its cells, and is drawn once for each", async () => {
  const svg = drawn(
    sprinkle(
      { across: 2, size: 0.5, holds: ground(cycle("a", "b", "c")) },
      ground("base"),
    ),
  );
  for (const name of ["a", "b", "c"]) assert.ok(svg.includes(COLOURS[name]));
  // a random number in it differs from cell to cell
  const spots = drawn(
    sprinkle(
      {
        across: 2,
        size: 0.6,
        holds: shape("circle", { size: range(0.2, 0.9), colour: "a" }),
      },
      ground("base"),
    ),
  );
  const widths = [...spots.matchAll(/fill="#ff9f1c"[^>]*><path d="([^"]*)"/g)]
    .map((m) => boxOf(pathCommands(m[1])))
    .map(([left, , right]) => Math.round(right - left));
  assert.ok(new Set(widths).size > 2, `${widths}`);
});

test("a cell of a look's own whose strength is 0 has no hole", async () => {
  const perturbations = {
    alternate: {
      settings: { shape: "circle", strength: 0.5, holds: false },
      moves: [
        each(
          { across: 2 },
          hole({
            at: [0.5, 0.5],
            shape: "shape",
            size: 0.6,
            by: moquette.multiply("strength", cycle(1, 0)),
            reach: 0.3,
            holds: "holds",
          }),
        ),
      ],
    },
  };
  const svg = drawn(
    perturb("alternate", { holds: ground("c") }, ground("a")),
    [160, 160],
    {},
    { perturbations },
  );
  await shows(svg, [
    [40, 40, "c"],
    [120, 40, "a"],
  ]);
});

test("in the library's words, a look's own draws the library's drop and sprinkle", () => {
  const perturbations = {
    mine: moquette.PERTURBATIONS.drop,
    many: {
      settings: { strength: 0.5, holds: false },
      moves: [
        each(
          { lattice: "hex", across: 4 },
          use("drop", { size: 0.4, strength: "strength", holds: "holds" }),
        ),
      ],
    },
  };
  for (const [own, name] of [
    ["mine", "drop"],
    ["many", "sprinkle"],
  ])
    assert.equal(
      drawn(
        perturb(own, { holds: ground("c") }, dots),
        [160, 160],
        {},
        { perturbations },
      ),
      drawn(perturb(name, { holds: ground("c") }, dots)),
    );
});

test("of two holes that meet, the later is cut out of what the first holds", async () => {
  const first = drop({ at: [0.4, 0.5], holds: ground("c") }, ground("a"));
  const points = [
    [50, 80],
    [80, 80],
    [96, 80],
    [80, 20],
  ];
  const seen = (...names) => names.map((name, i) => [...points[i], name]);
  await shows(
    drawn(drop({ at: [0.6, 0.5] }, first)),
    seen("c", "under", "under", "a"),
  );
  await shows(
    drawn(drop({ at: [0.6, 0.5], holds: ground("b") }, first)),
    seen("c", "b", "b", "a"),
  );
  // of many in a chain, each path of a clip holds none that meet, or a point in two would show again
  const chain = drawn(
    sprinkle({ across: 4, size: 1.3, strength: 0.5 }, ground("a")),
  );
  await shows(chain, [
    [80, 80, "under"],
    [60, 90, "under"],
    [100, 60, "under"],
    [47, 80, "under"],
  ]);
});

test("what a hole holds is cut by a later one in its middle", async () => {
  const inner = drop(
    { strength: 0.2 },
    drop({ size: 0.8, holds: ground("c") }, ground("a")),
  );
  const points = [
    [80, 80, "under"],
    [80, 62, "under"],
    [80, 48, "c"],
    [80, 10, "a"],
  ];
  await shows(drawn(inner), points, "nested");
  // in one definition, the moves of one list
  const settings = { settings: { holds: null, gap: false, round: "circle" } },
    at = [0.5, 0.5],
    shape = "round";
  const both = {
    ...settings,
    moves: [
      hole({ at, shape, size: 0.8, by: 0.5, holds: "holds" }),
      hole({ at, shape, size: 0.3, by: 0.2, holds: "gap" }),
    ],
  };
  const own = perturb("both", { holds: ground("c") }, ground("a"));
  await shows(
    drawn(own, undefined, {}, { perturbations: { both } }),
    points,
    "one list",
  );
});

test("no line of what is under shows round a hole that holds the pattern's own colour", async () => {
  const holds = ground("a"),
    alone = [drop({ holds }, holds), sprinkle({ across: 7, holds }, holds)];
  // bent later the two overlap by less, and a comb squeezes them the most
  const bent = ["wave", "drift", "comb"].map((name) =>
    perturb(name, {}, drop({ holds }, holds)),
  );
  for (const [patterns, most] of [
    [alone, 3],
    [bent, 12],
  ])
    for (const pattern of patterns) {
      const png = await toPng(drawn(pattern), { width: 480 });
      for (const row of pixelRows(png))
        for (let x = 0; x < row.length; x += 4)
          rgb("a").forEach((n, i) => {
            assert.ok(Math.abs(row[x + i] - n) <= most, `${pattern.name}`);
          });
    }
});

test("a hole at the edge, outside the region, wider than it, or in a thin one", async () => {
  await shows(drawn(drop({ at: [0, 0.5], holds: ground("c") }, ground("a"))), [
    [5, 80, "c"],
    [40, 80, "a"],
    [2, 2, "a"],
  ]);
  const reaching = drop({ at: [-0.1, 0.5], holds: ground("c") }, ground("a"));
  await shows(drawn(reaching), [
    [3, 80, "c"],
    [20, 80, "a"],
  ]);
  // out of reach of the region
  assert.equal(
    drawn(drop({ at: [-2, 0.5], holds: ground("c") }, dots)).includes(
      COLOURS.c,
    ),
    false,
  );
  await shows(drawn(drop({ size: 3, holds: ground("c") }, dots)), [
    [2, 2, "c"],
    [158, 158, "c"],
  ]);
  sound(drawn(drop({ holds: dots }, PATTERNS.seigaiha), [300, 14]), "thin");
  // an outline under a unit across makes no hole
  assert.equal(
    drawn(sprinkle({ across: 8, holds: ground("c") }, dots), [16, 16]),
    drawn(dots, [16, 16]),
  );
});

test("a hole across the edge of a ground carried on past the region leaves no gap", async () => {
  // a comb draws in what lies outside, and the hole is pushed out of it there too
  const svg = drawn(
    perturb(
      "comb",
      { strength: 0.3 },
      drop({ at: [0.5, 0.05], holds: ground("c") }, ground("a")),
    ),
  );
  const png = await toPng(svg, { width: 160 });
  for (let x = 1; x < 160; x += 7)
    for (let y = 1; y < 160; y += 7)
      assert.notDeepEqual(pixel(png, x, y).slice(0, 3), rgb("under"));
});

for (const name of Object.keys(moquette.PERTURBATIONS))
  test(`a hole after ${name}, and before it`, () => {
    const hold = { size: 0.4, holds: dots };
    for (const [what, pattern] of [
      [`drop then ${name}`, perturb(name, {}, drop(hold, PATTERNS.checker))],
      [`${name} then drop`, drop(hold, perturb(name, {}, PATTERNS.checker))],
    ]) {
      const svg = drawn(pattern);
      sound(svg, what);
      assert.ok(svg.includes(COLOURS.a), what);
    }
  });

test("what is held bends with the moves after its hole, and not with those before", () => {
  const holds = shape("square", { size: 0.5, colour: "c" });
  const squares = (svg) =>
    [...svg.matchAll(/<path d="([^"]*)" fill="#e0368a"/g)].map((m) => m[1]);
  const [before, after, alone] = [
    drop({ size: 0.6, holds }, perturb("stir", {}, dots)),
    perturb("stir", {}, drop({ size: 0.6, holds }, dots)),
    drop({ size: 0.6, holds }, dots),
  ].map((pattern) => squares(drawn(pattern)));
  assert.deepEqual(before, alone);
  assert.notDeepEqual(after, alone);
});

test("alike cells that hold a hole are written once", () => {
  const cells = drawn(
    repeat({ across: 3 }, drop({ holds: ground("c") }, ground("a"))),
  );
  assert.equal(cells.split(COLOURS.c).length - 1, 1);
  assert.ok(cells.match(/<use/g).length >= 8);
  // and cells the hole doesn't reach stay copies of each other
  assert.ok(
    drawn(drop({ size: 0.1, reach: 0.05 }, PATTERNS.seigaiha)).includes("<use"),
  );
});

{
  const holed = drop({ holds: dots }, PATTERNS.seigaiha);
  for (const [what, pattern] of Object.entries({
    turned: turn(30, holed),
    skewed: moquette.skew(25, holed),
    blocks: subdivide({ depth: 1, clip: true }, holed),
    "a shape": repeat(
      { lattice: "hex", across: 2 },
      shape("hexagon", {}, holed),
    ),
    "a child that overprints": drop(
      { holds: ground("b") },
      layers(
        ground("a"),
        moquette.cutout({
          shape: "circle",
          at: [0.5, 0.5],
          size: 0.7,
          colour: "c",
          overprint: "all",
        }),
      ),
    ),
    faded: { ...holed, opacity: 0.5 },
  }))
    test(`a hole and what it holds are sound, plain and in films: ${what}`, () => {
      sound(drawn(pattern), what);
      for (const overprint of ["inks", "all"])
        sound(
          drawn(pattern, [160, 160], { overprint }),
          `${what}, ${overprint}`,
        );
    });
}

test("an ink bent twice keeps the clip it was bent in", async () => {
  const print = printed(moquette, "all"),
    wave = (x) => perturb("wave", { strength: 0.05 }, x);
  const holed = drawn(wave(repeat({ across: 2 }, drop({ size: 0.4 }, print))));
  sound(holed, "a hole");
  await shows(holed, [[40, 40, "under"]]);
  sound(
    drawn(wave(repeat({ across: 2 }, perturb("stir", {}, print)))),
    "no hole",
  );
  sound(
    drawn(wave(repeat({ across: 2 }, drop({ holds: print }, print)))),
    "one that holds inks",
  );
  // clipped to the outer region too
  sound(
    drawn(
      wave(
        turn(20, wave(repeat({ across: 2 }, drop({ holds: print }, print)))),
      ),
    ),
    "in a turned region",
  );
});

test("a sprinkle round a fill in a layout, and in a cutout there", async () => {
  const layout = (node) =>
    drawn(
      ground("a"),
      [160, 160],
      {},
      { layouts: { one: over(solid("under"), node) } },
    );
  await shows(
    layout(drop({ holds: ground("c") }, fill({ pattern: "drawn" }))),
    [
      [80, 80, "c"],
      [20, 20, "a"],
    ],
  );
  await shows(
    layout(
      moquette.cutout(
        { shape: "circle", size: 0.8 },
        drop({ size: 0.4 }, fill({ pattern: "drawn" })),
      ),
    ),
    [
      [80, 80, "under"],
      [80, 30, "a"],
      [5, 5, "under"],
    ],
  );
});

test("a hole's outline counts by its edges, as a point near it is measured against each", () => {
  const work = (shape) => {
    const budget = { n: 0 };
    sized(sprinkle({ across: 12, shape }, dots), { budget });
    return budget.work;
  };
  // of one size, so that they reach the same points
  const [circle, few, some, many] = [
      "circle",
      "polygon(40)",
      "polygon(80)",
      "polygon(160)",
    ].map(work),
    ratio = (many - some) / (some - few);
  assert.ok(many > 2 * circle, `${many} for ${circle}`);
  assert.ok(ratio > 1.7 && ratio < 2.3, ratio);
});

test("a value out of range is taken as the nearest end", () => {
  const same = (given, end) =>
    assert.equal(drawn(drop(given, dots)), drawn(drop(end, dots)));
  same({ strength: range(4, 4) }, { strength: 1 });
  same({ strength: range(-4, -4) }, { strength: 0 });
  same({ reach: range(9, 9) }, { reach: 2 });
  // nothing of a size, no hole
  assert.equal(drawn(drop({ size: range(-1, -1) }, dots)), drawn(dots));
});

test("a point counts a hole only where the hole can reach it", () => {
  const work = (settings) => {
    const budget = { n: 0 };
    sized(drop(settings, dots), { budget });
    return budget.work;
  };
  assert.ok(work({ size: 0.1, reach: 0.05 }) < work({ size: 0.1, reach: 2 }));
});

test("a shape made of others that differs from item to item is parted round as it is drawn", () => {
  const userShapes = {
    ...SHAPES,
    coin: { parts: [{ shape: "circle", size: param("worth", 0.4) }] },
  };
  const at = (worth) => {
    const gen = createGenerator({
      palette: { colours: COLOURS },
      roles: Object.fromEntries(
        Object.keys(COLOURS).map((name) => [name, { from: [name] }]),
      ),
      userShapes,
      patterns: { cut: drop({ shape: "coin", size: 0.8 }, dots) },
      layouts: { one: fill({ pattern: "cut" }) },
      sizes: { one: [160, 160] },
    });
    const [item] = gen.compose([{ id: "x", params: { worth } }]).collection;
    return gen.draw(item, "one").svg;
  };
  assert.notEqual(at(0.4), at(0.8));
  sound(at(0.8), "coin");
});

test("what a hole can't take is refused where it is written", () => {
  const refused = (settings, message, name = "drop") =>
    assert.throws(() => drawn(perturb(name, settings, dots)), { message });
  const at = "patterns.drawn.settings";
  refused(
    { holds: solid("a") },
    `${at}.holds: drop's holds must be a pattern node or false; a layout node can't stand in a hole`,
  );
  refused(
    { holds: "a" },
    `${at}.holds: drop's holds must be a pattern node or false, not "a"; a colour is ground('a')`,
  );
  refused(
    { holds: 3 },
    `${at}.holds: drop's holds must be a pattern node or false, not 3`,
  );
  refused(
    { holds: lookup("n", { x: solid("a") }, false) },
    `${at}.holds.values["x"]: drop's holds must be a pattern node or false; a layout node can't stand in a hole`,
  );
  refused({ shape: "blob" }, `${at}.shape: "blob" is not a shape`);
  refused({ shape: param("form") }, /a param can't give it$/);
  refused(
    { strength: moquette.distance([0.5, 0.5]) },
    `${at}.strength: drop's strength must be one number for the whole region, not a relief`,
  );
  refused({ size: 0 }, `${at}.size: drop's size must be above 0, not 0`);
  refused(
    { strength: 2 },
    `${at}.strength: drop's strength must be from 0 to 1, not 2`,
  );
  refused(
    { reach: 0.01 },
    `${at}.reach: drop's reach must be from 0.05 to 2, not 0.01`,
  );
  refused(
    { across: 0 },
    `${at}.across: sprinkle's across must be above 0, not 0`,
    "sprinkle",
  );
  // in what it holds, as in any pattern
  refused({ holds: ground("mauve") }, /holds\.colour: "mauve" is not a colour/);
  refused({ holds: ref("none", { depth: 1 }) }, /holds\.name: "none" is not/);
});

test("in a definition, a shape's name is a setting's default, and a node is never written", () => {
  const refused = (options, settings, message) =>
    assert.throws(
      () =>
        drawn(
          perturb("mine", {}, dots),
          [160, 160],
          {},
          {
            perturbations: {
              mine: {
                settings,
                moves: [
                  hole({
                    at: [0.5, 0.5],
                    shape: "form",
                    size: 0.3,
                    ...options,
                  }),
                ],
              },
            },
          },
        ),
      { message },
    );
  const here = "perturbations.mine";
  const by = { by: 0.5 };
  refused(
    { ...by, shape: "circle" },
    { strength: 1 },
    /shape: no setting "circle"; its settings are strength$/,
  );
  refused(
    { ...by, holds: ground("a") },
    { form: "circle" },
    `${here}.moves[0].holds: must be the name of a setting, or false, not {"type":"ground","colour":"a"}; a pattern node is given where the perturbation is applied`,
  );
  refused(
    { ...by, holds: "inside" },
    { form: "circle", inside: ground("a") },
    `${here}.settings.inside: a default must be false, or null for none, not {"type":"ground","colour":"a"}; a pattern node is given where the perturbation is applied`,
  );
  refused(by, { form: "blob" }, `${here}.settings.form: "blob" is not a shape`);
  refused(
    { by: 2 },
    { form: "circle" },
    `${here}.moves[0].by: must be from 0 to 1, not 2`,
  );
  refused(
    { ...by, size: "form" },
    { form: "circle" },
    `${here}.moves[0].size: setting "form" is used as a shape and as a number`,
  );
  refused(by, { form: null }, /"mine" needs "form"/);
});

test("reads lists the params of a hole, of what it holds and of its shape", () => {
  const gen = createGenerator({
    palette: { colours: COLOURS },
    roles: Object.fromEntries(
      Object.keys(COLOURS).map((name) => [name, { from: [name] }]),
    ),
    patterns: {
      holed: sprinkle(
        {
          strength: param("wind", 0.5),
          holds: ref("held", { depth: 1 }),
        },
        drop({ shape: "seal" }, ground("base")),
      ),
      held: layers(
        ground("a"),
        shape("circle", { size: param("weight", 0.5), colour: "b" }),
      ),
    },
    userShapes: {
      seal: { parts: [{ shape: "circle", size: param("wax", 0.5) }] },
      coin: { parts: [{ shape: "circle", size: param("worth", 0.5) }] },
    },
    perturbations: {
      // a shape that is only a default
      minted: {
        settings: { form: "coin" },
        moves: [hole({ at: [0.5, 0.5], shape: "form", size: 0.2, by: 0.5 })],
      },
    },
    layouts: { one: perturb("minted", {}, fill({ pattern: "holed" })) },
    sizes: { one: [160, 160] },
  });
  const { params } = gen.reads.one;
  assert.deepEqual(Object.keys(params).sort(), [
    "wax",
    "weight",
    "wind",
    "worth",
  ]);
});

test("the slots a layout has include those of what its holes hold", () => {
  const gen = createGenerator({
    palette: { colours: COLOURS },
    roles: Object.fromEntries(
      Object.keys(COLOURS).map((name) => [name, { from: [name] }]),
    ),
    patterns: { plain: ground("a") },
    layouts: { one: drop({ holds: ground("c") }, fill("cover")) },
    sizes: { one: [160, 160] },
  });
  assert.deepEqual(gen.vocabulary.slots.patterns, ["cover"]);
  const [item] = gen.compose([{ id: "x" }]).collection;
  assert.ok(gen.draw(item, "one").svg.includes(COLOURS.c));
});

test("a picture of holes drawn again is the same", async () => {
  const svg = sized(sprinkle({ holds: dots }, PATTERNS.seigaiha));
  assert.equal(svg, sized(sprinkle({ holds: dots }, PATTERNS.seigaiha)));
  await toPng(svgOf(svg, false), { width: 240 });
});
